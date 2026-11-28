"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { getPusherClient, pusherChannels } from "@/lib/pusher-client";
import { useAdminSession } from "@/components/admin/AdminSessionContext";

const REFRESH_EVENTS = [
  "order:new",
  "order:updated",
  "kitchen:order",
  "waiter:ready",
  "table:updated",
  "service:requested",
  "service:updated",
  "bill:updated",
  "feedback:new",
  "menu:updated",
] as const;

type LiveEvent = (typeof REFRESH_EVENTS)[number];

function playChime(): void {
  try {
    const Ctx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.2, ctx.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.6);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.65);
    osc.onended = () => void ctx.close();
  } catch {
    // Browsers block audio before the first user interaction; visual updates still happen.
  }
}

/**
 * Keeps a staff screen current via Pusher Channels (with automatic polling fallback).
 * Private channels are authorized by /api/pusher/auth using the signed session cookie.
 */
export function useStaffLive(
  options: {
    chimeOn?: readonly LiveEvent[];
    pollMs?: number;
    restaurantId?: string;
    role?: string;
  } = {}
): void {
  const router = useRouter();
  const session = useAdminSession();
  const lastRefresh = useRef(0);
  const { chimeOn = [], pollMs = 15000 } = options;
  const restaurantId = options.restaurantId ?? session?.restaurantId;
  const role = options.role ?? session?.role;
  const chimeKey = chimeOn.join(",");

  useEffect(() => {
    const refresh = () => {
      const now = Date.now();
      if (now - lastRefresh.current < 800) return;
      lastRefresh.current = now;
      router.refresh();
    };

    const pusher = getPusherClient();
    const chimeEvents = chimeKey ? (chimeKey.split(",") as LiveEvent[]) : [];
    const subscribedChannels: string[] = [];

    if (pusher && restaurantId) {
      const channelNames = [pusherChannels.restaurant(restaurantId)];
      if (role === "kitchen" || role === "restaurant_admin" || role === "owner" || role === "manager") {
        channelNames.push(pusherChannels.kitchen(restaurantId));
      }
      if (role === "waiter" || role === "restaurant_admin" || role === "owner" || role === "manager") {
        channelNames.push(pusherChannels.waiter(restaurantId));
      }

      for (const chName of channelNames) {
        const channel = pusher.subscribe(chName);
        subscribedChannels.push(chName);
        for (const event of REFRESH_EVENTS) {
          channel.bind(event, () => {
            if (chimeEvents.includes(event)) playChime();
            refresh();
          });
        }
      }
    }

    const timer = setInterval(refresh, pollMs);
    return () => {
      if (pusher) {
        for (const chName of subscribedChannels) {
          const channel = pusher.channel(chName);
          if (channel) channel.unbind_all();
          pusher.unsubscribe(chName);
        }
      }
      clearInterval(timer);
    };
  }, [router, restaurantId, role, chimeKey, pollMs]);
}
