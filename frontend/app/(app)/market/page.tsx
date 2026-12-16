import type { Metadata } from "next";
import { MarketplaceBrowser } from "@/components/marketplace-browser";

export const metadata: Metadata = {
  title: "Market",
};

export default async function MarketPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  return <MarketplaceBrowser title="Market" initialQuery={q} />;
}
