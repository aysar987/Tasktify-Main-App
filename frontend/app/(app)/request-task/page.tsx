"use client";

import type { ReadonlyURLSearchParams } from "next/navigation";
import { withSearchParams } from "@/components/search-params";
import { BackButton } from "@/components/back-button";
import { RequestTaskForm } from "@/components/request-task-form";
import { ServiceOrderForm } from "@/components/service-order-form";
import { detailHref } from "@/lib/links";

export default withSearchParams(RequestTaskPage);

function RequestTaskPage({ query }: { query: ReadonlyURLSearchParams }) {
  const provider = query.get("provider") ?? undefined;
  const listing = query.get("listing") ?? undefined;
  const service = query.get("service") ?? undefined;
  const serviceIndex = Number(service);
  // Opened from a service's "+" button on a lapak page: order that service.
  const isServiceOrder = Boolean(listing) && Number.isInteger(serviceIndex) && serviceIndex >= 0;
  const fallbackHref = listing ? detailHref("market", listing) : provider ? detailHref("penyedia", provider) : "/dashboard";

  return (
    <div className="min-h-dvh bg-gradient-form-page px-4 pb-12 pt-6 sm:px-6 sm:pt-8 lg:px-10 lg:pb-[72px] lg:pt-11">
      <div className="mx-auto flex w-full max-w-[760px] flex-col gap-7">
        <BackButton
          fallbackHref={fallbackHref}
          className="focus-ring grid size-[46px] cursor-pointer place-items-center rounded-full bg-white text-ink shadow-round transition hover:bg-canvas"
        />
        <h1 className="text-[32px] font-extrabold leading-[1.1] tracking-[-0.02em] text-ink md:text-h1">
          {isServiceOrder ? "Pesan Jasa" : "Buat Taskmu Sekarang!"}
        </h1>
        {isServiceOrder && listing ? <ServiceOrderForm listingId={listing} serviceIndex={serviceIndex} /> : <RequestTaskForm providerId={provider} />}
      </div>
    </div>
  );
}
