import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "id.tasktify.app",
  appName: "Tasktify",
  // Output of `npm run build:mobile` (Next.js static export).
  webDir: "out",
  android: {
    // The app talks to https://api.tasktify.id only; no plain-HTTP traffic.
    allowMixedContent: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1500,
      backgroundColor: "#FFFFFF",
      showSpinner: false,
    },
    PushNotifications: {
      presentationOptions: ["badge", "sound", "alert"],
    },
  },
};

export default config;
