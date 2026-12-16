"use client";

/* eslint-disable @next/next/no-img-element */
import { Check, IdCard, LoaderCircle, MapPin, ShieldAlert, ShieldCheck, ShieldQuestion, X } from "lucide-react";
import { FormEvent, useState } from "react";
import { getProviderKtpUrl, rejectProvider, verifyProvider } from "@/lib/api";
import type { Provider } from "@/types";
import { dangerButton, primaryButton, secondaryButton } from "./ui";

const STATUS_META = {
  pending: { icon: ShieldQuestion, label: "Menunggu review", className: "bg-warn-bg text-warn-fg" },
  verified: { icon: ShieldCheck, label: "Terverifikasi", className: "bg-success-bg text-success-fg" },
  rejected: { icon: ShieldAlert, label: "Ditolak", className: "bg-danger-bg text-danger-fg" },
};

export function AdminProviderCard({
  provider,
  onUpdated,
}: {
  provider: Provider;
  onUpdated: (provider: Provider) => void;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [rejecting, setRejecting] = useState(false);
  const [ktpUrl, setKtpUrl] = useState<string>();
  const [ktpLoading, setKtpLoading] = useState(false);

  async function toggleKtp() {
    if (ktpUrl) {
      URL.revokeObjectURL(ktpUrl);
      setKtpUrl(undefined);
      return;
    }
    setKtpLoading(true);
    setError("");
    try {
      setKtpUrl(await getProviderKtpUrl(provider.id));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Foto KTP gagal dimuat.");
    } finally {
      setKtpLoading(false);
    }
  }

  async function approve() {
    setLoading(true);
    setError("");
    try {
      onUpdated(await verifyProvider(provider.id));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Verifikasi gagal.");
    } finally {
      setLoading(false);
    }
  }

  async function reject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const note = String(new FormData(event.currentTarget).get("note") ?? "");
    setLoading(true);
    setError("");
    try {
      onUpdated(await rejectProvider(provider.id, note));
      setRejecting(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Penolakan gagal.");
    } finally {
      setLoading(false);
    }
  }

  const statusMeta = STATUS_META[provider.verificationStatus];
  const StatusIcon = statusMeta.icon;

  return (
    <article className="card p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-4">
          <span className="grid size-12 shrink-0 place-items-center rounded-full bg-gradient-icon font-bold text-white">{provider.initials}</span>
          <div>
            <h3 className="text-card-title font-extrabold text-ink">{provider.name}</h3>
            <p className="text-meta text-muted">{provider.title} · {provider.category}</p>
          </div>
        </div>
        <span className={`inline-flex items-center gap-1.5 badge gap-1.5 ${statusMeta.className}`}>
          <StatusIcon className="size-3.5" />
          {statusMeta.label}
        </span>
      </div>
      {provider.location && (
        <p className="mt-3 flex items-center gap-2 text-meta text-ink-2">
          <MapPin className="size-4 text-muted" />
          {provider.location}
        </p>
      )}
      {provider.bio && <p className="mt-3 text-meta leading-6 text-ink-2">{provider.bio}</p>}
      {provider.verificationNote && (
        <p className="mt-3 rounded-input border border-danger-line bg-danger-bg p-3 text-meta text-danger-fg">
          <strong>Alasan ditolak:</strong> {provider.verificationNote}
        </p>
      )}
      {provider.hasKtp && (
        <div className="mt-4">
          <button
            type="button"
            disabled={ktpLoading}
            onClick={toggleKtp}
            className={`${secondaryButton} min-h-10 w-full text-meta`}
          >
            {ktpLoading ? <LoaderCircle className="size-4 animate-spin" /> : <IdCard className="size-4" />}
            {ktpUrl ? "Sembunyikan KTP" : "Lihat KTP"}
          </button>
          {ktpUrl && <img src={ktpUrl} alt={`KTP ${provider.name}`} className="mt-3 max-h-64 w-full rounded-input border border-line object-contain" />}
        </div>
      )}
      {error && (
        <p role="alert" className="mt-3 rounded-input border border-danger-line bg-danger-bg p-3 text-meta font-semibold text-danger-fg">
          {error}
        </p>
      )}
      {provider.verificationStatus !== "verified" && (
        <div className="mt-4 flex flex-wrap gap-3">
          <button type="button" disabled={loading} onClick={approve} className={primaryButton}>
            <Check className="size-5" /> Verifikasi
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => setRejecting((prev) => !prev)}
            className={dangerButton}
          >
            <X className="size-5" /> Tolak
          </button>
        </div>
      )}
      {rejecting && (
        <form onSubmit={reject} className="mt-4 space-y-3 rounded-input bg-soft-blue p-4">
          <label className="block text-meta font-bold text-ink">
            Alasan penolakan (opsional)
            <textarea
              name="note"
              rows={2}
              className="input-field mt-2 min-h-24 py-3"
              placeholder="Contoh: foto profil tidak jelas, data tidak lengkap..."
            />
          </label>
          <button disabled={loading} className={`${dangerButton} w-full`}>
            Kirim penolakan
          </button>
        </form>
      )}
    </article>
  );
}
