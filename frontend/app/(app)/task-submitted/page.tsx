"use client";

import type { ReadonlyURLSearchParams } from "next/navigation";
import { withSearchParams } from "@/components/search-params";
import Image from "next/image";
import Link from "next/link";

const planeIllustrationClass =
  "pointer-events-none absolute left-1/2 top-0 z-0 h-[150vw] w-auto max-w-none -translate-x-1/2 object-contain md:h-[85%]";

const buttonClass =
  "inline-flex min-h-12 items-center justify-center rounded-xl px-6 py-3 font-[var(--font-poppins)] font-semibold shadow-[0_4px_6px_rgba(0,0,0,0.25)] transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#3F93F5]/40 active:translate-y-0.5";

export default withSearchParams(TaskSubmittedPage);

function TaskSubmittedPage({ query }: { query: ReadonlyURLSearchParams }) {
  const task = query.get("task") ?? undefined;
  // The new task waits for a provider, so open the "Menunggu" tab and highlight it.
  const activityHref = task ? `/activity?tab=menunggu&new=${encodeURIComponent(task)}` : "/activity?tab=menunggu";
  return (
    <section className="-mx-4 -mt-7 -mb-[calc(6rem+env(safe-area-inset-bottom))] flex min-h-dvh items-center justify-center overflow-hidden bg-white px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:-mx-6 sm:-mb-7 sm:px-6 lg:-mx-10 lg:-mt-10 lg:-mb-10 lg:px-10 lg:pb-0">
      <Image
        src="/images/task-submitted-plane.png"
        alt=""
        aria-hidden="true"
        width={871}
        height={1281}
        priority
        className={planeIllustrationClass}
      />
      <div className="relative z-10 mx-auto flex w-full max-w-5xl flex-col items-center text-center">
        <h1 className="whitespace-nowrap font-[var(--font-poppins)] text-xl font-bold leading-none text-[#3F93F5] sm:text-4xl md:text-[64px]">
          Taskmu Berhasil Terkirim!
        </h1>
        <p className="mt-1 font-[var(--font-poppins)] text-base font-medium leading-tight text-[#3F93F5] sm:text-xl md:text-3xl">
          kami sedang mencari ahlinya
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-4 sm:gap-6">
          <Link
            href={activityHref}
            className={`${buttonClass} bg-[#3F93F5] text-white hover:bg-[#2879D8]`}
          >
            Pantau aktifitas
          </Link>
          <Link
            href="/market"
            className={`${buttonClass} border-[1.5px] border-[#8DC2F3] bg-[#D6E9FD] text-[#2879D8] hover:bg-[#C4DFFC]`}
          >
            Marketplace
          </Link>
        </div>
      </div>
    </section>
  );
}
