import { MapPin } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { rupiah } from "@/lib/format";
import type { MarketplaceListing } from "@/types";
import { RatingBadge } from "@/components/rating-badge";
import { detailHref } from "@/lib/links";

/** Lapak card used on Beranda and /market. The whole card is one link. */
export function MarketplaceListingCard({ listing }: { listing: MarketplaceListing }) {
  return (
    <Link
      href={detailHref("market", listing.id)}
      className="card-hover focus-ring card group flex h-full flex-col overflow-hidden transition hover:border-field"
    >
      <div className="relative aspect-[16/10] overflow-hidden bg-image-empty">
        {listing.imageUrl && <Image unoptimized src={listing.imageUrl} alt="" fill className="object-cover" />}
      </div>
      <div className="flex flex-1 flex-col gap-3.5 px-5 pb-5 pt-[18px]">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate text-card-title text-ink group-hover:text-link">{listing.name}</h3>
            <p className="truncate text-meta text-muted">{listing.category}</p>
          </div>
          <RatingBadge rating={listing.rating} reviewCount={listing.reviewCount} />
        </div>
        <div className="mt-auto flex items-end justify-between gap-3 border-t border-divider pt-3.5">
          <div>
            <span className="block text-[12px] leading-4 text-muted">Mulai dari</span>
            <strong className="text-[18px] font-extrabold leading-6 text-ink">{rupiah(listing.priceFrom)}</strong>
          </div>
          <span className="flex min-w-0 items-center gap-1 text-small text-muted">
            <MapPin className="size-[15px] shrink-0" strokeWidth={2} />
            <span className="truncate">{listing.location}</span>
          </span>
        </div>
      </div>
    </Link>
  );
}
