import type { NextConfig } from "next";
import { getLanIpv4Addresses } from "./src/lib/app-url";

function buildAllowedDevOrigins(): string[] {
  const hosts = new Set<string>(["localhost", "127.0.0.1", ...getLanIpv4Addresses()]);
  const envUrl = process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL;
  if (envUrl) {
    try {
      hosts.add(new URL(envUrl).hostname);
    } catch {
      // ignore invalid URL during config load
    }
  }
  const extra = process.env.DEV_ALLOWED_ORIGINS?.split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (extra) {
    for (const h of extra) hosts.add(h);
  }
  return Array.from(hosts);
}

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
  },
  allowedDevOrigins: buildAllowedDevOrigins(),
};

export default nextConfig;
