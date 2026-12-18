"use client";

import { Ban, Flag, LoaderCircle, MoreVertical } from "lucide-react";
import { useState } from "react";
import { blockConversationUser, reportConversation } from "@/lib/api";
import { inputClass } from "./ui";

/** Asks for a reason and sends a report. Used for chats and lapak. */
export function ReportDialog({ title, onSubmit, onClose }: { title: string; onSubmit: (reason: string) => Promise<void>; onClose: () => void }) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  async function send() {
    setBusy(true);
    setError("");
    try {
      await onSubmit(reason.trim());
      setSent(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Laporan gagal dikirim.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4" onClick={onClose}>
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl" onClick={(event) => event.stopPropagation()}>
        <h2 className="font-[var(--font-manrope)] text-lg font-extrabold">{title}</h2>
        {sent ? (
          <>
            <p className="mt-3 text-sm leading-6 text-slate-600">Terima kasih. Laporan Anda sudah kami terima dan akan ditinjau oleh admin.</p>
            <button type="button" onClick={onClose} className="mt-5 min-h-11 w-full cursor-pointer rounded-xl bg-slate-900 font-bold text-white">Tutup</button>
          </>
        ) : (
          <>
            <label className="mt-3 block text-sm font-bold text-slate-700">
              Apa masalahnya?
              <textarea value={reason} onChange={(event) => setReason(event.target.value)} maxLength={1000} rows={4} placeholder="Contoh: penipuan, kata-kata kasar, spam" className={`${inputClass} py-3`} />
            </label>
            {error && <p role="alert" className="mt-3 text-sm font-semibold text-red-700">{error}</p>}
            <div className="mt-5 flex gap-3">
              <button type="button" disabled={busy || !reason.trim()} onClick={() => void send()} className="inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-red-600 font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">
                {busy ? <LoaderCircle className="size-5 animate-spin" /> : <Flag className="size-5" />} Kirim laporan
              </button>
              <button type="button" onClick={onClose} className="min-h-11 cursor-pointer rounded-xl px-4 font-bold text-slate-600 hover:bg-slate-100">Batal</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/** "⋮" menu in an open chat: report or (un)block the other person. */
export function ChatSafetyMenu({ conversationId, name, blocked, onBlockedChange }: { conversationId: string; name: string; blocked: boolean; onBlockedChange: (blocked: boolean) => void }) {
  const [open, setOpen] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [busy, setBusy] = useState(false);

  async function toggleBlock() {
    setOpen(false);
    if (!blocked && !window.confirm(`Blokir ${name}? Kalian tidak akan bisa saling mengirim pesan.`)) return;
    setBusy(true);
    try {
      await blockConversationUser(conversationId, !blocked);
      onBlockedChange(!blocked);
    } catch (cause) {
      window.alert(cause instanceof Error ? cause.message : "Gagal memperbarui blokir.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="relative ml-auto shrink-0">
      <button type="button" disabled={busy} onClick={() => setOpen((value) => !value)} aria-label="Opsi percakapan" aria-expanded={open} className="grid size-9 cursor-pointer place-items-center rounded-lg hover:bg-slate-100">
        <MoreVertical className="size-5" />
      </button>
      {open && (
        <div className="absolute right-0 top-10 z-20 w-48 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
          <button type="button" onClick={() => { setOpen(false); setReporting(true); }} className="flex w-full cursor-pointer items-center gap-2 px-4 py-3 text-left text-sm font-semibold hover:bg-slate-50">
            <Flag className="size-4" /> Laporkan
          </button>
          <button type="button" onClick={() => void toggleBlock()} className="flex w-full cursor-pointer items-center gap-2 px-4 py-3 text-left text-sm font-semibold text-red-700 hover:bg-red-50">
            <Ban className="size-4" /> {blocked ? "Buka blokir" : "Blokir"}
          </button>
        </div>
      )}
      {reporting && <ReportDialog title={`Laporkan ${name}`} onSubmit={(reason) => reportConversation(conversationId, reason)} onClose={() => setReporting(false)} />}
    </div>
  );
}
