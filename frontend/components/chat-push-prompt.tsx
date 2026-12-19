"use client";

import { BellRing } from "lucide-react";
import { useEffect, useState } from "react";
import {
  enablePush,
  needsHomeScreenInstall,
  pushAvailableOnServer,
  pushPermission,
  pushSupported,
  syncPushSubscription,
} from "@/lib/push";

type State = "hidden" | "ask" | "denied" | "install";

/** Asks once for permission to push new chat messages to this device, and keeps the subscription registered. */
export function ChatPushPrompt() {
  const [state, setState] = useState<State>("hidden");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function init() {
      if (needsHomeScreenInstall()) {
        if (!cancelled) setState("install");
        return;
      }
      if (!pushSupported() || !(await pushAvailableOnServer())) return;
      const permission = await pushPermission();
      if (permission === "granted") {
        await syncPushSubscription().catch(() => undefined);
        return;
      }
      if (!cancelled) setState(permission === "denied" ? "denied" : "ask");
    }
    void init();
    return () => {
      cancelled = true;
    };
  }, []);

  async function enable() {
    setBusy(true);
    try {
      const permission = await enablePush();
      setState(permission === "denied" ? "denied" : permission === "granted" ? "hidden" : "ask");
    } catch {
      setState("ask");
    } finally {
      setBusy(false);
    }
  }

  if (state === "hidden") return null;
  const message = {
    ask: "Aktifkan notifikasi agar pesan baru masuk ke HP Anda walau aplikasi ditutup.",
    denied: "Notifikasi diblokir. Izinkan notifikasi Tasktify di pengaturan browser atau HP untuk menerima pesan baru.",
    install: "Untuk menerima notifikasi chat di iPhone, tambahkan Tasktify ke Layar Utama lalu buka dari sana.",
  }[state];

  return (
    <div className="flex shrink-0 items-center gap-3 rounded-input bg-tint p-4">
      <BellRing className="size-6 shrink-0 text-link" />
      <p className="min-w-0 flex-1 text-small leading-5 text-ink-2">{message}</p>
      {state === "ask" && (
        <button
          type="button"
          onClick={() => void enable()}
          disabled={busy}
          className="btn btn-primary min-h-10 shrink-0 px-4 text-small"
        >
          Aktifkan
        </button>
      )}
    </div>
  );
}
