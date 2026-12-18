"use client";

import type { ReadonlyURLSearchParams } from "next/navigation";
import { withSearchParams } from "@/components/search-params";
import { MarketplaceBrowser } from "@/components/marketplace-browser";
import { PageHeader } from "@/components/ui";

export default withSearchParams(MarketPage);

function MarketPage({ query }: { query: ReadonlyURLSearchParams }) {
  const q = query.get("q") ?? undefined;
  return (
    <>
      <PageHeader
        title="Market"
      />
      <MarketplaceBrowser initialQuery={q} />
    </>
  );
}