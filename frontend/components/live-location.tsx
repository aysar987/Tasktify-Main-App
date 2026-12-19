"use client";

import { Geolocation } from "@capacitor/geolocation";
import { AdvancedMarker, APIProvider, Map, useMap } from "@vis.gl/react-google-maps";
import { Crosshair, LocateFixed, MapPin, Navigation, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ApiError, getTaskLocation, publishTaskLocation } from "@/lib/api";
import type { Task, TaskLocation, TaskPerspective } from "@/types";
import { outlineButton, primaryButton } from "./ui";

const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? "";
const mapId = process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID || "DEMO_MAP_ID";

/** How often the client asks for the provider's position. */
const POLL_MS = 5_000;
/** The provider sends at most one position this often... */
const MIN_SEND_GAP_MS = 10_000;
/** ...unless they moved less than this, */
const MIN_MOVE_M = 15;
/** ...in which case the same spot is sent again this often, so it stays fresh. */
const KEEPALIVE_MS = 60_000;
/** A position older than this is shown as the last known one. */
const STALE_MS = 2 * 60_000;
/** Within this distance of the task location the provider counts as arrived. */
const ARRIVED_M = 150;

type LatLng = { lat: number; lng: number };

/** Straight-line distance in metres. */
function distanceMeters(a: LatLng, b: LatLng) {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h));
}

function formatDistance(meters: number) {
  if (meters < 1000) return `${Math.max(10, Math.round(meters / 10) * 10)} m`;
  return `${(meters / 1000).toLocaleString("id-ID", { maximumFractionDigits: 1 })} km`;
}

function formatAgo(at: string, now: number) {
  const seconds = Math.max(0, Math.round((now - new Date(at).getTime()) / 1000));
  if (seconds < 45) return "baru saja";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} menit lalu`;
  return `pukul ${new Intl.DateTimeFormat("id-ID", { timeStyle: "short" }).format(new Date(at))}`;
}

/** Current time, refreshed every few seconds so "x menit lalu" stays true. */
function useNow(everyMs = 15_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), everyMs);
    return () => window.clearInterval(timer);
  }, [everyMs]);
  return now;
}

/** The provider's last shared position; polled while `poll` is on and the page is visible. */
function useTaskLocation(taskId: string, poll: boolean) {
  const [location, setLocation] = useState<TaskLocation>();
  useEffect(() => {
    let cancelled = false;
    const refresh = () => {
      if (document.visibilityState === "hidden") return;
      getTaskLocation(taskId)
        .then((found) => {
          if (!cancelled) setLocation(found);
        })
        .catch(() => undefined);
    };
    refresh();
    if (!poll) return () => void (cancelled = true);
    const timer = window.setInterval(refresh, POLL_MS);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [taskId, poll]);
  return [location, setLocation] as const;
}

const sharingKey = (taskId: string) => `tasktify:live-location:${taskId}`;

/** Denied by the browser (code 1) or by Android/iOS in the app. */
function permissionDenied(cause: unknown) {
  if (typeof cause !== "object" || cause === null) return false;
  const { code, message } = cause as { code?: unknown; message?: unknown };
  return code === 1 || (typeof message === "string" && /denied|permission/i.test(message));
}

/**
 * Sends the provider's position while sharing is on: when they move, and now
 * and then while they stand still. Sharing stays on across reloads of this task
 * and keeps the screen awake where the browser allows it. @capacitor/geolocation
 * asks for the Android/iOS permission in the app and uses the browser's
 * geolocation on the web.
 */
function useShareLocation(taskId: string, onSent: (location: TaskLocation) => void) {
  const [sharing, setSharing] = useState(() => localStorage.getItem(sharingKey(taskId)) === "1");
  const [position, setPosition] = useState<LatLng>();
  const [error, setError] = useState("");
  const onSentRef = useRef(onSent);
  useEffect(() => {
    onSentRef.current = onSent;
  });

  function start() {
    if (!navigator.geolocation) {
      setError("Browser ini tidak mendukung lokasi.");
      return;
    }
    localStorage.setItem(sharingKey(taskId), "1");
    setError("");
    setSharing(true);
  }
  function stop() {
    localStorage.removeItem(sharingKey(taskId));
    setSharing(false);
  }

  useEffect(() => {
    if (!sharing) return;
    let stopped = false;
    let latest: LatLng | undefined;
    let last: { at: number; point: LatLng } | undefined;
    let sending = false;

    async function send(point: LatLng) {
      const now = Date.now();
      if (sending || stopped) return;
      if (last) {
        const gap = now - last.at;
        if (gap < MIN_SEND_GAP_MS) return;
        if (distanceMeters(last.point, point) < MIN_MOVE_M && gap < KEEPALIVE_MS) return;
      }
      sending = true;
      try {
        const saved = await publishTaskLocation(taskId, point.lat, point.lng);
        last = { at: now, point };
        if (stopped) return;
        setError("");
        onSentRef.current(saved);
      } catch (cause) {
        if (stopped) return;
        // The task is no longer accepted or ongoing: there is nothing left to share.
        if (cause instanceof ApiError && cause.code === "CONFLICT") {
          localStorage.removeItem(sharingKey(taskId));
          setSharing(false);
        }
        setError(cause instanceof Error ? cause.message : "Lokasi gagal dikirim.");
      } finally {
        sending = false;
      }
    }

    function failed(cause: unknown) {
      if (stopped) return;
      if (permissionDenied(cause)) {
        localStorage.removeItem(sharingKey(taskId));
        setSharing(false);
        setError("Izin lokasi ditolak. Izinkan akses lokasi lalu coba lagi.");
      } else {
        setError("Lokasi belum terdeteksi. Pastikan GPS aktif.");
      }
    }

    let watchId: string | undefined;
    Geolocation.watchPosition({ enableHighAccuracy: true, maximumAge: 5_000, timeout: 30_000 }, (found, cause) => {
      if (stopped) return;
      if (!found) {
        failed(cause);
        return;
      }
      latest = { lat: found.coords.latitude, lng: found.coords.longitude };
      setPosition(latest);
      void send(latest);
    })
      .then((id) => {
        if (stopped) void Geolocation.clearWatch({ id });
        else watchId = id;
      })
      .catch(failed);
    // A phone standing still may report nothing new; keep the last spot fresh.
    const keepalive = window.setInterval(() => {
      if (latest) void send(latest);
    }, KEEPALIVE_MS / 2);

    let wakeLock: WakeLockSentinel | undefined;
    const keepAwake = () => {
      if (document.visibilityState !== "visible" || !("wakeLock" in navigator)) return;
      navigator.wakeLock
        .request("screen")
        .then((lock) => {
          if (stopped) void lock.release();
          else wakeLock = lock;
        })
        .catch(() => undefined);
    };
    keepAwake();
    document.addEventListener("visibilitychange", keepAwake);

    return () => {
      stopped = true;
      if (watchId) void Geolocation.clearWatch({ id: watchId });
      window.clearInterval(keepalive);
      document.removeEventListener("visibilitychange", keepAwake);
      void wakeLock?.release().catch(() => undefined);
    };
  }, [sharing, taskId]);

  return { sharing, position, error, start, stop };
}

/**
 * Where the assigned provider is, from accepting the task until the work is
 * done. The provider shares their position automatically while this page is
 * open; the client follows it on a map next to the task location.
 */
export function LiveLocation({ task, perspective }: { task: Task; perspective: TaskPerspective }) {
  if (perspective === "provider") return <ProviderLiveLocation task={task} />;
  return <ClientLiveLocation task={task} />;
}

type Phase = { label: string; tone: "idle" | "moving" | "arrived" };

/** Where the provider is in the job, as the client sees it. */
function journeyPhase(task: Task, provider?: LatLng): Phase {
  if (task.status === "ongoing") return { label: "Sedang mengerjakan", tone: "arrived" };
  if (!provider) return { label: "Belum berangkat", tone: "idle" };
  if (!task.point) return { label: "Dalam perjalanan", tone: "moving" };
  const left = distanceMeters(provider, task.point);
  if (left <= ARRIVED_M) return { label: "Sudah sampai di lokasi", tone: "arrived" };
  return { label: `Dalam perjalanan · ± ${formatDistance(left)} lagi`, tone: "moving" };
}

const phaseTone: Record<Phase["tone"], string> = {
  idle: "bg-soft text-ink-2",
  moving: "bg-tint text-link",
  arrived: "bg-success-bg text-success-fg",
};

function ClientLiveLocation({ task }: { task: Task }) {
  const [location] = useTaskLocation(task.id, true);
  const now = useNow();
  const provider = location ? { lat: location.latitude, lng: location.longitude } : undefined;
  const stale = location ? now - new Date(location.updatedAt).getTime() > STALE_MS : false;
  const phase = journeyPhase(task, provider);
  const status = !location
    ? "Penyedia belum membagikan lokasi."
    : `${stale ? "Lokasi terakhir" : "Diperbarui"} ${formatAgo(location.updatedAt, now)}`;
  return (
    <LocationCard title="Lokasi penyedia" status={status} statusWarn={stale}>
      <p className={`mt-4 flex items-center gap-2 rounded-input px-4 py-3 text-[15px] font-bold ${phaseTone[phase.tone]}`}>
        <span className={`size-2.5 shrink-0 rounded-full bg-current ${phase.tone === "moving" ? "animate-pulse motion-reduce:animate-none" : ""}`} aria-hidden />
        {phase.label}
      </p>
      <TrackingMap destination={task.point} provider={provider} providerLabel="Penyedia" />
      {/* Without the in-app map, Google Maps is the only way to see the spot. */}
      {provider && !apiKey && (
        <a
          target="_blank"
          rel="noreferrer"
          href={`https://www.google.com/maps/search/?api=1&query=${provider.lat},${provider.lng}`}
          className={`${outlineButton} mt-4 w-full`}
        >
          <LocateFixed className="size-5" /> Buka di Google Maps
        </a>
      )}
    </LocationCard>
  );
}

function ProviderLiveLocation({ task }: { task: Task }) {
  const [location, setLocation] = useTaskLocation(task.id, false);
  const { sharing, position, error, start, stop } = useShareLocation(task.id, setLocation);
  const now = useNow();
  const shown = position ?? (location ? { lat: location.latitude, lng: location.longitude } : undefined);
  const status = sharing
    ? location
      ? `Dibagikan otomatis · terkirim ${formatAgo(location.updatedAt, now)}`
      : "Mencari sinyal GPS..."
    : "Lokasi Anda tidak sedang dibagikan.";
  const directions = task.point
    ? `${task.point.lat},${task.point.lng}`
    : task.location && !task.addressHidden
      ? task.location
      : "";
  return (
    <LocationCard title="Lokasi live" status={status}>
      <TrackingMap destination={task.point} provider={shown} providerLabel="Anda" />
      <Distance destination={task.point} provider={shown} />
      {sharing ? (
        <>
          <p className="mt-4 text-meta text-muted">Biarkan halaman ini terbuka agar klien bisa mengikuti posisi Anda.</p>
          <button type="button" onClick={stop} className={`${outlineButton} mt-3 w-full`}>
            <Square className="size-4" /> Berhenti bagikan
          </button>
        </>
      ) : (
        <button type="button" onClick={start} className={`${primaryButton} mt-4 w-full`}>
          <LocateFixed className="size-5" /> Bagikan lokasi live
        </button>
      )}
      {directions && (
        <a
          target="_blank"
          rel="noreferrer"
          href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(directions)}`}
          className={`${outlineButton} mt-3 w-full`}
        >
          <Navigation className="size-5" /> Petunjuk arah
        </a>
      )}
      {error && (
        <p role="alert" className="mt-3 text-meta font-semibold text-danger-fg">
          {error}
        </p>
      )}
    </LocationCard>
  );
}

function LocationCard({
  title,
  status,
  statusWarn = false,
  children,
}: {
  title: string;
  status: string;
  statusWarn?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className="card p-6">
      <div className="flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-icon-sm bg-tint">
          <MapPin className="size-5 text-accent" strokeWidth={2} />
        </span>
        <div className="min-w-0">
          <h2 className="text-card-title text-ink">{title}</h2>
          <p role="status" className={`text-meta ${statusWarn ? "font-semibold text-warn-fg" : "text-muted"}`}>
            {status}
          </p>
        </div>
      </div>
      {children}
    </section>
  );
}

function Distance({ destination, provider }: { destination?: LatLng; provider?: LatLng }) {
  if (!destination || !provider) return null;
  return (
    <p className="mt-3 text-meta text-ink-2">
      ± <strong className="font-bold text-ink">{formatDistance(distanceMeters(provider, destination))}</strong> dari lokasi task
    </p>
  );
}

/** The task location and the provider on one map. Hidden without a Maps API key. */
function TrackingMap({ destination, provider, providerLabel }: { destination?: LatLng; provider?: LatLng; providerLabel: string }) {
  const [recenter, setRecenter] = useState(0);
  const center = provider ?? destination;
  if (!apiKey || !center) return null;
  return (
    <APIProvider apiKey={apiKey} language="id" region="ID">
      <div className="relative mt-5 h-[240px] overflow-hidden rounded-input border border-line sm:h-[280px]">
        <Map
          mapId={mapId}
          defaultCenter={center}
          defaultZoom={16}
          gestureHandling="cooperative"
          disableDefaultUI
          zoomControl
          clickableIcons={false}
          className="size-full"
        >
          {destination && (
            <AdvancedMarker position={destination} title="Lokasi task" zIndex={1}>
              <span className="grid size-9 place-items-center rounded-full border-2 border-surface bg-ink text-surface shadow-md">
                <MapPin className="size-5" strokeWidth={2.25} />
              </span>
            </AdvancedMarker>
          )}
          {provider && (
            <AdvancedMarker position={provider} title={providerLabel} zIndex={2}>
              <span className="relative grid size-6 place-items-center">
                <span className="absolute inset-0 animate-ping rounded-full bg-accent/40 motion-reduce:hidden" />
                <span className="size-[18px] rounded-full border-[3px] border-surface bg-accent shadow-md" />
              </span>
            </AdvancedMarker>
          )}
          <FitPoints destination={destination} provider={provider} recenter={recenter} />
        </Map>
        {destination && provider && (
          <button
            type="button"
            onClick={() => setRecenter((value) => value + 1)}
            aria-label="Tampilkan semua titik"
            className="absolute left-3 top-3 grid size-10 place-items-center rounded-full bg-surface text-ink shadow-md hover:bg-soft"
          >
            <Crosshair className="size-5" />
          </button>
        )}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-meta text-ink-2">
        {provider && (
          <span className="flex items-center gap-2">
            <span className="size-3 rounded-full bg-accent" aria-hidden /> {providerLabel}
          </span>
        )}
        {destination && (
          <span className="flex items-center gap-2">
            <span className="size-3 rounded-full bg-ink" aria-hidden /> Lokasi task
          </span>
        )}
      </div>
    </APIProvider>
  );
}

/**
 * Shows both points when the second one first appears or "recenter" is asked
 * for, and follows the provider when they move off the visible map.
 */
function FitPoints({ destination, provider, recenter }: { destination?: LatLng; provider?: LatLng; recenter: number }) {
  const map = useMap();
  const points = useRef<LatLng[]>([]);
  useEffect(() => {
    points.current = [provider, destination].filter((point): point is LatLng => Boolean(point));
  });
  const count = (destination ? 1 : 0) + (provider ? 1 : 0);

  useEffect(() => {
    if (!map) return;
    const [first, second] = points.current;
    if (!first) return;
    if (!second) {
      map.panTo(first);
      return;
    }
    const bounds = new google.maps.LatLngBounds();
    bounds.extend(first);
    bounds.extend(second);
    map.fitBounds(bounds, 48);
    // Two points a few metres apart would zoom in to street-furniture level.
    const listener = google.maps.event.addListenerOnce(map, "idle", () => {
      if ((map.getZoom() ?? 0) > 17) map.setZoom(17);
    });
    return () => listener.remove();
  }, [map, count, recenter]);

  useEffect(() => {
    if (!map || !provider) return;
    const visible = map.getBounds();
    if (visible && !visible.contains(provider)) map.panTo(provider);
  }, [map, provider?.lat, provider?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  return null;
}
