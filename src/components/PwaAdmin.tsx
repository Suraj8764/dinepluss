"use client";

import { useEffect, useState } from "react";

function base64UrlToUint8Array(value: string) {
  const padding = "=".repeat((4 - (value.length % 4)) % 4);
  const base64 = (value + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  return Uint8Array.from(raw, (char) => char.charCodeAt(0));
}

export default function PwaAdmin() {
  const [message, setMessage] = useState("");

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }
  }, []);

  async function enableNotifications() {
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
      setMessage("Push notifications are unsupported in this browser.");
      return;
    }
    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      setMessage("Notification permission was not granted.");
      return;
    }
    try {
      const publicKeyResponse = await fetch("/api/push/vapid-public-key", { cache: "no-store" });
      const { publicKey } = await publicKeyResponse.json() as { publicKey?: string };
      if (!publicKeyResponse.ok || !publicKey) {
        setMessage("Push notifications are not configured on this server.");
        return;
      }
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: base64UrlToUint8Array(publicKey).buffer,
      });
      const response = await fetch("/api/push/subscriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(subscription.toJSON()),
      });
      if (!response.ok) throw new Error("Could not save push subscription.");
      setMessage("Push notifications enabled.");
    } catch {
      setMessage("Could not enable push notifications.");
    }
  }

  return (
    <div className="flex items-center gap-2">
      <button type="button" onClick={() => void enableNotifications()} className="rounded-full border border-outline-variant px-3 py-1.5 text-xs font-semibold">
        Enable notifications
      </button>
      {message && <span className="text-xs text-on-surface-variant">{message}</span>}
    </div>
  );
}
