"use client";

import type { ReadonlyURLSearchParams } from "next/navigation";
import { withSearchParams } from "@/components/search-params";
import { MarketplaceBrowser } from "@/components/marketplace-browser";

export default withSearchParams(MarketPage);

function MarketPage({ query }: { query: ReadonlyURLSearchParams }) {
  return <MarketplaceBrowser title="Market" initialQuery={query.get("q") ?? undefined} />;
}
