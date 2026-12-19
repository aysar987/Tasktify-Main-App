"use client";

import { CalendarDays, Check, CircleDollarSign, LoaderCircle, MapPin } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { ReadonlyURLSearchParams } from "next/navigation";
import { withSearchParams } from "@/components/search-params";
import { TaskGallery } from "@/components/task-photos";
import { Toast, useToast } from "@/components/toast";
import { VerificationGate } from "@/components/verification-gate";
import { InfoRow, PageHeader, primaryButton } from "@/components/ui";
import { ApiError, VERIFICATION_ERROR_CODES, claimTask, getOpenTask, getProfile } from "@/lib/api";
import { isConnectionError, userErrorMessage } from "@/lib/errors";
import { rupiah } from "@/lib/format";
import type { AccountVerification, Task } from "@/types";
import { detailHref } from "@/lib/links";

export default withSearchParams(MarketplaceTaskDetailPage);

function MarketplaceTaskDetailPage({ query }: { query: ReadonlyURLSearchParams }) {
  const id = query.get("id") ?? "";
  const router = useRouter();
  const [task, setTask] = useState<Task>();
  const [error, setError] = useState("");
  const [claiming, setClaiming] = useState(false);
  // Set when the task can no longer be taken (taken by someone else or cancelled).
  const [unavailable, setUnavailable] = useState("");
  const { toast, show: showToast, close: closeToast } = useToast();
  // Set when the account must be verified before taking tasks.
  const [gate, setGate] = useState<AccountVerification>();

  // An unverified account gets the verification screen instead of an error.
  function handleError(cause: unknown, fallback: string) {
    if (cause instanceof ApiError && cause.code && VERIFICATION_ERROR_CODES.includes(cause.code)) {
      getProfile()
        .then((profile) => setGate(profile.verification))
        .catch(() => setError(cause.message));
      return;
    }
    setError(cause instanceof Error ? cause.message : fallback);
  }

  useEffect(() => {
    getOpenTask(id)
      .then(setTask)
      .catch((cause: unknown) => handleError(cause, "Task gagal dimuat."));
  }, [id]);

  async function claim() {
    if (claiming) return;
    setClaiming(true);
    try {
      await claimTask(id);
      showToast("success", "Task berhasil diambil");
      router.push(detailHref("tasks", id));
    } catch (cause) {
      setClaiming(false);
      if (cause instanceof ApiError && cause.code && VERIFICATION_ERROR_CODES.includes(cause.code)) {
        handleError(cause, "Task gagal diambil.");
        return;
      }
      // The task stays on screen; the error is shown as a toast.
      const message = isConnectionError(cause)
        ? "Gagal mengambil task. Coba lagi."
        : userErrorMessage(cause, "Gagal mengambil task. Coba lagi.");
      // Taken by someone else or cancelled meanwhile (not "you already have an active task").
      if (cause instanceof ApiError && (cause.code === "NOT_FOUND" || cause.code === "CONFLICT")) {
        setUnavailable(message);
      }
      showToast("error", message);
    }
  }

  // After approval the notification brings the user back to this task.
  if (gate) return <VerificationGate verification={gate} returnTo={detailHref("marketplace", id)} />;
  if (error)
    return (
      <div role="alert" className="rounded-card bg-danger-bg p-6 font-semibold text-danger-fg">
        {error}
      </div>
    );
  if (!task) return <p className="py-16 text-center text-muted">Memuat detail task...</p>;

  return (
    <>
      <PageHeader
        title={task.title}
        size="detail"
        backHref="/marketplace"
        meta={<span className="text-meta text-muted">{task.id}</span>}
      />
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_360px]">
        <div className="flex min-w-0 flex-col gap-6">
          <TaskGallery images={task.images} />
          <section className="card p-6 sm:p-7">
            <h2 className="text-[20px] font-extrabold text-ink">Informasi task</h2>
            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              <InfoRow icon={MapPin} label="Area" value={task.location || "Ditampilkan setelah task diambil"} />
              <InfoRow icon={CalendarDays} label="Jadwal" value={task.date} />
            </div>
            <div className="mt-6 border-t border-divider pt-6">
              <h3 className="text-[17px] font-extrabold text-ink">Catatan</h3>
              <p className="mt-2 whitespace-pre-line text-body text-ink-2">{task.note}</p>
            </div>
          </section>
        </div>
        <aside className="card flex flex-col gap-4 p-6 lg:sticky lg:top-6">
          <div>
            <span className="flex items-center gap-2 text-meta text-muted">
              <CircleDollarSign className="size-4" strokeWidth={2} /> Harga tetap
            </span>
            <strong className="mt-1 block text-[28px] font-extrabold leading-tight text-ink">{rupiah(task.budget)}</strong>
          </div>
          {unavailable ? (
            <p role="status" className="rounded-input bg-danger-bg p-4 text-[15px] font-semibold text-danger-fg">
              {unavailable} Task ini tidak bisa diambil lagi.
            </p>
          ) : (
            <>
              <p className="text-[15px] leading-relaxed text-ink-2">Alamat lengkap dan kontak klien ditampilkan setelah Anda mengambil task ini.</p>
              <button type="button" disabled={claiming} onClick={claim} className={`${primaryButton} min-h-[52px] w-full text-base`}>
                {claiming ? <LoaderCircle className="size-5 animate-spin" /> : <Check className="size-5" strokeWidth={2.4} />} Ambil task ini
              </button>
            </>
          )}
        </aside>
      </div>
      <Toast toast={toast} onClose={closeToast} />
    </>
  );
}
