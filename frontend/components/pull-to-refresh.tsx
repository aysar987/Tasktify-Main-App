"use client";

import { RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { isNativeApp } from "@/lib/native";

const TRIGGER = 70; // px the indicator must travel before a release refreshes
const MAX = 100;

/** True if the touch started inside something that is scrolled down, e.g. a chat list. */
function insideScrolled(target: EventTarget | null) {
  for (let node = target as HTMLElement | null; node && node !== document.body; node = node.parentElement) {
    if (node.scrollTop > 0) return true;
  }
  return false;
}

/** Pull down at the top of the page to reload its data. App only: browsers have their own. */
export function PullToRefresh({ onRefresh, disabled }: { onRefresh: () => void; disabled?: boolean }) {
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (disabled || !isNativeApp()) return;
    let startY: number | null = null;
    let distance = 0;

    const onStart = (event: TouchEvent) => {
      const atTop = window.scrollY <= 0 && event.touches.length === 1 && !insideScrolled(event.target);
      startY = atTop ? event.touches[0].clientY : null;
      distance = 0;
    };
    const onMove = (event: TouchEvent) => {
      if (startY === null) return;
      distance = Math.min(MAX, Math.max(0, (event.touches[0].clientY - startY) / 2));
      setPull(distance);
    };
    const onEnd = () => {
      if (startY !== null && distance >= TRIGGER) {
        setRefreshing(true);
        onRefresh();
        window.setTimeout(() => { setRefreshing(false); setPull(0); }, 700);
      } else {
        setPull(0);
      }
      startY = null;
    };

    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchmove", onMove, { passive: true });
    window.addEventListener("touchend", onEnd);
    window.addEventListener("touchcancel", onEnd);
    return () => {
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onEnd);
      window.removeEventListener("touchcancel", onEnd);
    };
  }, [disabled, onRefresh]);

  if (!pull && !refreshing) return null;
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-center pt-[env(safe-area-inset-top)]"
      style={{ transform: `translateY(${(refreshing ? TRIGGER : pull) - 40}px)` }}
    >
      <span className="grid size-10 place-items-center rounded-full bg-surface shadow-xl ring-1 ring-line">
        <RefreshCw
          className={`size-5 text-link ${refreshing ? "animate-spin" : ""}`}
          style={refreshing ? undefined : { transform: `rotate(${pull * 4}deg)`, opacity: pull / TRIGGER }}
        />
      </span>
    </div>
  );
}
