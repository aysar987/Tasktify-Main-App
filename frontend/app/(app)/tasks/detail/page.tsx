"use client";

import {
  CalendarDays,
  CircleDollarSign,
  MapPin,
} from "lucide-react";
import { useEffect, useState } from "react";
import type { ReadonlyURLSearchParams } from "next/navigation";
import { withSearchParams } from "@/components/search-params";
import { TaskActions } from "@/components/task-actions";
import { LiveLocation } from "@/components/live-location";
import { PaymentPanel } from "@/components/payment-panel";
import { TaskGallery } from "@/components/task-photos";
import { InfoRow, PageHeader, StatusBadge } from "@/components/ui";
import { getTask } from "@/lib/api";
import { rupiah } from "@/lib/format";
import type { Task } from "@/types";
import { AssignedProviderCard, NoProviderCard, TaskClientCard } from "@/components/task-people";
import { TaskEndedNotice } from "@/components/task-status-notice";

export default withSearchParams(TaskDetailPage);

function TaskDetailPage({ query }: { query: ReadonlyURLSearchParams }) {
  const id = query.get("id") ?? "";
  const [task, setTask] = useState<Task>();
  const [error, setError] = useState("");
  useEffect(() => {
    getTask(id)
      .then(setTask)
      .catch((cause: unknown) =>
        setError(cause instanceof Error ? cause.message : "Task gagal dimuat."),
      );
  }, [id]);
  if (error)
    return (
      <div role="alert" className="rounded-card bg-danger-bg p-6 font-semibold text-danger-fg">
        {error}
      </div>
    );
  if (!task)
    return (
      <p className="py-16 text-center text-muted">Memuat detail task...</p>
    );
  // Decided by the backend per task: the same account can be the client of
  // one task and the provider of another.
  const perspective = task.perspective ?? "client";
  const isAdmin = perspective === "admin";
  // Cancelled and rejected tasks get one status block and nothing that says "open".
  const ended = task.status === "cancelled" || task.status === "rejected";
  const working = task.status === "scheduled" || task.status === "ongoing";
  const location =
    task.location ||
    (task.addressHidden === "expired"
      ? "Alamat disembunyikan"
      : "Ditampilkan setelah task diambil");
  return (
    <>
      <PageHeader
        title={task.title}
        size="detail"
        backHref="/activity"
        meta={
          <>
            <StatusBadge status={task.status} />
            <span className="text-meta text-muted">{task.id}</span>
          </>
        }
      />
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_360px]">
        <div className="flex min-w-0 flex-col gap-6">
          {/* Where the provider is comes first while they are on the way or at work. */}
          {!isAdmin && task.provider && working && <LiveLocation task={task} perspective={perspective} />}
          <TaskGallery images={task.images} />
          <section className="card p-6 sm:p-7">
            <h2 className="text-[20px] font-extrabold text-ink">Informasi task</h2>
            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              <InfoRow icon={MapPin} label="Lokasi" value={location} />
              <InfoRow icon={CalendarDays} label="Jadwal" value={task.date} />
            </div>
            <div className="mt-6 border-t border-divider pt-6">
              <h3 className="text-[17px] font-extrabold text-ink">Catatan</h3>
              <p className="mt-2 whitespace-pre-line text-body text-ink-2">{task.note}</p>
            </div>
          </section>
        </div>
        <aside className="flex flex-col gap-5 lg:sticky lg:top-6">
          <section className="card p-6">
            <span className="flex items-center gap-2 text-meta text-muted">
              <CircleDollarSign className="size-4" strokeWidth={2} /> Anggaran
            </span>
            <strong className="mt-1 block text-[28px] font-extrabold leading-tight text-ink">{rupiah(task.budget)}</strong>
          </section>
          <TaskEndedNotice task={task} perspective={perspective} />
          {/* The assigned provider sees the client; the client sees the provider; admins see both. */}
          {perspective === "provider" ? (
            task.client && <TaskClientCard client={task.client} task={task} showChat />
          ) : task.status === "rejected" ? null : task.provider ? (
            // A cancelled task no longer has anyone "bertugas"; the rejection notice names the provider.
            <AssignedProviderCard provider={task.provider} title={ended ? "Penyedia" : undefined} />
          ) : ended ? null : task.status === "awaiting_payment" ? (
            <section className="rounded-card bg-warn-bg p-6">
              <h2 className="text-[17px] font-extrabold text-warn-fg">Menunggu pembayaran</h2>
              <p className="mt-2 text-[15px] leading-relaxed text-warn-fg">
                Task akan dipublikasikan ke penyedia setelah pembayaran Anda selesai.
              </p>
            </section>
          ) : (
            <NoProviderCard />
          )}
          {isAdmin && task.client && (
            <TaskClientCard client={task.client} task={task} showChat={false} />
          )}
          {!isAdmin && (
            <>
              {(task.provider || task.status === "awaiting_payment") && !ended && (
                <PaymentPanel taskId={task.id} amount={task.budget} perspective={perspective} />
              )}
              <TaskActions
                taskId={task.id}
                status={task.status}
                perspective={perspective}
                providerId={task.provider?.id}
                onStatus={(status) => {
                  // Show the new status right away, then reload for details such as when it ended.
                  setTask((current) => (current ? { ...current, status } : current));
                  getTask(id).then(setTask).catch(() => undefined);
                }}
              />
            </>
          )}
        </aside>
      </div>
    </>
  );
}
