"use client";

import type { ReadonlyURLSearchParams } from "next/navigation";
import { withSearchParams } from "@/components/search-params";
import { ChatPanel } from "@/components/chat-panel";

export default withSearchParams(ChatPage);

function ChatPage({ query }: { query: ReadonlyURLSearchParams }) {
  return <ChatPanel initialProviderId={query.get("with") ?? undefined} initialMarketplaceListingId={query.get("listing") ?? undefined} initialConversationId={query.get("open") ?? undefined} initialTaskId={query.get("task") ?? undefined} />;
}
