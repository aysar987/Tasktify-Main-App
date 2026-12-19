import { Capacitor } from "@capacitor/core";
import { PushNotifications } from "@capacitor/push-notifications";
import { deleteDeviceToken, deletePushSubscription, getPushConfig, saveDeviceToken, savePushSubscription } from "@/lib/api";
import { isNativeApp } from "@/lib/native";

// The Android/iOS app gets pushes through FCM (@capacitor/push-notifications);
// browsers keep using Web Push. Callers use the same functions for both.

const DEVICE_TOKEN_KEY = "tasktify_device_token";
let nativeListenerAdded = false;

function addNativeTokenListener() {
  if (nativeListenerAdded) return;
  nativeListenerAdded = true;
  void PushNotifications.addListener("registration", ({ value }) => {
    localStorage.setItem(DEVICE_TOKEN_KEY, value);
    void saveDeviceToken(value, Capacitor.getPlatform() === "ios" ? "ios" : "android").catch(() => undefined);
  });
}

/** Notification permission, the same way in the app and in a browser. */
export async function pushPermission(): Promise<NotificationPermission> {
  if (isNativeApp()) {
    const { receive } = await PushNotifications.checkPermissions();
    return receive === "granted" ? "granted" : receive === "denied" ? "denied" : "default";
  }
  return Notification.permission;
}

export function pushSupported() {
  if (isNativeApp()) return true;
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

// iOS only exposes Web Push to a PWA that was added to the Home Screen.
export function needsHomeScreenInstall() {
  if (typeof window === "undefined" || pushSupported()) return false;
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
  const standalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return isIOS && !standalone;
}

function toApplicationServerKey(base64Url: string) {
  const padded = base64Url.padEnd(base64Url.length + ((4 - (base64Url.length % 4)) % 4), "=");
  const binary = atob(padded.replace(/-/g, "+").replace(/_/g, "/"));
  const key = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i += 1) key[i] = binary.charCodeAt(i);
  return key;
}

export async function pushAvailableOnServer() {
  try {
    const config = await getPushConfig();
    return isNativeApp() ? Boolean(config.appEnabled) : config.enabled;
  } catch {
    return false;
  }
}

/** Subscribes this device (when permission is already granted) and registers it with the API. */
export async function syncPushSubscription() {
  if (isNativeApp()) {
    if ((await pushPermission()) !== "granted" || !(await pushAvailableOnServer())) return false;
    addNativeTokenListener();
    // The token arrives in the "registration" listener.
    await PushNotifications.register();
    return true;
  }
  if (!pushSupported() || Notification.permission !== "granted") return false;
  const config = await getPushConfig();
  if (!config.enabled) return false;
  const registration = await navigator.serviceWorker.ready;
  const subscription =
    (await registration.pushManager.getSubscription()) ??
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: toApplicationServerKey(config.publicKey),
    }));
  await savePushSubscription(subscription.toJSON());
  return true;
}

export async function enablePush(): Promise<NotificationPermission> {
  if (isNativeApp()) {
    const { receive } = await PushNotifications.requestPermissions();
    if (receive === "granted") await syncPushSubscription();
    return receive === "granted" ? "granted" : receive === "denied" ? "denied" : "default";
  }
  const permission = await Notification.requestPermission();
  if (permission === "granted") await syncPushSubscription();
  return permission;
}

/** Removes this device's subscription, e.g. on logout so the next user is not notified for the previous account. */
export async function disablePush() {
  if (isNativeApp()) {
    const token = localStorage.getItem(DEVICE_TOKEN_KEY);
    if (token) await deleteDeviceToken(token).catch(() => undefined);
    localStorage.removeItem(DEVICE_TOKEN_KEY);
    return;
  }
  if (!pushSupported()) return;
  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    if (!subscription) return;
    await deletePushSubscription(subscription.endpoint);
    await subscription.unsubscribe();
  } catch {
    // Logging out must never fail because of push cleanup.
  }
}
