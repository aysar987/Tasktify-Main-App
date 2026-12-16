"use client";

import { useEffect, useRef, useState } from "react";
import { getTasks } from "@/lib/api";
import { TASK_STATUS_LABELS } from "@/lib/task-status";
import type { Task, TaskStatus } from "@/types";
import { secondaryButton } from "./ui";
import { TaskCard } from "./task-card";
import { Toast } from "./toast";

// One tab per task status, labelled from the shared mapping (lib/task-status.ts).
// `slug` is the value of the Activity page's `?tab=` query param (kept for old links).
// `empty` completes the sentence "Belum ada task ..." for that tab.
const tabs: { value: TaskStatus; label: string; slug: string; empty: string }[] = [
  { value: "awaiting_payment", slug: "menunggu-pembayaran", empty: "yang menunggu pembayaran" },
  { value: "ongoing", slug: "berjalan", empty: "yang sedang dikerjakan" },
  { value: "pending_confirmation", slug: "konfirmasi", empty: "yang menunggu konfirmasi" },
  { value: "scheduled", slug: "terjadwal", empty: "yang terjadwal" },
  { value: "history", slug: "riwayat", empty: "yang selesai" },
  { value: "waiting", slug: "menunggu", empty: "yang menunggu penyedia" },
  { value: "cancelled", slug: "dibatalkan", empty: "yang dibatalkan" },
  { value: "rejected", slug: "ditolak", empty: "yang ditolak penyedia" },
].map((tab) => ({ ...tab, value: tab.value as TaskStatus, label: TASK_STATUS_LABELS[tab.value as TaskStatus] }));

const DEFAULT_TAB: TaskStatus = "ongoing";
// Which non-empty tab an empty state points to first: things needing attention before history.
const SUGGESTION_ORDER: TaskStatus[] = ["pending_confirmation", "waiting", "awaiting_payment", "scheduled", "ongoing", "history", "cancelled", "rejected"];

function tabFromSlug(slug?: string): TaskStatus {
  return tabs.find((tab) => tab.slug === slug)?.value ?? DEFAULT_TAB;
}

/** `tab` is the `?tab=` slug (e.g. "menunggu"); unknown or missing opens Berjalan. */
export function ActivityList({ tab, newTaskId }: { tab?: string; newTaskId?: string }) {
  const [active, setActive] = useState<TaskStatus>(() => tabFromSlug(tab));
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toastOpen, setToastOpen] = useState(Boolean(newTaskId));
  const tabBarRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<Partial<Record<TaskStatus, HTMLButtonElement | null>>>({});

  useEffect(() => {
    getTasks()
      .then(setTasks)
      .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "Aktivitas gagal dimuat."))
      .finally(() => setLoading(false));
  }, []);

  // Drop `?new=` from the URL so a refresh doesn't repeat the toast and highlight.
  useEffect(() => {
    if (!newTaskId) return;
    const url = new URL(window.location.href);
    url.searchParams.delete("new");
    window.history.replaceState(window.history.state, "", url);
    const timer = window.setTimeout(() => setToastOpen(false), 4000);
    return () => window.clearTimeout(timer);
  }, [newTaskId]);

  // Keep the active tab fully visible in the horizontally scrollable tab bar.
  useEffect(() => {
    const bar = tabBarRef.current;
    const tab = tabRefs.current[active];
    if (!bar || !tab) return;
    const left = tab.offsetLeft;
    const right = left + tab.offsetWidth;
    if (left < bar.scrollLeft || right > bar.scrollLeft + bar.clientWidth) {
      bar.scrollTo({ left: Math.max(0, left - 16), behavior: "smooth" });
    }
  }, [active]);

  const countFor = (status: TaskStatus) => tasks.filter((task) => task.status === status).length;
  const filtered = tasks.filter((task) => task.status === active);
  // The new task goes first so its highlight is at the top of the list.
  const ordered = newTaskId
    ? [...filtered.filter((task) => task.id === newTaskId), ...filtered.filter((task) => task.id !== newTaskId)]
    : filtered;
  const activeTab = tabs.find((tab) => tab.value === active) ?? tabs[0];
  const suggestion = SUGGESTION_ORDER.filter((status) => status !== active && countFor(status) > 0)
    .map((status) => tabs.find((tab) => tab.value === status)!)[0];

  return (
    <>
      <div ref={tabBarRef} role="tablist" aria-label="Status task" className="relative flex flex-wrap gap-2 rounded-help border border-line bg-white p-1.5">
        {tabs.map((tab) => (
          <button
            key={tab.value}
            ref={(element) => { tabRefs.current[tab.value] = element; }}
            type="button"
            role="tab"
            aria-selected={active === tab.value}
            onClick={() => setActive(tab.value)}
            className={`focus-ring inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-nav px-3.5 text-meta transition ${active === tab.value ? "bg-ink font-bold text-white" : "font-semibold text-ink-2 hover:bg-canvas hover:text-ink"}`}
          >
            {tab.label}
            <span className={`grid h-5 min-w-5 place-items-center rounded-pill px-1.5 text-[12px] font-bold ${active === tab.value ? "bg-white/20 text-white" : "bg-soft text-ink-2"}`}>{loading ? "-" : countFor(tab.value)}</span>
          </button>
        ))}
      </div>
      {error && <p role="alert" className="rounded-input border border-danger-line bg-danger-bg p-4 text-meta font-semibold text-danger-fg">{error}</p>}
      <div className="flex flex-col gap-4">
        {loading ? (
          <p className="col-span-full py-12 text-center text-muted">Memuat aktivitas...</p>
        ) : ordered.length ? (
          ordered.map((task) => <TaskCard key={task.id} task={task} highlighted={task.id === newTaskId} />)
        ) : (
          <div className="card px-6 py-16 text-center">
            <h2 className="text-[22px] font-extrabold text-ink">Belum ada task {activeTab.empty}</h2>
            {suggestion ? (
              <>
                <p className="mt-2 text-ink-2">
                  {suggestion.value === "waiting" ? `Task baru kamu ada di ${suggestion.label}.` : `Task kamu ada di ${suggestion.label}.`}
                </p>
                <button type="button" onClick={() => setActive(suggestion.value)} className={`${secondaryButton} mt-5`}>
                  Lihat {suggestion.label}
                </button>
              </>
            ) : (
              <p className="mt-2 text-ink-2">Task pada status ini akan muncul secara otomatis.</p>
            )}
          </div>
        )}
      </div>
      <Toast toast={toastOpen ? { tone: "success", message: "Task berhasil dibuat" } : undefined} onClose={() => setToastOpen(false)} />
    </>
  );
}
