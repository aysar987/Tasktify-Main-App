type DetailSection = "tasks" | "market" | "marketplace" | "penyedia";

/** Detail pages use ?id= (not /tasks/:id) so the mobile app can be a static export. */
export function detailHref(section: DetailSection, id: string) {
  return `/${section}/detail?id=${encodeURIComponent(id)}`;
}

/** Rewrites old-style links such as "/tasks/TSK-1" (stored in notifications) to detailHref. */
export function appHref(href: string) {
  const match = /^\/(tasks|market|marketplace|penyedia)\/([^/?#]+)$/.exec(href);
  if (!match || match[2] === "detail") return href;
  return detailHref(match[1] as DetailSection, decodeURIComponent(match[2]));
}

/**
 * Custom URL scheme of the app (Android intent filter / iOS URL type). Must also be
 * listed in Supabase > Authentication > URL Configuration > Redirect URLs as
 * "id.tasktify.app://auth/callback**".
 */
export const APP_URL_SCHEME = "id.tasktify.app";

/** Turns a deep link (id.tasktify.app://auth/callback?x#y) into an in-app path (/auth/callback?x#y). */
export function deepLinkPath(url: string) {
  const prefix = `${APP_URL_SCHEME}://`;
  if (!url.startsWith(prefix)) return undefined;
  const rest = url.slice(prefix.length);
  return rest.startsWith("/") ? rest : `/${rest}`;
}
