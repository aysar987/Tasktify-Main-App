"use client";

import { BriefcaseBusiness, Check, MapPin, ShieldAlert, ShieldCheck, ShieldQuestion, Trash2, X } from "lucide-react";
import Image from "next/image";
import { FormEvent, useState } from "react";
import { deleteMarketplaceListing, rejectMarketplaceListing, verifyMarketplaceListing } from "@/lib/api";
import { rupiah } from "@/lib/format";
import type { MarketplaceListing } from "@/types";
import { dangerButton, primaryButton } from "./ui";
import { RatingBadge } from "@/components/rating-badge";

const STATUS_META = {
  pending: { icon: ShieldQuestion, label: "Menunggu review", className: "bg-warn-bg text-warn-fg" },
  verified: { icon: ShieldCheck, label: "Terverifikasi", className: "bg-success-bg text-success-fg" },
  rejected: { icon: ShieldAlert, label: "Ditolak", className: "bg-danger-bg text-danger-fg" },
};

export function AdminListingCard({
  listing,
  onUpdated,
  onDeleted,
}: {
  listing: MarketplaceListing;
  onUpdated: (listing: MarketplaceListing) => void;
  onDeleted: (id: string) => void;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [rejecting, setRejecting] = useState(false);

  async function approve() {
    setLoading(true);
    setError("");
    try {
      onUpdated(await verifyMarketplaceListing(listing.id));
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
      onUpdated(await rejectMarketplaceListing(listing.id, note));
      setRejecting(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Penolakan gagal.");
    } finally {
      setLoading(false);
    }
  }

  async function remove() {
    if (!window.confirm(`Hapus lapak "${listing.name}"?`)) return;
    setLoading(true);
    setError("");
    try {
      await deleteMarketplaceListing(listing.id);
      onDeleted(listing.id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Lapak gagal dihapus.");
      setLoading(false);
    }
  }

  const statusMeta = STATUS_META[listing.verificationStatus];
  const StatusIcon = statusMeta.icon;

  return (
    <article className="card overflow-hidden">
      <div className="relative flex h-32 items-center justify-center overflow-hidden bg-gradient-icon">
        {listing.imageUrl ? (
          <Image unoptimized src={listing.imageUrl} alt="" fill className="object-cover" />
        ) : (
          <BriefcaseBusiness className="size-10 text-white/90" strokeWidth={1.35} />
        )}
        <span className={`absolute right-2.5 top-2.5 inline-flex items-center gap-1.5 badge gap-1.5 ${statusMeta.className}`}>
          <StatusIcon className="size-3.5" />
          {statusMeta.label}
        </span>
      </div>
      <div className="p-5">
        <h3 className="text-card-title font-extrabold text-ink">{listing.name}</h3>
        <p className="text-meta text-muted">{listing.category}</p>
        <div className="mt-3 flex flex-wrap items-center gap-4 text-meta text-ink-2">
          <RatingBadge rating={listing.rating} reviewCount={listing.reviewCount} />
          <span className="flex items-center gap-1.5">
            <MapPin className="size-4 text-muted" />
            {listing.location}
          </span>
          <span>{rupiah(listing.priceFrom)}</span>
        </div>
        <p className="mt-3 line-clamp-2 text-meta leading-6 text-ink-2">{listing.description}</p>
        {!listing.providerId && (
          <p className="mt-3 rounded-input bg-warn-bg p-3 text-meta text-warn-fg">
            Pemilik lapak mungkin belum menyelesaikan Verifikasi akun. Lapak hanya bisa diverifikasi setelah akun pemiliknya terverifikasi.
          </p>
        )}
        {listing.verificationNote && (
          <p className="mt-3 rounded-input border border-danger-line bg-danger-bg p-3 text-meta text-danger-fg">
            <strong>Alasan ditolak:</strong> {listing.verificationNote}
          </p>
        )}
        {error && (
          <p role="alert" className="mt-3 rounded-input border border-danger-line bg-danger-bg p-3 text-meta font-semibold text-danger-fg">
            {error}
          </p>
        )}
        <div className="mt-4 flex flex-wrap gap-3">
          {listing.verificationStatus !== "verified" && (
            <button type="button" disabled={loading} onClick={approve} className={`${primaryButton} min-h-10 text-meta`}>
              <Check className="size-4" /> Verifikasi
            </button>
          )}
          {listing.verificationStatus !== "rejected" && (
            <button
              type="button"
              disabled={loading}
              onClick={() => setRejecting((prev) => !prev)}
              className={`${dangerButton} min-h-10 text-meta`}
            >
              <X className="size-4" /> Tolak
            </button>
          )}
          <button
            type="button"
            disabled={loading}
            onClick={remove}
            aria-label="Hapus lapak"
            className="focus-ring grid size-10 shrink-0 cursor-pointer place-items-center rounded-full border border-danger-line bg-white text-danger-fg hover:bg-danger-bg"
          >
            <Trash2 className="size-4" />
          </button>
        </div>
        {rejecting && (
          <form onSubmit={reject} className="mt-4 space-y-3 rounded-input bg-soft-blue p-4">
            <label className="block text-meta font-bold text-ink">
              Alasan penolakan (opsional)
              <textarea
                name="note"
                rows={2}
                className="input-field mt-2 min-h-24 py-3"
                placeholder="Contoh: deskripsi kurang jelas, kategori tidak sesuai..."
              />
            </label>
            <button disabled={loading} className={`${dangerButton} w-full`}>
              Kirim penolakan
            </button>
          </form>
        )}
      </div>
    </article>
  );
}
