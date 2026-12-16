import type { Metadata } from "next";
import { TaskMarketBrowser } from "@/components/task-market-browser";

export const metadata: Metadata = {
	title: "Task tersedia",
};

export default async function ProviderTaskMarketPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
	const { q } = await searchParams;
	return <TaskMarketBrowser title="Task yang tersedia" initialQuery={q} />;
}
