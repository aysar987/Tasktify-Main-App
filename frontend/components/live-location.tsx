"use client";

import { LoaderCircle, LocateFixed, MapPin } from "lucide-react";
import { Geolocation } from "@capacitor/geolocation";
import { useEffect, useState } from "react";
import { getTaskLocation, publishTaskLocation } from "@/lib/api";
import type { TaskLocation } from "@/types";
import { primaryButton } from "./ui";

export function LiveLocation({ taskId, perspective, active }: { taskId: string; perspective?: "client" | "provider"; active: boolean }) {
  const [location, setLocation] = useState<TaskLocation>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const refresh = () => getTaskLocation(taskId).then(setLocation).catch(() => undefined);
    void refresh();
    const timer = window.setInterval(refresh, 5000);
    return () => window.clearInterval(timer);
  }, [taskId]);
  // @capacitor/geolocation asks for the Android/iOS permission in the app and uses navigator.geolocation in a browser.
  async function share() {
    setLoading(true); setError("");
    let position;
    try { position = await Geolocation.getCurrentPosition({ enableHighAccuracy: true }); }
    catch { setError("Izin lokasi ditolak atau lokasi tidak tersedia."); setLoading(false); return; }
    try { await publishTaskLocation(taskId, position.coords.latitude, position.coords.longitude); setLocation(await getTaskLocation(taskId)); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Lokasi gagal dibagikan."); } finally { setLoading(false); }
  }
  return <section className="card p-6"><div className="flex items-center gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-icon-sm bg-tint"><MapPin className="size-5 text-accent" strokeWidth={2} /></span><div><h2 className="text-card-title text-ink">Lokasi pekerjaan</h2><p className="text-meta text-muted">{location ? `Diperbarui ${new Intl.DateTimeFormat("id-ID", { timeStyle: "short" }).format(new Date(location.updatedAt))}` : "Belum ada lokasi live."}</p></div></div>{location && <a target="_blank" rel="noreferrer" href={`https://www.google.com/maps?q=${location.latitude},${location.longitude}`} className={`${primaryButton} mt-5 w-full`}><LocateFixed className="size-5" /> Buka lokasi live</a>}{perspective === "provider" && active && <button type="button" onClick={() => void share()} disabled={loading} className={`${primaryButton} mt-3 w-full`}>{loading ? <LoaderCircle className="size-5 animate-spin" /> : <LocateFixed className="size-5" />} Bagikan lokasi saya</button>}{error && <p role="alert" className="mt-3 text-meta font-semibold text-danger-fg">{error}</p>}</section>;
}
