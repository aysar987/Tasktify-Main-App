"use client";

import { Briefcase } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { getActiveMarketplaceTask, getOpenTasks, getProfile } from "@/lib/api";
import type { AccountVerification, Task } from "@/types";
import { TaskMarketCard } from "./task-market-card";
import { PageSection, SearchHero } from "./ui";
import { VerificationGate } from "./verification-gate";
import { detailHref } from "@/lib/links";

export function TaskMarketBrowser({ title, initialQuery = "" }: { title: string; initialQuery?: string }) {
  const [query, setQuery] = useState(initialQuery);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [activeTask, setActiveTask] = useState<Task>();
  const [verification, setVerification] = useState<AccountVerification>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError("");
      try {
        const profile = await getProfile();
        if (cancelled) return;
        setVerification(profile.verification);
        if (profile.verification.status === "verified") {
          const [openTasks, active] = await Promise.all([getOpenTasks(), getActiveMarketplaceTask()]);
          if (cancelled) return;
          setTasks(openTasks);
          setActiveTask(active);
        }
      } catch (cause) {
        if (!cancelled) setError(cause instanceof Error ? cause.message : "Marketplace gagal dimuat.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const filtered = useMemo(() => {
    // Case-insensitive partial match on the title, description (note) and area, like the lapak search.
    const q = query.trim().replace(/\s+/g, " ").toLowerCase();
    return tasks.filter((task) => {
      if (!q) return true;
      return [task.title, task.note, task.location].some((text) => text.toLowerCase().includes(q));
    });
  }, [tasks, query]);

  const hero = (
    <SearchHero title={title} label="Cari task" value={query} placeholder="Cari nama task, catatan, atau area..." onChange={setQuery} />
  );
  const body = (content: React.ReactNode) => (
    <PageSection className="pb-10 pt-7 lg:pb-[72px]" innerClassName="flex flex-col gap-6">
      {content}
    </PageSection>
  );

  if (loading)
    return (
      <>
        {hero}
        {body(<p className="py-16 text-center text-muted">Memuat marketplace...</p>)}
      </>
    );

  // Taking tasks needs "Verifikasi akun"; after approval the user comes back here.
  if (verification && verification.status !== "verified")
    return (
      <>
        {hero}
        {body(<VerificationGate verification={verification} returnTo="/penyedia" />)}
      </>
    );

  return (
    <>
      {hero}
      {body(
        <>
          {activeTask && (
            <div className="rounded-card border border-line bg-tint p-5 text-[15px] font-semibold text-ink">
              Anda masih mengerjakan task{" "}
              <Link href={detailHref("tasks", activeTask.id)} className="focus-ring rounded font-bold text-link underline underline-offset-2 hover:text-link-hover">
                {activeTask.title}
              </Link>
              . Selesaikan atau batalkan task itu dulu untuk bisa mengambil task lain dari sini.
            </div>
          )}

          <p className="text-meta text-muted" aria-live="polite">
            <strong className="font-bold text-ink">{filtered.length}</strong> task tersedia
          </p>

          {error && (
            <p role="alert" className="rounded-input border border-danger-line bg-danger-bg p-4 text-meta font-semibold text-danger-fg">
              {error}
            </p>
          )}

          {filtered.length > 0 && (
            <div className="flex flex-col gap-4">
              {filtered.map((task) => (
                <TaskMarketCard key={task.id} task={task} />
              ))}
            </div>
          )}

          {!error && filtered.length === 0 && (
            <div className="card px-6 py-16 text-center">
              <span className="icon-box mx-auto">
                <Briefcase className="size-7" strokeWidth={2} />
              </span>
              <h2 className="mt-5 text-[22px] font-extrabold text-ink">Belum ada task yang cocok</h2>
              <p className="mt-2 text-ink-2">Ubah kata pencarian atau cek lagi nanti.</p>
            </div>
          )}
        </>,
      )}
    </>
  );
}
