"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

export default function HomePage() {
  const router = useRouter();
  useEffect(() => {
    const { pathname, search, hash } = window.location;
    // In the mobile app a full page load of any route (a reload or a link opened
    // from outside) is served this page, so route to where the URL points.
    router.replace(pathname === "/" ? "/dashboard" : pathname + search + hash);
  }, [router]);
  return null;
}
