import { Capacitor } from "@capacitor/core";
import { APP_URL_SCHEME } from "@/lib/links";
import { getSiteUrl } from "@/lib/site-url";

/** True inside the Android/iOS app (Capacitor), false in a browser. */
export function isNativeApp() {
  return Capacitor.isNativePlatform();
}

/** Where Supabase sends the user back after Google sign-in or a password-reset email. */
export function authCallbackUrl(next: string) {
  const base = isNativeApp() ? `${APP_URL_SCHEME}://auth/callback` : `${getSiteUrl()}/auth/callback`;
  return `${base}?next=${encodeURIComponent(next)}`;
}
