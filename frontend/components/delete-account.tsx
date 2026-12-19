"use client";

import { LoaderCircle, Trash2 } from "lucide-react";
import { useState } from "react";
import { deleteAccount } from "@/lib/api";
import { disablePush } from "@/lib/push";
import { getSupabase } from "@/lib/supabase";
import { inputClass } from "./ui";

const CONFIRM_WORD = "HAPUS";

/** Permanent account deletion, required by Google Play and the App Store. */
export function DeleteAccountSection() {
  const [open, setOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function remove() {
    setBusy(true);
    setError("");
    try {
      // Before deleting: the push registration needs a valid session.
      await disablePush();
      await deleteAccount();
      await getSupabase().auth.signOut().catch(() => undefined);
      window.location.assign("/login");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Akun gagal dihapus.");
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl border border-red-200 bg-white p-6">
      <h2 className="font-[var(--font-manrope)] text-xl font-extrabold text-red-700">Hapus akun</h2>
      <p className="mt-2 text-sm leading-6 text-slate-600">
        Akun, profil, lapak, riwayat task, chat, dan foto Anda akan dihapus permanen dan tidak bisa dikembalikan. Task yang masih berjalan harus selesai atau dibatalkan dulu.
      </p>
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="mt-4 inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-red-300 px-4 font-bold text-red-700 transition hover:bg-red-50"
        >
          <Trash2 className="size-5" /> Hapus akun saya
        </button>
      ) : (
        <div className="mt-4 space-y-3">
          <label className="block text-sm font-bold text-slate-700">
            Ketik {CONFIRM_WORD} untuk mengonfirmasi
            <input value={confirmText} onChange={(event) => setConfirmText(event.target.value)} className={inputClass} autoComplete="off" />
          </label>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={busy || confirmText.trim().toUpperCase() !== CONFIRM_WORD}
              onClick={() => void remove()}
              className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl bg-red-600 px-4 font-bold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy ? <LoaderCircle className="size-5 animate-spin" /> : <Trash2 className="size-5" />} Hapus permanen
            </button>
            <button type="button" disabled={busy} onClick={() => { setOpen(false); setConfirmText(""); setError(""); }} className="min-h-11 cursor-pointer rounded-xl px-4 font-bold text-slate-600 hover:bg-slate-100">
              Batal
            </button>
          </div>
        </div>
      )}
      {error && <p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700">{error}</p>}
    </section>
  );
}
