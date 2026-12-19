"use client";

import { useEffect } from "react";
import { isNativeApp } from "@/lib/native";

export function ServiceWorkerRegistration() {
  useEffect(() => {
    // The app ships its files inside the APK and gets pushes through FCM: no service worker.
    if (isNativeApp() || !("serviceWorker" in navigator)) return;

    const register = () => {
      navigator.serviceWorker.register("/sw.js").catch((error: unknown) => {
        console.error("Service worker registration failed:", error);
      });
    };

    if (document.readyState === "complete") {
      register();
      return;
    }

    window.addEventListener("load", register, { once: true });
    return () => window.removeEventListener("load", register);
  }, []);

  return null;
}
