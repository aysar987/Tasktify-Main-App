"use client";

import { ArrowLeft, Check, CheckCheck, ChevronRight, Lock, MessageSquareText, Search, Send, UserRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ApiError, getConversations, getMessages, getTask, markConversationRead, sendMessage, startMarketplaceListingChat, startProviderChat, startTaskChat } from "@/lib/api";
import { CHAT_UNREAD_CHANGED } from "@/lib/chat-events";
import { useConversationOpen } from "@/lib/chat-view";
import { userErrorMessage } from "@/lib/errors";
import { getSupabase } from "@/lib/supabase";
import { rupiah } from "@/lib/format";
import type { Conversation, ConversationTask, Message } from "@/types";
import { ChatPushPrompt } from "./chat-push-prompt";
import { ChatSafetyMenu } from "./report-dialog";
import { TaskThumbnail } from "./task-photos";
import { PageHeader, StatusBadge } from "./ui";
import { detailHref } from "@/lib/links";

function newestFirst(chats: Conversation[]) {
  return [...chats].sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
}

const NO_MESSAGES: Message[] = [];
/** Longest message the server accepts. */
const MESSAGE_MAX = 2000;
const messageTime = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

// Bubble corners are round (18) except the "tail" corner (4) at the bottom
// on the sender's side. A bubble stacked under one from the same person also
// flattens its top corner on that side, so a run of messages reads as one block.
function bubbleRadius(mine: boolean, joinsPrevious: boolean) {
  const round = "18px";
  const tail = "4px";
  // top-left top-right bottom-right bottom-left
  return mine
    ? `${round} ${joinsPrevious ? tail : round} ${tail} ${round}`
    : `${joinsPrevious ? tail : round} ${round} ${round} ${tail}`;
}

function formatChatDate(iso: string) {
  const date = new Date(iso);
  const now = new Date();
  const startOfDay = (value: Date) => new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime();
  const diffDays = Math.round((startOfDay(now) - startOfDay(date)) / 86400000);
  if (diffDays === 0) return "Hari ini";
  if (diffDays === 1) return "Kemarin";
  if (diffDays > 1 && diffDays < 7) return date.toLocaleDateString("id-ID", { weekday: "long" });
  return date.toLocaleDateString("id-ID");
}

// Only a visible, focused tab counts as reading; a chat left open in the
// background must still receive push notifications.
function isReading() {
  return document.visibilityState === "visible" && document.hasFocus();
}

export function ChatPanel({
  initialProviderId,
  initialMarketplaceListingId,
  initialConversationId,
  initialTaskId,
}: { initialProviderId?: string; initialMarketplaceListingId?: string; initialConversationId?: string; initialTaskId?: string } = {}) {
  const router = useRouter();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [active, setActive] = useState<Conversation>();
  // Messages are kept together with the conversation they belong to, so a
  // previously opened chat never flashes while the next one loads.
  const [thread, setThread] = useState<{ id: string; items: Message[] }>();
  const [userId, setUserId] = useState("");
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const draftRef = useRef<HTMLTextAreaElement | null>(null);
  // Grow the message box with its text, up to about five lines.
  useLayoutEffect(() => {
    const box = draftRef.current;
    if (!box) return;
    box.style.height = "auto";
    box.style.height = `${Math.min(box.scrollHeight, 144)}px`;
  }, [draft]);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [mobileView, setMobileView] = useState<"list" | "chat">("list");
  const [startingChat, setStartingChat] = useState(Boolean(initialProviderId || initialMarketplaceListingId || initialConversationId || initialTaskId));
  // Opened from a task page: the back button returns there instead of to the chat list.
  const [returnTo, setReturnTo] = useState<string>();
  const openChatId = useRef<string>(undefined);
  const lastMarkedRead = useRef("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const scrolledFor = useRef<string>(undefined);
  const stickToBottom = useRef(true);
  const setConversationOpen = useConversationOpen((state) => state.setOpen);
  const messages = thread && active && thread.id === active.id ? thread.items : NO_MESSAGES;

  const refreshConversations = useCallback(async () => {
    const items = await getConversations();
    setConversations((current) => {
      const next = items.map((chat) => (chat.id === openChatId.current ? { ...chat, unreadCount: 0 } : chat));
      // The inbox only lists chats with messages; keep a just-opened empty chat visible.
      const open = current.find((chat) => chat.id === openChatId.current);
      return open && !next.some((chat) => chat.id === open.id) ? [open, ...next] : next;
    });
  }, []);

  useEffect(() => {
    getSupabase()
      .auth.getUser()
      .then(({ data }) => setUserId(data.user?.id ?? ""));
    getConversations()
      .then(async (items) => {
        setConversations(items);
        if (initialConversationId) {
          // Opened from a push notification: go straight to that conversation.
          const target = items.find((chat) => chat.id === initialConversationId);
          if (target) {
            setActive({ ...target, unreadCount: 0 });
            setMobileView("chat");
          }
          setStartingChat(false);
          router.replace("/chat");
          return;
        }
        if (!initialProviderId && !initialMarketplaceListingId && !initialTaskId) return;
        try {
          const conversation = initialTaskId
            ? await startTaskChat(initialTaskId)
            : initialMarketplaceListingId
              ? await startMarketplaceListingChat(initialMarketplaceListingId)
              : await startProviderChat(initialProviderId!);
          if (initialTaskId) setReturnTo(detailHref("tasks", initialTaskId));
          setConversations((current) => [
            conversation,
            ...current.filter((chat) => chat.id !== conversation.id),
          ]);
          setActive(conversation);
          setMobileView("chat");
        } catch (cause) {
          setError(cause instanceof Error ? cause.message : "Chat gagal dimulai.");
        } finally {
          setStartingChat(false);
          router.replace("/chat");
        }
      })
      .catch((cause: unknown) => {
        setError(
          cause instanceof Error ? cause.message : "Pesan gagal dimuat.",
        );
        setStartingChat(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    setConversationOpen(mobileView === "chat" && Boolean(active));
  }, [mobileView, active, setConversationOpen]);
  useEffect(() => () => setConversationOpen(false), [setConversationOpen]);
  // Opening a chat lands on the newest message; afterwards new messages only
  // pull the view down while the reader is already near the bottom.
  useLayoutEffect(() => {
    const list = scrollRef.current;
    if (!list || !active || !messages.length) return;
    if (scrolledFor.current !== active.id) {
      scrolledFor.current = active.id;
      stickToBottom.current = true;
    }
    if (stickToBottom.current) list.scrollTop = list.scrollHeight;
  }, [messages, active, mobileView]);
  // Keep the list (order, last message, unread markers) current while it is on screen.
  useEffect(() => {
    if (mobileView !== "list") return;
    const timer = window.setInterval(() => {
      if (!document.hidden) void refreshConversations().catch(() => undefined);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [mobileView, refreshConversations]);
  // Poll the open chat; messages the viewer received count as read while it is open.
  useEffect(() => {
    if (!active || mobileView !== "chat") return;
    openChatId.current = active.id;
    lastMarkedRead.current = "";
    const refresh = async () => {
      try {
        const next = await getMessages(active.id, isReading());
        setThread({ id: active.id, items: next });
        const latestIncoming = userId ? next.findLast((message) => message.senderId !== userId) : undefined;
        if (latestIncoming && latestIncoming.id !== lastMarkedRead.current) {
          lastMarkedRead.current = latestIncoming.id;
          markConversationRead(active.id)
            .then(() => window.dispatchEvent(new Event(CHAT_UNREAD_CHANGED)))
            .catch(() => {
              lastMarkedRead.current = "";
            });
        }
      } catch {
        setError("Isi percakapan gagal dimuat.");
      }
    };
    void refresh();
    const timer = window.setInterval(refresh, 3000);
    return () => {
      window.clearInterval(timer);
      openChatId.current = undefined;
    };
  }, [active, mobileView, userId]);
  // Keep the pinned task card's status current while the conversation is open.
  const activeTaskId = mobileView === "chat" ? active?.task?.id : undefined;
  useEffect(() => {
    if (!activeTaskId) return;
    const refresh = () => {
      if (document.hidden) return;
      getTask(activeTaskId)
        .then((task) =>
          setActive((current) =>
            current?.task?.id === task.id && current.task.status !== task.status
              ? { ...current, task: { ...current.task, status: task.status } }
              : current,
          ),
        )
        .catch(() => undefined);
    };
    const timer = window.setInterval(refresh, 10000);
    return () => window.clearInterval(timer);
  }, [activeTaskId]);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!active || !draft.trim() || active.readOnly || active.blocked || sending) return;
    if ([...draft.trim()].length > MESSAGE_MAX) {
      setError(`Pesan maksimal ${MESSAGE_MAX} karakter.`);
      return;
    }
    setSending(true);
    setError("");
    try {
      const sent = await sendMessage(active.id, draft);
      stickToBottom.current = true;
      setThread({ id: active.id, items: await getMessages(active.id, isReading()) });
      setConversations((current) =>
        newestFirst(
          current.map((chat) =>
            chat.id === active.id ? { ...chat, lastMessage: sent.body, updatedAt: sent.createdAt } : chat,
          ),
        ),
      );
      setDraft("");
    } catch (cause) {
      // The 7-day window may have passed while the chat was open.
      if (cause instanceof ApiError && cause.code === "CHAT_CLOSED") {
        setActive((current) => (current ? { ...current, readOnly: true } : current));
      }
      setError(userErrorMessage(cause, "Pesan gagal dikirim. Coba lagi."));
    } finally {
      setSending(false);
    }
  }

  if (startingChat)
    return (
      <div className="mx-auto flex w-full max-w-[1100px] flex-col gap-6">
        <PageHeader title="Chat" />
        <p className="py-16 text-center text-muted">Memulai percakapan...</p>
      </div>
    );

  if (!conversations.length)
    return (
      <div className="mx-auto flex w-full max-w-[1100px] flex-col gap-6">
        <PageHeader title="Chat" />
        <div className="card flex flex-col items-center px-6 py-16 text-center">
          <span className="icon-box">
            <MessageSquareText className="size-7 text-white" />
          </span>
          <h2 className="mt-5 text-card-title font-extrabold text-ink">Belum ada percakapan</h2>
          <p className="mt-2 text-body text-muted">Percakapan muncul setelah task memiliki penyedia.</p>
          {error && <p className="mt-3 text-small font-semibold text-required">{error}</p>}
        </div>
      </div>
    );

  const filtered = newestFirst(conversations).filter((chat) =>
    `${chat.counterpartName} ${chat.task?.title ?? ""}`.toLowerCase().includes(query.toLowerCase()),
  );
  // Phones show either the list or the open chat; desktop shows both side by side.
  const chatOpen = mobileView === "chat" && active ? active : undefined;

  return (
    <div className="mx-auto flex w-full max-w-[1100px] flex-col gap-6 lg:h-[calc(100dvh-5rem)] lg:min-h-[560px]">
      <div className={`shrink-0 ${chatOpen ? "hidden lg:block" : ""}`}>
        <PageHeader title="Chat" />
      </div>

      <div className="lg:grid lg:min-h-0 lg:flex-1 lg:grid-cols-[minmax(300px,360px)_1fr] lg:gap-6">
        <section
          aria-label="Percakapan Anda"
          className={`card flex-col gap-4 p-4 sm:p-5 lg:min-h-0 ${chatOpen ? "hidden lg:flex" : "flex"}`}
        >
          <label className="relative block shrink-0">
            <span className="sr-only">Cari percakapan</span>
            <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Cari nama atau task..."
              className="h-12 w-full rounded-pill border-[1.5px] border-transparent bg-soft pl-12 pr-4 text-body text-ink outline-none transition focus:border-accent focus:bg-white focus:ring-4 focus:ring-focus"
            />
          </label>

          <ChatPushPrompt />

          <h2 className="shrink-0 text-card-title font-extrabold text-ink">Percakapan Anda</h2>

          {error && !chatOpen && (
            <p role="alert" className="shrink-0 rounded-input border border-danger-line bg-danger-bg p-4 text-meta font-semibold text-danger-fg">
              {error}
            </p>
          )}

          <div className="-mx-1 flex flex-col gap-1 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
            {filtered.map((chat) => {
              const selected = chatOpen?.id === chat.id;
              return (
                <button
                  key={chat.id}
                  type="button"
                  aria-current={selected ? "true" : undefined}
                  onClick={() => {
                    setActive(chat);
                    setError("");
                    setConversations((current) =>
                      current.map((item) => (item.id === chat.id ? { ...item, unreadCount: 0 } : item)),
                    );
                    setMobileView("chat");
                  }}
                  className={`focus-ring mx-1 flex min-h-[72px] w-[calc(100%-0.5rem)] cursor-pointer items-center gap-3 rounded-nav px-3 py-3 text-left transition ${selected ? "bg-tint" : "hover:bg-soft"}`}
                >
                  <span className="grid size-12 shrink-0 place-items-center rounded-full bg-gradient-icon text-white">
                    <UserRound className="size-6" strokeWidth={1.8} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <strong className={`block truncate text-[15px] text-ink ${chat.unreadCount > 0 ? "font-extrabold" : "font-bold"}`}>
                      {chat.counterpartName}
                    </strong>
                    <span className={`mt-0.5 block truncate text-small ${chat.unreadCount > 0 ? "font-semibold text-ink" : "text-muted"}`}>
                      {conversationSubtitle(chat)}
                    </span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-1.5">
                    <span className={`text-[12px] ${chat.unreadCount > 0 ? "font-bold text-link" : "text-muted"}`}>
                      {formatChatDate(chat.updatedAt)}
                    </span>
                    {chat.unreadCount > 0 && (
                      <span
                        role="status"
                        aria-label={`${chat.unreadCount} pesan belum dibaca`}
                        className="grid h-[22px] min-w-[22px] place-items-center rounded-full bg-badge px-1.5 text-[12px] font-bold text-white"
                      >
                        {chat.unreadCount > 99 ? "99+" : chat.unreadCount}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {chatOpen ? (
          <section
            aria-label={`Percakapan dengan ${chatOpen.counterpartName}`}
            className="card flex h-[calc(100dvh-3.5rem)] min-h-[420px] flex-col overflow-hidden lg:h-auto lg:min-h-0"
          >
            <header className="flex min-h-[72px] shrink-0 items-center gap-3 border-b border-line px-4 py-3 sm:px-5">
              <button
                type="button"
                onClick={() => {
                  scrolledFor.current = undefined;
                  if (returnTo) {
                    router.push(returnTo);
                    return;
                  }
                  setMobileView("list");
                  void refreshConversations().catch(() => undefined);
                }}
                aria-label={returnTo ? "Kembali ke task" : "Kembali ke daftar percakapan"}
                className="focus-ring grid size-10 shrink-0 cursor-pointer place-items-center rounded-full text-ink hover:bg-soft"
              >
                <ArrowLeft className="size-5" />
              </button>
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-gradient-icon text-white">
                <UserRound className="size-6" strokeWidth={1.8} />
              </span>
              <span className="min-w-0">
                <strong className="block truncate text-[16px] font-extrabold text-ink">{chatOpen.counterpartName}</strong>
                <span className="block truncate text-small text-muted">{conversationSubtitle(chatOpen)}</span>
              </span>
              <ChatSafetyMenu
                conversationId={chatOpen.id}
                name={chatOpen.counterpartName}
                blocked={chatOpen.blocked}
                onBlockedChange={(blocked) => {
                  setActive((current) => (current ? { ...current, blocked } : current));
                  setConversations((current) => current.map((chat) => (chat.id === chatOpen.id ? { ...chat, blocked } : chat)));
                }}
              />
            </header>
            {chatOpen.task && (
              <div className="shrink-0 px-4 pt-3 sm:px-5">
                <PinnedTaskCard task={chatOpen.task} />
              </div>
            )}
            <div
              ref={scrollRef}
              onScroll={(event) => {
                const list = event.currentTarget;
                stickToBottom.current = list.scrollHeight - list.scrollTop - list.clientHeight < 120;
              }}
              className="flex flex-1 flex-col overflow-y-auto px-4 py-5 sm:px-5"
            >
              {messages.map((message, index) => {
                const mine = message.senderId === userId;
                const joinsPrevious = index > 0 && messages[index - 1].senderId === message.senderId;
                return (
                  <div
                    key={message.id}
                    className={`flex ${mine ? "justify-end" : "justify-start"} ${index === 0 ? "" : joinsPrevious ? "mt-1" : "mt-3"}`}
                  >
                    <div
                      style={{ borderRadius: bubbleRadius(mine, joinsPrevious) }}
                      className={`flex max-w-[80%] flex-col px-4 py-2.5 text-[15px] leading-6 ${mine ? "bg-gradient-primary text-white" : "bg-soft text-ink"}`}
                    >
                      <p className="min-w-0 whitespace-pre-wrap break-words">{message.body}</p>
                      <span className={`mt-0.5 flex items-center gap-1 self-end text-[12px] leading-4 ${mine ? "text-white/85" : "text-muted"}`}>
                        <time dateTime={message.createdAt}>{messageTime.format(new Date(message.createdAt))}</time>
                        {mine &&
                          (message.readAt ? (
                            <span role="img" aria-label="Sudah dibaca" title="Sudah dibaca">
                              <CheckCheck className="size-4 text-white" />
                            </span>
                          ) : (
                            <span role="img" aria-label="Terkirim" title="Terkirim">
                              <Check className="size-4 text-white/70" />
                            </span>
                          ))}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
            {error && (
              <p role="alert" className="mx-4 mb-3 shrink-0 rounded-input border border-danger-line bg-danger-bg p-3 text-meta font-semibold text-danger-fg sm:mx-5">
                {error}
              </p>
            )}
            {chatOpen.readOnly ? (
              <p role="status" className="flex shrink-0 items-start gap-2 border-t border-line px-4 py-4 text-meta leading-6 text-ink-2 sm:px-5">
                <Lock className="mt-1 size-4 shrink-0 text-muted" />
                Percakapan ini sudah ditutup karena task telah berakhir lebih dari 7 hari. Anda masih bisa membaca pesan sebelumnya.
              </p>
            ) : chatOpen.blocked ? (
              <p role="status" className="flex shrink-0 items-start gap-2 border-t border-line px-4 py-4 text-meta leading-6 text-ink-2 sm:px-5">
                <Lock className="mt-1 size-4 shrink-0 text-muted" />
                Anda memblokir pengguna ini. Buka blokir lewat menu di kanan atas untuk mengirim pesan lagi.
              </p>
            ) : (
              <div className="shrink-0 border-t border-line px-4 pb-4 pt-3 sm:px-5">
                {chatOpen.closesAt && (
                  <p className="pb-3 text-[12px] text-muted">
                    Task sudah berakhir. Anda masih bisa mengirim pesan sampai {closingDate.format(new Date(chatOpen.closesAt))}.
                  </p>
                )}
                <form onSubmit={submit} className="flex items-start gap-3">
                  <span className="flex min-w-0 flex-1 flex-col">
                    <textarea
                      ref={draftRef}
                      value={draft}
                      onChange={(event) => setDraft(event.target.value)}
                      onKeyDown={(event) => {
                        // Enter sends; Shift+Enter adds a new line (not while composing text, e.g. IME).
                        if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                          event.preventDefault();
                          event.currentTarget.form?.requestSubmit();
                        }
                      }}
                      rows={1}
                      maxLength={MESSAGE_MAX}
                      aria-label="Tulis pesan"
                      aria-describedby="message-hint"
                      placeholder="Tulis pesan..."
                      className="max-h-36 min-h-[52px] w-full resize-none rounded-[26px] border-[1.5px] border-field bg-white px-5 py-[13px] text-body leading-6 text-ink outline-none transition focus:border-accent focus:ring-4 focus:ring-focus"
                    />
                    <span id="message-hint" className="mt-1.5 flex justify-between gap-2 px-2 text-[12px] text-muted">
                      <span className="hidden sm:inline">Enter untuk kirim, Shift+Enter untuk baris baru</span>
                      {draft.length >= MESSAGE_MAX - 200 && (
                        <span className={`ml-auto tabular-nums ${draft.length >= MESSAGE_MAX ? "text-required" : ""}`}>
                          {draft.length}/{MESSAGE_MAX}
                        </span>
                      )}
                    </span>
                  </span>
                  <button
                    type="submit"
                    disabled={!draft.trim() || sending}
                    aria-label="Kirim pesan"
                    className="btn btn-primary size-[52px] shrink-0 px-0"
                  >
                    <Send className="size-5" />
                  </button>
                </form>
              </div>
            )}
          </section>
        ) : (
          <section aria-hidden="true" className="card hidden flex-col items-center justify-center gap-4 p-10 text-center lg:flex">
            <span className="icon-box">
              <MessageSquareText className="size-7 text-white" />
            </span>
            <p className="max-w-[280px] text-body text-muted">Pilih percakapan untuk mulai mengobrol.</p>
          </section>
        )}
      </div>
    </div>
  );
}

const closingDate = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" });
const taskDate = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" });

/** Second line under the other person's name: the task, the lapak, or "Chat umum". */
function conversationSubtitle(chat: Conversation) {
  if (chat.task) return chat.task.title;
  if (chat.listing) return `Lapak · ${chat.listing.category}`;
  return "Chat umum";
}

/** The task this conversation is about, pinned above the messages. */
function PinnedTaskCard({ task }: { task: ConversationTask }) {
  return (
    <Link
      href={detailHref("tasks", task.id)}
      className="focus-ring flex items-center gap-3 rounded-input border border-line bg-soft-blue p-3 transition hover:border-accent"
    >
      <TaskThumbnail images={task.images} className="size-12" />
      <span className="min-w-0 flex-1">
        <strong className="block truncate text-meta font-bold text-ink">{task.title}</strong>
        <span className="mt-0.5 block truncate text-[12px] text-muted">
          {rupiah(task.budget)} · {taskDate.format(new Date(task.schedule))}
        </span>
      </span>
      <StatusBadge status={task.status} />
      <ChevronRight className="size-4 shrink-0 text-muted" />
    </Link>
  );
}
