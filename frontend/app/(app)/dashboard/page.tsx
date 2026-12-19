"use client";

import { ChevronDown, ChevronRight, LogOut, Search } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { MarketplaceListingCard } from "@/components/marketplace-listing-card";
import { primaryButton, secondaryButton } from "@/components/ui";
import { getBanners, getMarketplaceListings, getProfile, getTasks } from "@/lib/api";
import { getSupabase } from "@/lib/supabase";
import { appHref, detailHref } from "@/lib/links";
import { taskStatusLabel } from "@/lib/task-status";
import type { Banner, MarketplaceListing, Profile, Task, TaskStatus } from "@/types";

type Slide = { kind: "photo"; banner: Banner };

// Orders that are taken or being worked on; shown as a bar above the bottom navbar.
const ACTIVE_STATUSES: TaskStatus[] = ["waiting", "scheduled", "ongoing", "pending_confirmation"];

export default function DashboardPage() {
  const [profile, setProfile] = useState<Profile>();
  const [listings, setListings] = useState<MarketplaceListing[]>([]);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [activeTasks, setActiveTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeSlide, setActiveSlide] = useState(0);
  const [trackIndex, setTrackIndex] = useState(1);
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [transitionEnabled, setTransitionEnabled] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const carouselRef = useRef<HTMLElement | null>(null);
  const dragStartX = useRef(0);
  const didDrag = useRef(false);

  useEffect(() => {
    Promise.all([getProfile(), getMarketplaceListings(), getBanners()])
      .then(([nextProfile, nextListings, nextBanners]) => {
        setProfile(nextProfile);
        setListings(nextListings);
        setBanners(nextBanners);
      })
      .finally(() => setLoading(false));
    // Separate from the page data: a failure here only hides the bar.
    getTasks()
      .then((tasks) => setActiveTasks(tasks.filter((task) => ACTIVE_STATUSES.includes(task.status))))
      .catch(() => setActiveTasks([]));
  }, []);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setMenuOpen(false);
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const slides: Slide[] = banners.map((banner): Slide => ({ kind: "photo", banner }));

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      setActiveSlide(0);
      setTrackIndex(1);
      setDragOffset(0);
      setTransitionEnabled(false);
      requestAnimationFrame(() => setTransitionEnabled(true));
    });
    return () => cancelAnimationFrame(frame);
  }, [slides.length]);

  useEffect(() => {
    if (slides.length < 2 || isDragging) return;
    let frame = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    const tick = (time: number) => {
      elapsed += time - lastTime;
      lastTime = time;
      if (elapsed >= 4500) {
        elapsed = 0;
        setActiveSlide((current) => {
          const next = (current + 1) % slides.length;
          setTransitionEnabled(true);
          setTrackIndex(next + 1);
          return next;
        });
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [isDragging, slides.length]);

  const renderedSlides = slides.length > 1 ? [slides[slides.length - 1], ...slides, slides[0]] : slides;
  const slideWidth = renderedSlides.length ? 100 / renderedSlides.length : 100;
  const trackTransform = `translate3d(calc(-${trackIndex * slideWidth}% + ${dragOffset}px), 0, 0)`;
  const initials = (profile?.fullName || profile?.username || "U")
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  function search(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = String(new FormData(event.currentTarget).get("query") ?? "").trim();
    if (query) window.location.assign(`/market?q=${encodeURIComponent(query)}`);
  }

  async function logout() {
    await getSupabase().auth.signOut();
    window.location.assign("/login");
  }

  const shortcuts = [
    { href: "/create-task", image: "/images/AddTask.svg", alt: "Add Task", title: "Buat Task", text: "Minta bantuan orang lain" },
    { href: "/penyedia", image: "/images/DoTask.svg", alt: "Do Task", title: "Ambil Task", text: "Kerjakan task, dapat penghasilan" },
    { href: "/market", image: "/images/MarketPlace.svg", alt: "Marketplace", title: "Marketplace", text: "Pesan jasa siap pakai" },
  ];
  const recommended = listings.slice(0, 3);

  return (
    <>
      <section
        ref={carouselRef}
        onPointerDown={(event) => {
          if (slides.length < 2) return;
          setIsDragging(true);
          setTransitionEnabled(false);
          dragStartX.current = event.clientX;
          didDrag.current = false;
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          if (!isDragging) return;
          const offset = event.clientX - dragStartX.current;
          if (Math.abs(offset) > 4) didDrag.current = true;
          setDragOffset(offset);
        }}
        onPointerUp={(event) => {
          if (!isDragging) return;
          const width = carouselRef.current?.clientWidth ?? 1;
          const offset = event.clientX - dragStartX.current;
          const threshold = Math.max(50, width * 0.18);
          setIsDragging(false);
          setTransitionEnabled(true);
          setDragOffset(0);
          if (Math.abs(offset) >= threshold) {
            setActiveSlide((current) => {
              const next = offset < 0 ? (current + 1) % slides.length : (current - 1 + slides.length) % slides.length;
              setTrackIndex(next + 1);
              return next;
            });
          }
          event.currentTarget.releasePointerCapture(event.pointerId);
        }}
        onPointerCancel={() => {
          setIsDragging(false);
          setTransitionEnabled(true);
          setDragOffset(0);
        }}
        className="relative z-20 aspect-[2/1] touch-pan-y select-none bg-gradient-icon md:aspect-[24/5]"
      >
        {/* clip only the slide track so the account menu can overflow the banner */}
        {slides.length > 0 && (
          <div className="absolute inset-0 overflow-hidden">
          <div
            onTransitionEnd={(event) => {
              if (event.target !== event.currentTarget || slides.length < 2) return;
              if (trackIndex === 0) {
                setTransitionEnabled(false);
                setTrackIndex(slides.length);
                setActiveSlide(slides.length - 1);
                requestAnimationFrame(() => setTransitionEnabled(true));
              } else if (trackIndex === slides.length + 1) {
                setTransitionEnabled(false);
                setTrackIndex(1);
                setActiveSlide(0);
                requestAnimationFrame(() => setTransitionEnabled(true));
              }
            }}
            className={`absolute inset-y-0 left-0 flex h-full ${isDragging ? "cursor-grabbing" : "cursor-grab"}`}
            style={{
              width: `${renderedSlides.length * 100}%`,
              transform: trackTransform,
              transition: transitionEnabled ? "transform 520ms cubic-bezier(0.65, 0, 0.35, 1)" : "none",
            }}
          >
            {renderedSlides.map((slide, index) => (
              <div key={`${slide.banner.id}-${index}`} style={{ width: `${100 / renderedSlides.length}%` }} className="relative h-full shrink-0">
                <picture className="absolute inset-0 block">
                  <source media="(min-width: 768px)" srcSet={slide.banner.desktopImageUrl} />
                  <img
                    src={slide.banner.mobileImageUrl}
                    alt=""
                    draggable={false}
                    loading={index === trackIndex ? "eager" : "lazy"}
                    decoding="async"
                    className="pointer-events-none h-full w-full"
                  />
                </picture>
                <Link href={appHref(slide.banner.href)} onClick={(event) => { if (didDrag.current) event.preventDefault(); }} className="absolute inset-0" aria-label="Buka banner" />
              </div>
            ))}
          </div>
          </div>
        )}
        {/* keep taps here out of the carousel's pointer capture so menu links still click */}
        <div onPointerDown={(event) => event.stopPropagation()} className="absolute inset-x-3 top-3 z-20 flex items-center gap-3 sm:hidden">
          <form onSubmit={search} role="search" className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-muted" />
            <input name="query" aria-label="Cari jasa atau lapak" placeholder="Cari jasa atau lapak…" className="h-11 w-full rounded-pill border-0 bg-white/95 pl-11 pr-4 text-[15px] text-ink shadow-search outline-none placeholder:text-placeholder focus:ring-4 focus:ring-focus" />
          </form>
          <div ref={menuRef} className="relative shrink-0">
            <button
              type="button"
              aria-label="Menu akun"
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              onClick={() => setMenuOpen((current) => !current)}
              className="focus-ring flex size-11 cursor-pointer items-center justify-center rounded-full border-2 border-white bg-white/95 p-0.5 shadow-search"
            >
              {profile?.avatarUrl ? (
                <Image unoptimized src={profile.avatarUrl} alt="Foto profil" width={40} height={40} className="size-9 rounded-full object-cover" />
              ) : (
                <span className="grid size-9 place-items-center rounded-full bg-ink text-xs font-bold text-white">{initials}</span>
              )}
            </button>

            {menuOpen && (
              <div className="absolute right-0 top-full z-30 mt-2 w-56 overflow-hidden rounded-help border border-line bg-surface shadow-card">
                <div className="border-b border-divider px-4 py-3">
                  <p className="truncate text-[15px] font-bold text-ink">{profile?.fullName || profile?.username || "Pengguna"}</p>
                </div>
                <div className="p-1.5">
                  <Link href="/profile" onClick={() => setMenuOpen(false)} className="focus-ring flex min-h-11 items-center justify-between rounded-nav px-3 text-[15px] font-semibold text-ink-2 hover:bg-canvas"><span>Kelola akun</span><ChevronDown className="size-4 -rotate-90" /></Link>
                  <Link href="/activity" onClick={() => setMenuOpen(false)} className="focus-ring flex min-h-11 items-center justify-between rounded-nav px-3 text-[15px] font-semibold text-ink-2 hover:bg-canvas"><span>Aktivitas</span><ChevronDown className="size-4 -rotate-90" /></Link>
                  <button type="button" onClick={() => { setMenuOpen(false); void logout(); }} className="focus-ring flex min-h-11 w-full items-center justify-between rounded-nav px-3 text-left text-[15px] font-semibold text-danger-fg hover:bg-danger-bg active:scale-100"><span>Keluar</span><LogOut className="size-4" /></button>
                </div>
              </div>
            )}
          </div>
        </div>
        {slides.length > 1 && (
          <div className="pointer-events-none absolute bottom-4 left-5 flex items-center gap-2 sm:bottom-8 sm:left-12">
            {slides.map((slide, index) => (
              <button
                key={slide.banner.id}
                type="button"
                aria-label={`Pilih banner ${index + 1}`}
                aria-current={activeSlide === index ? "true" : undefined}
                onClick={() => {
                  if (didDrag.current) return;
                  setTransitionEnabled(true);
                  setActiveSlide(index);
                  setTrackIndex(index + 1);
                }}
                className={`focus-ring pointer-events-auto h-2 cursor-pointer rounded-pill shadow-[0_1px_4px_rgb(6_24_48/0.45)] transition-all duration-300 ${activeSlide === index ? "w-7 bg-white" : "w-2 bg-white/55 hover:bg-white/80"}`}
              />
            ))}
          </div>
        )}
      </section>

      {/* Content below the edge-to-edge banner keeps the page width and padding. */}
      <div className="px-4 pt-2 sm:px-6 sm:pt-3 lg:px-10">
      <div className="mx-auto flex w-full max-w-[1100px] flex-col gap-8">
      <section aria-label="Akun" className="flex flex-wrap items-center gap-3.5 rounded-greet bg-surface px-4 py-2.5 sm:px-5 sm:py-3">
        {loading ? (
          <>
            <span className="size-14 shrink-0 animate-pulse rounded-full bg-soft" />
            <span className="flex flex-col gap-1.5">
              <span className="h-3.5 w-12 animate-pulse rounded-pill bg-soft" />
              <span className="h-5 w-48 max-w-full animate-pulse rounded-pill bg-soft" />
            </span>
          </>
        ) : (
          <>
            {profile?.avatarUrl ? (
              <Image unoptimized src={profile.avatarUrl} alt="" width={56} height={56} className="size-14 shrink-0 rounded-full object-cover" />
            ) : (
              <span className="grid size-14 shrink-0 place-items-center rounded-full bg-ink text-[20px] font-bold text-white">{initials}</span>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-[12px] font-semibold text-muted">Halo,</p>
              <h1 className="truncate text-[18px] font-extrabold leading-tight text-ink">
                {profile?.fullName || profile?.username || "Pengguna"}
              </h1>
            </div>
          </>
        )}
      </section>

      {/* Phones: just the three icon tiles in a row. Larger screens: white cards with text. */}
      <nav aria-label="Pintasan" className="-mt-4 grid grid-cols-3 gap-4 sm:gap-5">
        {shortcuts.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            aria-label={item.title}
            className="focus-ring group flex items-center gap-4 justify-self-center rounded-icon-lg sm:justify-self-stretch sm:card sm:card-hover sm:rounded-card sm:px-5 sm:py-3.5"
          >
            <span className="grid size-[76px] shrink-0 place-items-center rounded-icon-lg bg-tint sm:size-[60px] sm:rounded-icon">
              <Image src={item.image} alt={item.alt} width={120} height={120} className="size-14 transition-transform duration-200 group-hover:scale-105 sm:size-12" />
            </span>
            <span className="hidden min-w-0 sm:block">
              <span className="block text-[17px] font-extrabold leading-tight text-ink">{item.title}</span>
              <span className="mt-1 block text-meta text-muted">{item.text}</span>
            </span>
          </Link>
        ))}
      </nav>

      <section className="flex flex-col gap-5">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-[24px] font-extrabold tracking-[-0.02em] text-white sm:text-h2">Rekomendasi Jasa</h2>
          <Link href="/market" className={`${secondaryButton} min-h-10 px-5 text-meta`}>
            Lihat semua
          </Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
          {loading
            ? Array.from({ length: 3 }).map((_, index) => (
                <div key={index} className="card overflow-hidden">
                  <div className="aspect-[16/10] animate-pulse bg-image-empty" />
                  <div className="flex flex-col gap-2 px-5 pb-5 pt-[18px]">
                    <div className="h-5 w-3/4 animate-pulse rounded-pill bg-soft" />
                    <div className="h-4 w-1/2 animate-pulse rounded-pill bg-soft" />
                    <div className="mt-2 flex items-center justify-between border-t border-divider pt-3">
                      <div className="h-5 w-20 animate-pulse rounded-pill bg-soft" />
                      <div className="h-4 w-16 animate-pulse rounded-pill bg-soft" />
                    </div>
                  </div>
                </div>
              ))
            : (
              <>
                {recommended.map((listing) => (
                  <MarketplaceListingCard key={listing.id} listing={listing} />
                ))}
                {recommended.length < 3 && (
                  <div className="relative flex flex-col items-start overflow-hidden rounded-card bg-gradient-help p-7">
                    <Image src="/images/logo-tasktify.svg" alt="" width={54} height={72} className="absolute right-6 top-6 h-[72px] w-auto" />
                    <h3 className="mt-auto max-w-[70%] pt-16 text-[22px] font-extrabold leading-tight text-ink">Jelajahi lebih banyak jasa</h3>
                    <p className="mt-2 text-meta text-ink-2">Lihat semua lapak di Market dan pilih yang paling cocok.</p>
                    <Link href="/market" className={`${primaryButton} mt-5`}>Buka Market</Link>
                  </div>
                )}
              </>
            )}
        </div>
      </section>

      {activeTasks.length > 0 && (
        <>
          {/* Room so the fixed bar never covers the last cards. */}
          <div aria-hidden className="h-20" />
          <Link
            href={activeTasks.length === 1 ? detailHref("tasks", activeTasks[0].id) : "/activity"}
            className="focus-ring fixed inset-x-3 bottom-[calc(80px+env(safe-area-inset-bottom))] z-30 flex items-center gap-3 rounded-card bg-surface px-4 py-3 shadow-xl ring-1 ring-line lg:inset-x-auto lg:bottom-6 lg:right-6 lg:w-[380px]"
          >
            <span className="relative grid size-10 shrink-0 place-items-center rounded-full bg-tint">
              <span className="size-2.5 animate-ping rounded-full bg-link" />
              <span className="absolute size-2.5 rounded-full bg-link" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-small font-semibold text-muted">
                {activeTasks[0].perspective === "provider" ? "Pekerjaan aktif" : "Pesanan aktif"} · {taskStatusLabel(activeTasks[0].status)}
              </span>
              <span className="block truncate text-[15px] font-extrabold text-ink">
                {activeTasks.length === 1 ? activeTasks[0].title : `${activeTasks[0].title} +${activeTasks.length - 1} lainnya`}
              </span>
            </span>
            <ChevronRight className="size-5 shrink-0 text-muted" />
          </Link>
        </>
      )}
      </div>
      </div>
    </>
  );
}
