"use client";

import { Bell, CheckCheck } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { getNotifications, markNotificationRead } from "@/lib/api";
import { readableNotification } from "@/lib/task-status";
import { appHref } from "@/lib/links";
import type { Notification } from "@/types";

export function NotificationList() {
  const [items, setItems] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const next = await getNotifications();
        if (!cancelled) setItems(next);
      } catch (cause) {
        if (!cancelled) setError(cause instanceof Error ? cause.message : "Notifikasi gagal dimuat.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    const timer = window.setInterval(load, 10000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  async function read(item: Notification) {
    if (item.readAt) return;
    setItems((prev) => prev.map((n) => (n.id === item.id ? { ...n, readAt: new Date().toISOString() } : n)));
    try {
      await markNotificationRead(item.id);
    } catch {
      setItems((prev) => prev.map((n) => (n.id === item.id ? { ...n, readAt: undefined } : n)));
    }
  }

  const unreadCount = items.filter((item) => !item.readAt).length;

  if (loading) return <p className="py-16 text-center text-muted">Memuat notifikasi...</p>;
  if (error)
    return (
      <p role="alert" className="rounded-input bg-danger-bg p-4 text-[15px] font-semibold text-danger-fg">
        {error}
      </p>
    );
  if (!items.length)
    return (
      <div className="card px-6 py-16 text-center">
        <span className="icon-box mx-auto">
          <Bell className="size-7" strokeWidth={2} />
        </span>
        <h2 className="mt-5 text-[22px] font-extrabold text-ink">Belum ada notifikasi</h2>
        <p className="mt-2 text-ink-2">Kabar terbaru soal task Anda akan muncul di sini.</p>
      </div>
    );

  return (
    <div className="flex flex-col gap-3">
      {unreadCount > 0 && (
        <p className="flex items-center gap-2 text-meta font-semibold text-link">
          <CheckCheck className="size-4" strokeWidth={2} /> {unreadCount} belum dibaca
        </p>
      )}
      {items.map((item) => {
        // Older notifications may still contain raw status values.
        const { title, body } = readableNotification(item.title, item.body);
        const unread = !item.readAt;
        return (
          <Link
            key={item.id}
            href={item.href ? appHref(item.href) : "#"}
            onClick={() => void read(item)}
            className={`card-hover focus-ring flex items-start gap-4 rounded-card border px-5 py-[18px] transition ${unread ? "border-line bg-soft-blue" : "border-line bg-white hover:bg-canvas"}`}
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-icon-sm bg-tint text-accent">
              <Bell className="size-5" strokeWidth={2} />
            </span>
            <div className="min-w-0 flex-1">
              <strong className="block text-[15px] font-bold text-ink">{title}</strong>
              <p className="mt-1 text-meta text-ink-2">{body}</p>
              <span className="mt-2 block text-small text-muted">
                {new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" }).format(new Date(item.createdAt))}
              </span>
            </div>
            {unread && <span className="mt-2 size-2 shrink-0 rounded-full bg-accent" aria-label="Belum dibaca" />}
          </Link>
        );
      })}
    </div>
  );
}
