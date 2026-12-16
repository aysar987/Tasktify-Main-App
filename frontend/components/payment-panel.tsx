"use client";

import { Check, CreditCard, LoaderCircle, ShieldCheck } from "lucide-react";
import Script from "next/script";
import { useEffect, useState } from "react";
import { confirmCashPayment, createPayment, getPayment, subscribePayment } from "@/lib/api";
import { rupiah } from "@/lib/format";
import { midtransClientKey as clientKey, midtransSnapScriptUrl as snapScriptUrl } from "@/lib/midtrans";
import type { Payment, PaymentStatus } from "@/types";
import { primaryButton } from "./ui";

const STATUS_LABEL: Record<PaymentStatus, string> = {
  pending: "Menunggu pembayaran",
  settlement: "Sudah dibayar",
  capture: "Sudah dibayar",
  deny: "Pembayaran ditolak",
  cancel: "Pembayaran dibatalkan",
  expire: "Pembayaran kedaluwarsa",
  failure: "Pembayaran gagal",
  released: "Dana sudah dicairkan ke penyedia",
  refunded: "Dana sudah dikembalikan",
};

export function PaymentPanel({
  taskId,
  amount,
  perspective,
}: {
  taskId: string;
  amount: number;
  perspective: "client" | "provider";
}) {
  const [payment, setPayment] = useState<Payment>();
  const [scriptReady, setScriptReady] = useState(() => typeof window !== "undefined" && Boolean(window.snap));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    getPayment(taskId).then(setPayment).catch(() => undefined);
    return subscribePayment(taskId, setPayment);
  }, [taskId]);

  const paid = payment?.status === "settlement" || payment?.status === "capture" || payment?.status === "released";
  const refunded = payment?.status === "refunded";
  const cashPendingLock = payment?.method === "cash" && payment.status === "pending";
  const onlineRetryable =
    payment?.method === "online" &&
    !paid &&
    !refunded &&
    ["pending", "deny", "cancel", "expire", "failure"].includes(payment.status);

  async function payOnline() {
    if (!clientKey) {
      setError("Midtrans belum dikonfigurasi. Hubungi admin.");
      return;
    }
    if (!window.snap) {
      setError("Modul pembayaran belum siap, coba lagi sebentar.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const created = await createPayment(taskId, "online");
      setPayment(created);
      if (!created.snapToken) {
        setError("Token pembayaran tidak tersedia.");
        return;
      }
      window.snap.pay(created.snapToken, {
        onSuccess: () => getPayment(taskId).then(setPayment),
        onPending: () => getPayment(taskId).then(setPayment),
        onError: () => setError("Pembayaran gagal diproses."),
        onClose: () => getPayment(taskId).then(setPayment),
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Pembayaran gagal dibuat.");
    } finally {
      setLoading(false);
    }
  }

  async function confirmCash() {
    setLoading(true);
    setError("");
    try {
      setPayment(await confirmCashPayment(taskId));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Konfirmasi gagal.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="card p-6">
      <Script src={snapScriptUrl} data-client-key={clientKey} strategy="afterInteractive" onLoad={() => setScriptReady(true)} />
      <h2 className="flex items-center gap-2 text-card-title text-ink">
        <CreditCard className="size-5 text-link" /> Pembayaran
      </h2>
      <div className="mt-4 flex items-center justify-between">
        <span className="text-meta text-muted">Total tagihan</span>
        <strong className="text-ink">{rupiah(amount)}</strong>
      </div>
      {payment && (
        <p
          className={`mt-3 rounded-input border p-3 text-meta font-semibold ${paid ? "border-success-bg bg-success-bg text-success-fg" : "border-warn-bg bg-warn-bg text-warn-fg"}`}
        >
          {paid && <ShieldCheck className="mr-1.5 inline size-4" />}
          {STATUS_LABEL[payment.status]} ({payment.method === "cash" ? "Tunai" : "Online"})
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 rounded-input border border-danger-line bg-danger-bg p-3 text-meta font-semibold text-danger-fg">
          {error}
        </p>
      )}

      {perspective === "client" && onlineRetryable && (
        <button type="button" disabled={loading || !scriptReady} onClick={payOnline} className={`${primaryButton} mt-4 w-full`}>
          {loading ? <LoaderCircle className="size-5 animate-spin" /> : <CreditCard className="size-5" />}
          {payment?.status === "pending" ? "Selesaikan pembayaran" : "Coba bayar lagi"}
        </button>
      )}
      {perspective === "client" && cashPendingLock && (
        <p className="mt-3 text-xs text-muted">Menunggu konfirmasi dari penyedia bahwa pembayaran tunai sudah diterima.</p>
      )}

      {perspective === "provider" && !payment && (
        <p className="mt-3 text-xs text-muted">Menunggu klien melakukan pembayaran.</p>
      )}
      {perspective === "provider" && cashPendingLock && (
        <button type="button" disabled={loading} onClick={confirmCash} className={`${primaryButton} mt-4 w-full`}>
          {loading ? <LoaderCircle className="size-5 animate-spin" /> : <Check className="size-5" />} Tandai tunai sudah diterima
        </button>
      )}
      {perspective === "provider" && payment?.method === "online" && payment.status === "pending" && (
        <p className="mt-3 text-xs text-muted">Menunggu klien menyelesaikan pembayaran online.</p>
      )}
    </section>
  );
}
