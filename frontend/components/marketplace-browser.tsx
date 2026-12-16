"use client";

import { ArrowLeftRight, ChevronDown, Store } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { MARKETPLACE_PAGE_SIZE, MARKETPLACE_SEARCH_MAX, getMarketplaceListings } from "@/lib/api";
import { userErrorMessage } from "@/lib/errors";
import { marketplaceCategories } from "@/lib/marketplace-categories";
import { MarketplaceListingCard } from "@/components/marketplace-listing-card";
import type { MarketplaceListing } from "@/types";
import { compareByRating } from "@/components/rating-badge";
import { PageSection, SearchHero, chipActiveClass, chipClass, primaryButton, secondaryButton } from "@/components/ui";

const categories = marketplaceCategories;
const PAGE_SIZE = 12;

type FeeSort = "default" | "asc" | "desc";
type RelevanceSort = "relevan" | "rating" | "jobs";
type OpenMenu = "fee" | "terkait" | "filter" | null;

export function MarketplaceBrowser({ title, initialQuery = "" }: { title: string; initialQuery?: string }) {
  const [query, setQuery] = useState(initialQuery);
  const [listings, setListings] = useState<MarketplaceListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  // True while the server may have more results than loaded so far.
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState("");

  const [feeSort, setFeeSort] = useState<FeeSort>("default");
  const [relevanceSort, setRelevanceSort] = useState<RelevanceSort>("relevan");
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [verifiedOnly, setVerifiedOnly] = useState(false);

  const [openMenu, setOpenMenu] = useState<OpenMenu>(null);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const toolbarRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError("");
      try {
        const page = await getMarketplaceListings(query);
        setListings(page);
        setHasMore(page.length === MARKETPLACE_PAGE_SIZE);
      } catch (cause) {
        setError(userErrorMessage(cause, "Daftar marketplace gagal dimuat."));
      } finally {
        setLoading(false);
      }
    }, 200);

    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (toolbarRef.current && !toolbarRef.current.contains(event.target as Node)) setOpenMenu(null);
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const filtered = useMemo(() => {
    let result = listings.filter((listing) => {
      const matchesCategory = selectedCategories.length === 0 || selectedCategories.includes(listing.category);
      const matchesVerified = !verifiedOnly || listing.verified;
      return matchesCategory && matchesVerified;
    });

    if (relevanceSort === "rating") {
      // Rated lapaks first; "Baru" ones (no reviews) after them, not ranked as 0 stars.
      result = [...result].sort(compareByRating);
    } else if (relevanceSort === "jobs") {
      result = [...result].sort((a, b) => b.jobs - a.jobs);
    }

    if (feeSort === "asc") {
      result = [...result].sort((a, b) => a.priceFrom - b.priceFrom);
    } else if (feeSort === "desc") {
      result = [...result].sort((a, b) => b.priceFrom - a.priceFrom);
    }

    return result;
  }, [listings, selectedCategories, verifiedOnly, relevanceSort, feeSort]);

  const visible = filtered.slice(0, visibleCount);
  const searchTerm = query.trim();

  // Show the next loaded lapaks, fetching the next page from the server when needed.
  async function loadMore() {
    if (filtered.length > visibleCount || !hasMore) {
      setVisibleCount((count) => count + PAGE_SIZE);
      return;
    }
    setLoadingMore(true);
    try {
      const page = await getMarketplaceListings(query, "", listings.length);
      setListings((current) => [...current, ...page.filter((item) => !current.some((existing) => existing.id === item.id))]);
      setHasMore(page.length === MARKETPLACE_PAGE_SIZE);
      setVisibleCount((count) => count + PAGE_SIZE);
    } catch (cause) {
      setError(userErrorMessage(cause, "Daftar marketplace gagal dimuat."));
    } finally {
      setLoadingMore(false);
    }
  }
  const activeFilterCount = selectedCategories.length + (verifiedOnly ? 1 : 0);

  function toggleCategory(item: string) {
    setSelectedCategories((current) =>
      current.includes(item) ? current.filter((c) => c !== item) : [...current, item],
    );
    setVisibleCount(PAGE_SIZE);
  }

  const menuClass = "absolute left-0 top-full z-20 mt-2 w-52 overflow-hidden rounded-input border border-line bg-white p-1.5 shadow-card";
  const menuItemClass = (selected: boolean) =>
    `focus-ring flex min-h-10 w-full cursor-pointer items-center rounded-nav px-3 text-left text-[15px] transition hover:bg-canvas ${selected ? "bg-tint font-bold text-link" : "font-semibold text-ink-2"}`;

  return (
    <>
      <SearchHero
        title={title}
        label="Cari lapak"
        value={query}
        maxLength={MARKETPLACE_SEARCH_MAX}
        placeholder="Cari lapak atau jasa, misalnya keran"
        onChange={(value) => {
          setQuery(value);
          setVisibleCount(PAGE_SIZE);
        }}
      />

      <PageSection className="pb-10 pt-7 lg:pb-[72px]" innerClassName="flex flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div ref={toolbarRef} className="relative flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <button
                type="button"
                aria-expanded={openMenu === "fee"}
                onClick={() => setOpenMenu((current) => (current === "fee" ? null : "fee"))}
                className={feeSort !== "default" ? chipActiveClass : chipClass}
              >
                Fee <ChevronDown className="size-4" strokeWidth={2} />
              </button>
              {openMenu === "fee" && (
                <div className={menuClass}>
                  {(
                    [
                      ["default", "Semua Harga"],
                      ["asc", "Harga Terendah"],
                      ["desc", "Harga Tertinggi"],
                    ] as [FeeSort, string][]
                  ).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => {
                        setFeeSort(value);
                        setOpenMenu(null);
                        setVisibleCount(PAGE_SIZE);
                      }}
                      className={menuItemClass(feeSort === value)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="relative">
              <button
                type="button"
                aria-expanded={openMenu === "terkait"}
                onClick={() => setOpenMenu((current) => (current === "terkait" ? null : "terkait"))}
                className={relevanceSort !== "relevan" ? chipActiveClass : chipClass}
              >
                Terkait <ChevronDown className="size-4" strokeWidth={2} />
              </button>
              {openMenu === "terkait" && (
                <div className={menuClass}>
                  {(
                    [
                      ["relevan", "Paling Relevan"],
                      ["rating", "Rating Tertinggi"],
                      ["jobs", "Tugas Terbanyak"],
                    ] as [RelevanceSort, string][]
                  ).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => {
                        setRelevanceSort(value);
                        setOpenMenu(null);
                        setVisibleCount(PAGE_SIZE);
                      }}
                      className={menuItemClass(relevanceSort === value)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="relative">
              <button
                type="button"
                aria-expanded={openMenu === "filter"}
                onClick={() => setOpenMenu((current) => (current === "filter" ? null : "filter"))}
                className={activeFilterCount > 0 ? chipActiveClass : chipClass}
              >
                Filter <ArrowLeftRight className="size-4 rotate-90" strokeWidth={2} />
                {activeFilterCount > 0 && (
                  <span className="grid h-5 min-w-5 place-items-center rounded-pill bg-accent px-1 text-[12px] font-bold text-white">{activeFilterCount}</span>
                )}
              </button>
              {openMenu === "filter" && (
                <div className="absolute left-0 top-full z-20 mt-2 w-72 rounded-help border border-line bg-white p-5 shadow-card sm:left-auto sm:right-0">
                  <p className="mb-3 text-meta font-bold text-ink">Kategori</p>
                  <div className="flex flex-wrap gap-2">
                    {categories.map((item) => {
                      const selected = selectedCategories.includes(item);
                      return (
                        <button
                          key={item}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => toggleCategory(item)}
                          className={`${selected ? chipActiveClass : chipClass} min-h-9 px-3.5 text-meta`}
                        >
                          {item}
                        </button>
                      );
                    })}
                  </div>
                  <label className="mt-4 flex cursor-pointer items-center gap-2.5 border-t border-divider pt-4 text-[15px] font-semibold text-ink">
                    <input
                      type="checkbox"
                      checked={verifiedOnly}
                      onChange={(event) => {
                        setVerifiedOnly(event.target.checked);
                        setVisibleCount(PAGE_SIZE);
                      }}
                      className="size-[18px] cursor-pointer rounded accent-accent"
                    />
                    Hanya Terverifikasi
                  </label>
                  {activeFilterCount > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategories([]);
                        setVerifiedOnly(false);
                        setVisibleCount(PAGE_SIZE);
                      }}
                      className={`${secondaryButton} mt-4 min-h-10 w-full text-meta`}
                    >
                      Reset filter
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          <p className="text-meta text-muted" aria-live="polite">
            {loading ? (
              "Memuat marketplace..."
            ) : (
              <>
                Menampilkan <strong className="font-bold text-ink">{visible.length}</strong> jasa dari total{" "}
                <strong className="font-bold text-ink">{filtered.length}</strong>
                {searchTerm && <> untuk &ldquo;{searchTerm}&rdquo;</>}
              </>
            )}
          </p>
        </div>

        {error && (
          <p role="alert" className="rounded-input border border-danger-line bg-danger-bg p-4 text-meta font-semibold text-danger-fg">
            {error}
          </p>
        )}

        {visible.length > 0 && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
            {visible.map((listing) => (
              <MarketplaceListingCard key={listing.id} listing={listing} />
            ))}
          </div>
        )}

        {!loading && !error && filtered.length === 0 && (
          <div className="card px-6 py-16 text-center">
            <span className="icon-box mx-auto">
              <Store className="size-7" strokeWidth={2} />
            </span>
            {searchTerm ? (
              <>
                <h2 className="mt-5 text-[22px] font-extrabold text-ink">Tidak ada hasil untuk &ldquo;{searchTerm}&rdquo;</h2>
                <ul className="mx-auto mt-3 max-w-sm space-y-1 text-left text-meta text-ink-2">
                  <li>• Periksa ejaan kata pencarian.</li>
                  <li>• Coba kata yang lebih umum, misalnya &ldquo;pipa&rdquo; atau &ldquo;listrik&rdquo;.</li>
                  <li>• Atau buat task, supaya penyedia yang bisa membantu mengambilnya.</li>
                </ul>
                <Link href="/create-task" className={`${primaryButton} mt-6`}>
                  Buat task
                </Link>
              </>
            ) : (
              <>
                <h2 className="mt-5 text-[22px] font-extrabold text-ink">Belum ada lapak yang cocok</h2>
                <p className="mt-2 text-ink-2">Coba pilih kategori lain atau hapus filter.</p>
              </>
            )}
          </div>
        )}

        {!loading && (filtered.length > visible.length || (hasMore && filtered.length > 0)) && (
          <div className="flex justify-center">
            <button type="button" disabled={loadingMore} onClick={() => void loadMore()} className={`${secondaryButton} min-h-12 px-8`}>
              {loadingMore ? "Memuat..." : "Muat lebih banyak"}
            </button>
          </div>
        )}
      </PageSection>
    </>
  );
}
