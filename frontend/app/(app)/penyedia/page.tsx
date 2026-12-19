"use client";

import type { ReadonlyURLSearchParams } from "next/navigation";
import { withSearchParams } from "@/components/search-params";
import { TaskMarketBrowser } from "@/components/task-market-browser";

export default withSearchParams(ProviderTaskMarketPage);

function ProviderTaskMarketPage({ query }: { query: ReadonlyURLSearchParams }) {
	return <TaskMarketBrowser title="Task yang tersedia" initialQuery={query.get("q") ?? undefined} />;
}
