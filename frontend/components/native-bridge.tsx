"use client";

import { FirebaseCrashlytics } from "@capacitor-firebase/crashlytics";
import { App } from "@capacitor/app";
import { Browser } from "@capacitor/browser";
import { PushNotifications } from "@capacitor/push-notifications";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { appHref, deepLinkPath } from "@/lib/links";
import { isNativeApp } from "@/lib/native";
import { getSupabase } from "@/lib/supabase";

/**
 * Android/iOS app only: opens deep links (sign-in, password reset) and tapped notifications,
 * and reports JavaScript errors to Crashlytics (native crashes and Analytics sessions are automatic).
 */
export function NativeBridge() {
  const router = useRouter();

  useEffect(() => {
    if (!isNativeApp()) return;

    const urlOpen = App.addListener("appUrlOpen", async ({ url }) => {
      const path = deepLinkPath(url);
      if (!path) return;
      // Google sign-in ran in the system browser; bring the app back to the front.
      await Browser.close().catch(() => undefined);
      const [withoutHash, hash = ""] = path.split("#");
      const tokens = new URLSearchParams(hash);
      const accessToken = tokens.get("access_token");
      const refreshToken = tokens.get("refresh_token");
      // The Supabase client already started, so it will not read tokens from the URL itself.
      if (accessToken && refreshToken) {
        await getSupabase().auth.setSession({ access_token: accessToken, refresh_token: refreshToken }).catch(() => undefined);
        router.replace(withoutHash);
        return;
      }
      router.replace(path);
    });

    const pushTap = PushNotifications.addListener("pushNotificationActionPerformed", ({ notification }) => {
      const url = (notification.data as { url?: string } | undefined)?.url;
      router.push(url ? appHref(url) : "/notifications");
    });

    const reportError = (message: string) => void FirebaseCrashlytics.recordException({ message }).catch(() => undefined);
    const onError = (event: ErrorEvent) => reportError(event.message || "Unknown error");
    const onRejection = (event: PromiseRejectionEvent) =>
      reportError(event.reason instanceof Error ? event.reason.message : String(event.reason));
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);

    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
      void urlOpen.then((listener) => listener.remove());
      void pushTap.then((listener) => listener.remove());
    };
  }, [router]);

  return null;
}
