"use client";

import type { ReadonlyURLSearchParams } from "next/navigation";
import { withSearchParams } from "@/components/search-params";
import { TaskMarketBrowser } from "@/components/task-market-browser";
import { PageHeader } from "@/components/ui";

export default withSearchParams(ProviderTaskMarketPage);

function ProviderTaskMarketPage({ query }: { query: ReadonlyURLSearchParams }) {
	const q = query.get("q") ?? undefined;
	return (
		<>
			<PageHeader title="Task yang tersedia" />
			<TaskMarketBrowser initialQuery={q} />
		</>
	);
}
