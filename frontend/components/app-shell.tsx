"use client";

import { Briefcase, Bell, ChevronDown, Home, LogOut, MessageSquareText, Search, ShieldCheck, Store } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { getProfile, getUnreadConversationCount } from "@/lib/api";
import { CHAT_UNREAD_CHANGED } from "@/lib/chat-events";
import { useConversationOpen } from "@/lib/chat-view";
import { disablePush } from "@/lib/push";
import { getSupabase } from "@/lib/supabase";
import type { Profile } from "@/types";
import { Brand } from "./brand";
import { PullToRefresh } from "./pull-to-refresh";

const baseNavigation = [
  { href: "/dashboard", label: "Beranda", icon: Home },
  { href: "/market", label: "Market", icon: Briefcase },
  { href: "/notifications", label: "Notifikasi", icon: Bell },
  { href: "/chat", label: "Chat", icon: MessageSquareText },
  { href: "/manage-listing", label: "Kelola Lapak", icon: Store },
  // The app leaves lapak management to the website.
].filter((item) => !(process.env.NEXT_PUBLIC_MOBILE_BUILD && item.href === "/manage-listing"));

function UnreadBadge({ count, className = "" }: { count: number; className?: string }) {
  return (
    <span role="status" aria-label={`${count} percakapan belum dibaca`} className={`grid h-[22px] min-w-[22px] place-items-center rounded-pill bg-badge px-1.5 text-[12px] font-bold leading-none text-white ${className}`}>
      {count > 99 ? "99+" : count}
    </span>
  );
}

/**
 * Pages whose background spans the whole content area (a hero or a page-wide
 * gradient). They get no padding or width limit from the shell and lay out
 * their own sections with `PageSection` (components/ui.tsx).
 */
function isFullBleed(pathname: string) {
  return pathname === "/market" || pathname === "/penyedia" || pathname === "/request-task" || pathname === "/create-task";
}

/** Chat keeps the old padding: its conversation view sizes itself to the viewport from it. */
function usesLegacyPadding(pathname: string) {
  return pathname === "/chat";
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [profile, setProfile] = useState<Profile>();
  const [unreadChats, setUnreadChats] = useState(0);
  const conversationOpen = useConversationOpen((state) => state.open);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    getProfile()
      .then((loaded) => {
        setProfile(loaded);
        // A username the user didn't choose (Google, taken meanwhile, old random
        // suffix): ask once to keep or change it, then come back here.
        // Only an explicit false: an older API without this field must not trap users here.
        if (loaded.usernameConfirmed === false) router.replace(`/username?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
      })
      .catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per app load
  }, []);
  useEffect(() => {
    let cancelled = false;
    const refresh = () =>
      getUnreadConversationCount()
        .then((count) => { if (!cancelled) setUnreadChats(count); })
        .catch(() => undefined);
    const refreshWhenVisible = () => { if (!document.hidden) void refresh(); };
    void refresh();
    const timer = window.setInterval(refreshWhenVisible, 10000);
    window.addEventListener(CHAT_UNREAD_CHANGED, refresh);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener(CHAT_UNREAD_CHANGED, refresh);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, []);
  useEffect(() => {
    // Dot/number on the installed app icon where the platform supports it.
    const badgeApi = navigator as Navigator & { setAppBadge?: (count?: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
    const update = unreadChats > 0 ? badgeApi.setAppBadge?.(unreadChats) : badgeApi.clearAppBadge?.();
    update?.catch(() => undefined);
  }, [unreadChats]);
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const [refreshKey, setRefreshKey] = useState(0);
  // Remounting the page re-runs its data loading.
  const remountPage = useCallback(() => setRefreshKey((key) => key + 1), []);
  const isHome = pathname === "/dashboard";
  const navigation =
    profile?.role === "admin"
      ? [...baseNavigation, { href: "/admin", label: "Admin", icon: ShieldCheck }]
      : baseNavigation;
  const initials = (profile?.fullName || profile?.username || "U").split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();

  async function logout() {
    await disablePush();
    await getSupabase().auth.signOut();
    window.location.assign("/login");
  }

  function search(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = String(new FormData(event.currentTarget).get("query") ?? "").trim();
    if (query) window.location.assign(`/market?q=${encodeURIComponent(query)}`);
  }

  const legacyPadding = usesLegacyPadding(pathname);
  const fullBleed = isFullBleed(pathname);

  return (
    <div className="min-h-dvh bg-canvas">
      <a href="#main-content" className="fixed left-4 top-4 z-[100] -translate-y-24 rounded-pill bg-ink px-4 py-3 font-bold text-white focus:translate-y-0">Lewati ke konten</a>
      {isHome && (
        <header className="sticky top-0 z-40 hidden border-b border-line bg-surface sm:block">
          <div className="flex h-[76px] items-center gap-5 px-6 lg:px-8">
            <Brand showLogo={false} />
            <div className="ml-auto flex min-w-0 flex-1 items-center justify-end gap-4">
              <form onSubmit={search} role="search" className="relative min-w-0 flex-1 sm:max-w-[420px]">
                <Search className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-muted" />
                <input name="query" aria-label="Cari jasa atau lapak" placeholder="Cari jasa atau lapak…" className="h-[46px] w-full rounded-pill border border-line bg-soft pl-11 pr-5 text-[15px] text-ink outline-none transition placeholder:text-placeholder focus:border-accent focus:bg-white focus:ring-4 focus:ring-focus" />
              </form>
              <div ref={menuRef} className="relative shrink-0">
                <button
                  type="button"
                  aria-label="Menu akun"
                  aria-expanded={menuOpen}
                  aria-haspopup="menu"
                  onClick={() => setMenuOpen((current) => !current)}
                  className="focus-ring flex cursor-pointer items-center gap-1.5 rounded-pill p-0.5 pr-1 text-ink-2 transition hover:text-ink"
                >
                  {profile?.avatarUrl ? (
                    <Image unoptimized src={profile.avatarUrl} alt="Foto profil" width={42} height={42} className="size-[42px] rounded-full object-cover" />
                  ) : (
                    <span className="grid size-[42px] place-items-center rounded-full bg-ink text-meta font-bold text-white">{initials}</span>
                  )}
                  <ChevronDown className={`size-4 transition-transform ${menuOpen ? "rotate-180" : ""}`} />
                </button>

                {menuOpen && (
                  <div className="absolute right-0 top-full z-50 mt-2 w-60 overflow-hidden rounded-help border border-line bg-surface shadow-card">
                    <div className="border-b border-divider px-4 py-3">
                      <p className="truncate text-[15px] font-bold text-ink">{profile?.fullName || profile?.username || "Pengguna"}</p>
                    </div>
                    <div className="p-1.5">
                      <Link href="/profile" onClick={() => setMenuOpen(false)} className="focus-ring flex min-h-11 items-center justify-between rounded-nav px-3 text-[15px] font-semibold text-ink-2 transition hover:bg-canvas hover:text-ink">
                        <span>Kelola akun</span>
                        <ChevronDown className="size-4 -rotate-90" />
                      </Link>
                      <Link href="/activity" onClick={() => setMenuOpen(false)} className="focus-ring flex min-h-11 items-center justify-between rounded-nav px-3 text-[15px] font-semibold text-ink-2 transition hover:bg-canvas hover:text-ink">
                        <span>Aktivitas</span>
                        <ChevronDown className="size-4 -rotate-90" />
                      </Link>
                      <button type="button" onClick={() => { setMenuOpen(false); void logout(); }} className="focus-ring flex min-h-11 w-full cursor-pointer items-center justify-between rounded-nav px-3 text-left text-[15px] font-semibold text-danger-fg transition hover:bg-danger-bg">
                        <span>Keluar</span>
                        <LogOut className="size-4" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>
      )}
      <div className={`flex ${isHome ? "min-h-dvh sm:min-h-[calc(100dvh-76px)]" : "min-h-dvh"}`}>
        <aside className={`sticky hidden w-[280px] shrink-0 overflow-y-auto border-r border-line bg-surface px-5 py-7 lg:flex lg:flex-col lg:gap-8 ${isHome ? "top-[76px] h-[calc(100dvh-76px)]" : "top-0 h-dvh"}`}>
          <nav aria-label="Navigasi utama" className="flex flex-col gap-1.5">
            {navigation.map(({ href, label, icon: Icon }) => {
              const active = pathname === href || pathname.startsWith(`${href}/`);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={`focus-ring flex h-[50px] items-center gap-3.5 rounded-nav px-4 text-[15px] transition ${active ? "bg-tint font-bold text-link" : "font-semibold text-ink-2 hover:bg-canvas hover:text-ink"}`}
                >
                  <Icon className="size-[22px] shrink-0" strokeWidth={2} />
                  {label}
                  {href === "/chat" && unreadChats > 0 && <UnreadBadge count={unreadChats} className="ml-auto" />}
                </Link>
              );
            })}
          </nav>
          <div className="flex flex-col items-start rounded-help bg-gradient-help px-5 pb-5 pt-[22px]">
            <Image src="/images/logo-tasktify.svg" alt="" width={44} height={59} className="h-[59px] w-11" />
            <p className="mt-3 text-base font-extrabold text-ink">Butuh bantuan cepat?</p>
            <Link href="/request-task" className="focus-ring mt-4 inline-flex h-10 items-center rounded-pill bg-white px-5 text-[15px] font-bold text-link shadow-chip transition hover:text-link-hover">
              Mulai sekarang
            </Link>
          </div>
        </aside>
        <main
          id="main-content"
          className={`min-w-0 flex-1 ${
            fullBleed
              ? "bg-canvas pb-[calc(6rem+env(safe-area-inset-bottom))] lg:pb-0"
              : isHome
                ? "bg-home pb-[calc(6rem+env(safe-area-inset-bottom))] lg:pb-[72px]"
              : legacyPadding
                ? "bg-canvas px-4 pt-7 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:px-6 sm:py-7 lg:px-10 lg:py-10"
                : "bg-canvas px-4 pt-6 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:px-6 sm:pt-8 lg:px-10 lg:pb-[72px] lg:pt-11"
          }`}
        >
          <Fragment key={refreshKey}>
            {fullBleed || legacyPadding || isHome ? children : <div className="mx-auto flex w-full max-w-[1100px] flex-col gap-8">{children}</div>}
          </Fragment>
        </main>
      </div>

      <PullToRefresh disabled={conversationOpen} onRefresh={remountPage} />

      {/* Mobile bottom navbar: same menu, same position. */}
      {!conversationOpen && (
      <nav aria-label="Navigasi utama" className="fixed bottom-0 left-0 right-0 z-40 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden">
        <div className="mx-auto max-w-[1440px] px-2">
          <div className="flex justify-around py-2">
            {baseNavigation.map(({ href, icon: Icon, label }) => {
              const active = pathname === href || pathname.startsWith(`${href}/`);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={`focus-ring inline-flex min-w-14 flex-col items-center gap-1 rounded-nav px-2 py-1 ${active ? "font-bold text-link" : "font-semibold text-ink-2"}`}
                >
                  <span className={`relative grid h-8 w-12 place-items-center rounded-pill ${active ? "bg-tint" : ""}`}>
                    <Icon className="size-[22px]" strokeWidth={2} />
                    {href === "/chat" && unreadChats > 0 && <UnreadBadge count={unreadChats} className="absolute -right-1 -top-1" />}
                  </span>
                  <span className="text-[12px] leading-3">{label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      </nav>
      )}
    </div>
  );
}
