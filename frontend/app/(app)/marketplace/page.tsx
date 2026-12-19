"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

// Client-side so it also works in the static mobile build.
export default function MarketplacePage() {
  const router = useRouter();
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("q");
    router.replace(q ? `/market?q=${encodeURIComponent(q)}` : "/market");
  }, [router]);
  return null;
}
