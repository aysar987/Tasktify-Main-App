import type { NextConfig } from "next";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.dirname(fileURLToPath(import.meta.url));

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
];

// `npm run build:mobile`: static files for the Capacitor app, no Next server.
const isMobile =
  process.env.npm_lifecycle_event === "build:mobile" || process.env.BUILD_TARGET === "mobile";

// Detail pages moved from /tasks/:id to /tasks/detail?id= so they can be exported
// statically; old links (bookmarks, emails, notifications) keep working on the web.
const detailRedirects = ["tasks", "market", "marketplace", "penyedia"].map((section) => ({
  source: `/${section}/:id((?!detail$)[^/]+)`,
  destination: `/${section}/detail?id=:id`,
  permanent: true,
}));

const nextConfig: NextConfig = isMobile
  ? {
      reactStrictMode: true,
      output: "export",
      images: { unoptimized: true },
      // No Nginx /api proxy inside the app: call the API domain directly.
      env: {
        NEXT_PUBLIC_API_URL: process.env.MOBILE_API_URL ?? "https://api.tasktify.id",
        // Read while rendering, so the exported HTML already matches the app (no hydration flash).
        NEXT_PUBLIC_MOBILE_BUILD: "1",
      },
      turbopack: { root: projectRoot },
    }
  : {
      reactStrictMode: true,
      poweredByHeader: false,
      async headers() {
        return [{ source: "/:path*", headers: securityHeaders }];
      },
      async redirects() {
        return detailRedirects;
      },
      output: "standalone",
      turbopack: {
        root: projectRoot,
      },
      async rewrites() {
        const proxy = process.env.API_PROXY_URL?.replace(/\/$/, "");
        return proxy
          ? [{ source: "/api/:path*", destination: `${proxy}/:path*` }]
          : [];
      },
    };

export default nextConfig;
