"use client";

import type { ReadonlyURLSearchParams } from "next/navigation";
import { withSearchParams } from "@/components/search-params";
import Image from "next/image";
import Link from "next/link";
import { outlineButton, primaryButton } from "@/components/ui";

export default withSearchParams(TaskSubmittedPage);

function TaskSubmittedPage({ query }: { query: ReadonlyURLSearchParams }) {
  const task = query.get("task") ?? undefined;
  // The new task waits for a provider, so open the "Menunggu" tab and highlight it.
  const activityHref = task ? `/activity?tab=menunggu&new=${encodeURIComponent(task)}` : "/activity?tab=menunggu";
  return (
    <section className="flex min-h-[calc(100dvh-10rem)] flex-col items-center justify-center gap-7 py-6 text-center">
      <Image
        src="/images/task-submitted-plane.png"
        alt=""
        aria-hidden="true"
        width={871}
        height={1281}
        priority
        className="h-auto w-[150px] sm:w-[190px]"
      />
      <div className="flex flex-col gap-2">
        <h1 className="text-[28px] font-extrabold leading-tight tracking-[-0.02em] text-ink sm:text-[36px]">Taskmu Berhasil Terkirim!</h1>
        <p className="text-body text-ink-2">kami sedang mencari ahlinya</p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Link href={activityHref} className={`${primaryButton} min-h-[52px] px-8 text-base`}>
          Pantau aktivitas
        </Link>
        <Link href="/market" className={`${outlineButton} min-h-[52px] px-8 text-base`}>
          Marketplace
        </Link>
      </div>
    </section>
  );
}
