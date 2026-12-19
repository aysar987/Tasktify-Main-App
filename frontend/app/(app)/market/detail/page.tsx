"use client";

import { Flag, MapPin, MessageSquareText, Plus } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { ReadonlyURLSearchParams } from "next/navigation";
import { withSearchParams } from "@/components/search-params";
import { getMarketplaceListing, reportMarketplaceListing } from "@/lib/api";
import { ReportDialog } from "@/components/report-dialog";
import { rupiah, serviceUnitLabels } from "@/lib/format";
import type { MarketplaceListing } from "@/types";
import { OpeningHoursCard } from "@/components/opening-hours-card";
import { RatingBadge } from "@/components/rating-badge";
import { PageHeader, outlineButton, primaryButton } from "@/components/ui";

export default withSearchParams(MarketplaceListingDetailPage);

function MarketplaceListingDetailPage({ query }: { query: ReadonlyURLSearchParams }) {
  const id = query.get("id") ?? "";
  const [listing, setListing] = useState<MarketplaceListing>();
  const [error, setError] = useState("");
  const [reporting, setReporting] = useState(false);

  useEffect(() => {
    getMarketplaceListing(id)
      .then(setListing)
      .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "Lapak gagal dimuat."));
  }, [id]);

  if (error)
    return (
      <div role="alert" className="rounded-card bg-danger-bg p-6 font-semibold text-danger-fg">
        {error}
      </div>
    );
  if (!listing) return <p className="py-16 text-center text-muted">Memuat lapak...</p>;

  const services = listing.services?.filter((service) => service.isActive) ?? [];

  const serviceTypeLabel = (type: string) =>
    type === "buyer_location" ? "Pembeli datang ke lokasi" : type === "provider_travel" ? "Penjual datang ke pembeli" : "Antar-jemput";

  return (
    <>
      <PageHeader title={listing.name} size="detail" backHref="/market" meta={<><span className="text-meta text-muted">{listing.category}</span><RatingBadge rating={listing.rating} reviewCount={listing.reviewCount} size="md" /></>} />

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_360px]">
        <div className="flex min-w-0 flex-col gap-6">
          <div className="relative aspect-[16/9] overflow-hidden rounded-card bg-image-empty">
            {listing.imageUrl && <Image unoptimized src={listing.imageUrl} alt="" fill className="object-cover" />}
          </div>

          <section className="card p-6 sm:p-7">
            <h2 className="text-[20px] font-extrabold text-ink">Deskripsi Layanan</h2>
            <p className="mt-3 whitespace-pre-line text-body text-ink-2">{listing.description}</p>
          </section>

          <section className="flex flex-col gap-3">
            <h2 className="text-[20px] font-extrabold text-ink">Jenis Jasa</h2>
            {services.map((service, index) => (
              <div key={index} className="card flex items-center justify-between gap-4 px-5 py-4">
                <div className="min-w-0 flex-1">
                  <h3 className="truncate text-[17px] font-extrabold text-ink">{service.name}</h3>
                  {service.description && <p className="mt-0.5 truncate text-meta text-muted">{service.description}</p>}
                  {service.duration && <p className="mt-1 text-small text-muted">Estimasi: {service.duration}</p>}
                </div>
                <div className="shrink-0 text-right">
                  <strong className="block text-[17px] font-extrabold text-ink">{rupiah(service.price)}</strong>
                  <span className="text-small text-muted">{serviceUnitLabels[service.unit] ?? service.unit}</span>
                </div>
                {listing.providerId && (
                  <Link
                    href={`/request-task?listing=${encodeURIComponent(listing.id)}&service=${index}`}
                    aria-label={`Pesan ${service.name}`}
                    className="focus-ring grid size-10 shrink-0 place-items-center rounded-full bg-gradient-primary text-white shadow-btn transition hover:brightness-110"
                  >
                    <Plus className="size-5" strokeWidth={2.4} />
                  </Link>
                )}
              </div>
            ))}
            {services.length === 0 && <p className="card p-5 text-meta text-muted">Detail jenis jasa belum tersedia.</p>}
          </section>

          <section className="grid gap-5 sm:grid-cols-2">
            <OpeningHoursCard hours={listing.operatingHours} />
            <div className="flex flex-col gap-5">
              {listing.termsWarranty && (
                <div className="card p-6">
                  <h2 className="text-card-title text-ink">Syarat &amp; garansi</h2>
                  <p className="mt-3 whitespace-pre-line text-[15px] leading-relaxed text-ink-2">{listing.termsWarranty}</p>
                </div>
              )}
              {(listing.instagramUrl || listing.tiktokUrl) && (
                <div className="card p-6">
                  <h2 className="text-card-title text-ink">Media sosial</h2>
                  <div className="mt-3 flex flex-wrap gap-4 text-[15px] font-bold text-link">
                    {listing.instagramUrl && <a href={listing.instagramUrl} target="_blank" rel="noreferrer" className="focus-ring rounded hover:text-link-hover hover:underline">Instagram</a>}
                    {listing.tiktokUrl && <a href={listing.tiktokUrl} target="_blank" rel="noreferrer" className="focus-ring rounded hover:text-link-hover hover:underline">TikTok</a>}
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>

        <aside className="card flex flex-col gap-5 p-6 lg:sticky lg:top-6">
          <div>
            <span className="block text-meta text-muted">Mulai dari</span>
            <strong className="mt-1 block text-[28px] font-extrabold leading-tight text-ink">{rupiah(listing.priceFrom)}</strong>
          </div>
          <div className="flex flex-col gap-2 border-t border-divider pt-5 text-[15px] text-ink-2">
            <span className="flex items-center gap-2 font-semibold text-ink">
              <MapPin className="size-5 shrink-0 text-accent" strokeWidth={2} />
              {listing.location}
            </span>
            {listing.fullAddress && <p className="leading-relaxed">{listing.fullAddress}</p>}
          </div>
          {listing.serviceTypes.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {listing.serviceTypes.map((type) => (
                <span key={type} className="badge bg-tint text-link">
                  {serviceTypeLabel(type)}
                </span>
              ))}
            </div>
          )}
          <div className="flex flex-col gap-3">
            <Link href={`/chat?listing=${encodeURIComponent(listing.id)}`} className={`${primaryButton} min-h-[52px] w-full text-base`}>
              <MessageSquareText className="size-5" strokeWidth={2} /> Start Conversation
            </Link>
            {listing.whatsapp && (
              <a href={`https://wa.me/${listing.whatsapp}`} target="_blank" rel="noreferrer" className={`${outlineButton} min-h-[52px] w-full text-base`}>
                Hubungi via WhatsApp
              </a>
            )}
            <button type="button" onClick={() => setReporting(true)} className="focus-ring flex cursor-pointer items-center justify-center gap-1.5 rounded text-meta font-semibold text-muted hover:text-danger-fg">
              <Flag className="size-4" /> Laporkan lapak ini
            </button>
          </div>
        </aside>
        {reporting && (
          <ReportDialog title={`Laporkan ${listing.name}`} onSubmit={(reason) => reportMarketplaceListing(listing.id, reason)} onClose={() => setReporting(false)} />
        )}
      </div>
    </>
  );
}
