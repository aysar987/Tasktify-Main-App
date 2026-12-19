"use client";

import { MapPin } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { ReadonlyURLSearchParams } from "next/navigation";
import { withSearchParams } from "@/components/search-params";
import { ProviderReviews } from "@/components/provider-reviews";
import { PageHeader, primaryButton } from "@/components/ui";
import { getProvider, getProviderRatings } from "@/lib/api";
import { rupiah } from "@/lib/format";
import type { Provider, Rating } from "@/types";
import { RatingBadge } from "@/components/rating-badge";

export default withSearchParams(ProviderDetailPage);

function ProviderDetailPage({ query }: { query: ReadonlyURLSearchParams }) {
  const id = query.get("id") ?? "";
  const [provider, setProvider] = useState<Provider>();
  const [ratings, setRatings] = useState<Rating[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([getProvider(id), getProviderRatings(id)])
      .then(([nextProvider, nextRatings]) => {
        setProvider(nextProvider);
        setRatings(nextRatings);
      })
      .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "Profil penyedia gagal dimuat."));
  }, [id]);

  if (error)
    return (
      <div role="alert" className="rounded-card bg-danger-bg p-6 font-semibold text-danger-fg">
        {error}
      </div>
    );
  if (!provider) return <p className="py-16 text-center text-muted">Memuat profil penyedia...</p>;

  return (
    <>
      <PageHeader title={provider.name} size="detail" backHref="/market" />
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_340px]">
        <div className="flex min-w-0 flex-col gap-6">
          <section className="card p-6 sm:p-7">
            <div className="flex items-center gap-4">
              <span className="grid size-16 shrink-0 place-items-center rounded-full bg-ink text-xl font-bold text-white">{provider.initials}</span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-[20px] font-extrabold text-ink">{provider.name}</h2>
                  {provider.verified && <span className="badge bg-success-bg text-success-fg">Akun terverifikasi</span>}
                </div>
                <p className="mt-1 text-[15px] text-muted">{provider.title}</p>
              </div>
            </div>
            <div className="mt-6 flex flex-wrap items-center gap-5 border-y border-divider py-4 text-[15px]">
              <RatingBadge rating={provider.rating} reviewCount={provider.reviewCount} />
              <span className="flex items-center gap-1.5 text-ink-2">
                <MapPin className="size-5 text-accent" strokeWidth={2} />
                {provider.location}
              </span>
            </div>
            {provider.bio && <p className="mt-4 text-body text-ink-2">{provider.bio}</p>}
          </section>
          <section className="flex flex-col gap-4">
            <h2 className="text-[20px] font-extrabold text-ink">Ulasan ({ratings.length})</h2>
            <ProviderReviews ratings={ratings} />
          </section>
        </div>
        <aside className="card flex flex-col gap-4 p-6 lg:sticky lg:top-6">
          <div>
            <span className="block text-meta text-muted">Mulai dari</span>
            <strong className="mt-1 block text-[28px] font-extrabold leading-tight text-ink">{rupiah(provider.priceFrom)}</strong>
          </div>
          <Link href={`/create-task?provider=${provider.id}`} className={`${primaryButton} min-h-[52px] w-full text-base`}>
            Pilih penyedia ini
          </Link>
        </aside>
      </div>
    </>
  );
}
