"use client";

import { ShieldAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { AdminBannerManager } from "@/components/admin-banner-manager";
import { AdminReportList } from "@/components/admin-report-list";
import { AdminListingCard } from "@/components/admin-listing-card";
import { AdminProviderCard } from "@/components/admin-provider-card";
import { PageHeader, chipActiveClass, chipClass } from "@/components/ui";
import { getAdminMarketplaceListings, getAdminProviders, getProfile } from "@/lib/api";
import type { MarketplaceListing, Profile, Provider, ProviderVerificationStatus } from "@/types";

const tabs: { value: ProviderVerificationStatus | "all"; label: string }[] = [
  { value: "pending", label: "Menunggu" },
  { value: "verified", label: "Terverifikasi" },
  { value: "rejected", label: "Ditolak" },
  { value: "all", label: "Semua" },
];

const sections = [
  { value: "providers", label: "Verifikasi akun" },
  { value: "listings", label: "Lapak" },
  { value: "banners", label: "Banner dashboard" },
  { value: "reports", label: "Laporan" },
] as const;

export default function AdminPage() {
  const [profile, setProfile] = useState<Profile>();
  const [section, setSection] = useState<(typeof sections)[number]["value"]>("providers");
  const [tab, setTab] = useState<ProviderVerificationStatus | "all">("pending");
  const [providers, setProviders] = useState<Provider[]>([]);
  const [listingTab, setListingTab] = useState<ProviderVerificationStatus | "all">("pending");
  const [listings, setListings] = useState<MarketplaceListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    getProfile().then(setProfile).catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!profile || profile.role !== "admin" || section !== "providers") return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError("");
      try {
        const items = await getAdminProviders(tab === "all" ? undefined : tab);
        if (!cancelled) setProviders(items);
      } catch (cause) {
        if (!cancelled) setError(cause instanceof Error ? cause.message : "Data gagal dimuat.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [profile, section, tab]);

  useEffect(() => {
    if (!profile || profile.role !== "admin" || section !== "listings") return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError("");
      try {
        const items = await getAdminMarketplaceListings(listingTab === "all" ? undefined : listingTab);
        if (!cancelled) setListings(items);
      } catch (cause) {
        if (!cancelled) setError(cause instanceof Error ? cause.message : "Data gagal dimuat.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [profile, section, listingTab]);

  if (profile && profile.role !== "admin")
    return (
      <div className="card flex flex-col items-center p-8 text-center">
        <span className="grid size-[60px] place-items-center rounded-icon bg-danger-bg">
          <ShieldAlert className="size-7 text-danger-fg" />
        </span>
        <h2 className="mt-5 text-card-title font-extrabold text-ink">Akses ditolak</h2>
        <p className="mt-2 text-body text-ink-2">Halaman ini khusus untuk admin.</p>
      </div>
    );

  return (
    <>
      <PageHeader
        title={section === "providers" ? "Verifikasi akun" : section === "listings" ? "Lapak" : section === "reports" ? "Laporan" : "Banner dashboard"}
      />
      <div className="flex flex-wrap gap-2 self-start rounded-help border border-line bg-white p-1.5">
        {sections.map((item) => (
          <button
            key={item.value}
            type="button"
            aria-pressed={section === item.value}
            onClick={() => setSection(item.value)}
            className={`focus-ring inline-flex h-10 shrink-0 cursor-pointer items-center rounded-nav px-3.5 text-meta transition ${section === item.value ? "bg-ink font-bold text-white" : "font-semibold text-ink-2 hover:bg-canvas hover:text-ink"}`}
          >
            {item.label}
          </button>
        ))}
      </div>
      {section === "reports" ? (
        <AdminReportList />
      ) : section === "banners" ? (
        <AdminBannerManager />
      ) : section === "listings" ? (
        <>
          <div className="flex flex-wrap gap-2">
            {tabs.map((item) => (
              <button
                key={item.value}
                type="button"
                aria-pressed={listingTab === item.value}
                onClick={() => setListingTab(item.value)}
                className={listingTab === item.value ? chipActiveClass : chipClass}
              >
                {item.label}
              </button>
            ))}
          </div>
          {error && (
            <p role="alert" className="rounded-input border border-danger-line bg-danger-bg p-4 text-meta font-semibold text-danger-fg">
              {error}
            </p>
          )}
          {loading ? (
            <p className="py-16 text-center text-muted">Memuat...</p>
          ) : listings.length === 0 ? (
            <div className="card px-6 py-16 text-center text-body text-muted">
              Tidak ada lapak di kategori ini.
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {listings.map((listing) => (
                <AdminListingCard
                  key={listing.id}
                  listing={listing}
                  onUpdated={(updated) => setListings((prev) => prev.map((item) => (item.id === updated.id ? updated : item)))}
                  onDeleted={(id) => setListings((prev) => prev.filter((item) => item.id !== id))}
                />
              ))}
            </div>
          )}
        </>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            {tabs.map((item) => (
              <button
                key={item.value}
                type="button"
                aria-pressed={tab === item.value}
                onClick={() => setTab(item.value)}
                className={tab === item.value ? chipActiveClass : chipClass}
              >
                {item.label}
              </button>
            ))}
          </div>
          {error && (
            <p role="alert" className="rounded-input border border-danger-line bg-danger-bg p-4 text-meta font-semibold text-danger-fg">
              {error}
            </p>
          )}
          {loading ? (
            <p className="py-16 text-center text-muted">Memuat...</p>
          ) : providers.length === 0 ? (
            <div className="card px-6 py-16 text-center text-body text-muted">
              Tidak ada pengajuan Verifikasi akun di kategori ini.
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {providers.map((provider) => (
                <AdminProviderCard
                  key={provider.id}
                  provider={provider}
                  onUpdated={(updated) => setProviders((prev) => prev.map((item) => (item.id === updated.id ? updated : item)))}
                />
              ))}
            </div>
          )}
        </>
      )}
    </>
  );
}
