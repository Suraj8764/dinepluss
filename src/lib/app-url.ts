import os from "os";

const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "0.0.0.0", "::1", "[::1]"]);

export function isLoopbackHost(hostname: string): boolean {
  const clean = hostname.trim().toLowerCase().replace(/^\[|\]$/g, "");
  return LOOPBACK_HOSTS.has(clean) || clean.endsWith(".localhost");
}

export function isPrivateLanHost(hostname: string): boolean {
  const clean = hostname.trim().toLowerCase().replace(/^\[|\]$/g, "");
  if (isLoopbackHost(clean) || clean.endsWith(".local")) return true;
  const parts = clean.split(".");
  if (parts.length !== 4 || parts.some((p) => !/^\d+$/.test(p))) return false;
  const [a, b] = parts.map(Number);
  if (a === 10) return true;
  if (a === 192 && b === 168) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 169 && b === 254) return true;
  return false;
}

export function validateAbsoluteHttpUrl(raw: string, label = "Application URL"): URL {
  const trimmed = raw.trim();
  if (!trimmed || /\s/.test(trimmed)) {
    throw new Error(`${label} must be a valid URL without whitespace`);
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error(`${label} is not a valid absolute URL: "${raw}"`);
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error(`${label} must use http:// or https:// protocol`);
  }
  return parsed;
}

export function getLanIpv4Addresses(): string[] {
  const nets = os.networkInterfaces();
  const preferred: string[] = [];
  const other: string[] = [];

  for (const [ifaceName, addrs] of Object.entries(nets)) {
    if (!addrs) continue;
    for (const addr of addrs) {
      if (addr.family !== "IPv4" || addr.internal) continue;
      if (addr.address.startsWith("169.254.")) continue;
      if (/^(en|eth|wlan|wl)/i.test(ifaceName) || isPrivateLanHost(addr.address)) {
        preferred.push(addr.address);
      } else {
        other.push(addr.address);
      }
    }
  }

  return Array.from(new Set([...preferred, ...other]));
}

export function getLanIpv4Address(): string | null {
  return getLanIpv4Addresses()[0] ?? null;
}

export interface ResolveBaseUrlOptions {
  headers?: { get(name: string): string | null } | null;
  requestUrl?: string;
  env?: NodeJS.ProcessEnv;
  lanIpOverride?: string | null;
}

function originFromHeaders(
  headers: { get(name: string): string | null } | null | undefined,
  requestUrl?: string
): URL | null {
  const forwardedHost = headers?.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = forwardedHost || headers?.get("host")?.split(",")[0]?.trim();
  const forwardedProto = headers?.get("x-forwarded-proto")?.split(",")[0]?.trim();

  if (host) {
    const proto =
      forwardedProto === "https" || forwardedProto === "http"
        ? forwardedProto
        : requestUrl?.startsWith("https://")
        ? "https"
        : "http";
    try {
      return validateAbsoluteHttpUrl(`${proto}://${host}`, "Request host");
    } catch {
      return null;
    }
  }

  if (requestUrl) {
    try {
      return validateAbsoluteHttpUrl(requestUrl, "Request URL");
    } catch {
      return null;
    }
  }

  return null;
}

function normalizeConfiguredOrigin(raw: string | undefined, label: string): URL | null {
  if (!raw || raw.trim() === "") return null;
  return validateAbsoluteHttpUrl(raw, label);
}

/**
 * Resolves the canonical public or network-accessible origin for QR codes and customer links.
 * - Production: enforces HTTPS public domain; never emits localhost or private LAN IPs.
 * - Development: uses explicit tunnel/domain if configured, otherwise request LAN host or auto-detected LAN IPv4 so phones on the same Wi-Fi can scan directly.
 */
export function resolveAppBaseUrl(options: ResolveBaseUrlOptions = {}): string {
  const env = options.env ?? process.env;
  const isProd = env.NODE_ENV === "production";
  const allowLocalInProd = env.DINEPLUS_ALLOW_LAN_QR === "true" && env.VERCEL_ENV !== "production";

  const configured =
    normalizeConfiguredOrigin(env.APP_URL, "APP_URL") ??
    normalizeConfiguredOrigin(env.NEXT_PUBLIC_APP_URL, "NEXT_PUBLIC_APP_URL");

  const reqOrigin = originFromHeaders(options.headers, options.requestUrl);

  if (isProd && !allowLocalInProd) {
    if (configured && !isPrivateLanHost(configured.hostname)) {
      if (configured.protocol !== "https:") {
        throw new Error("Production APP_URL / NEXT_PUBLIC_APP_URL must use https://");
      }
      return configured.origin;
    }

    const vercelHost = env.VERCEL_PROJECT_PRODUCTION_URL || env.VERCEL_URL;
    if (vercelHost) {
      const vercelUrl = validateAbsoluteHttpUrl(
        vercelHost.startsWith("http") ? vercelHost : `https://${vercelHost}`,
        "Vercel URL"
      );
      if (!isPrivateLanHost(vercelUrl.hostname)) {
        return `https://${vercelUrl.host}`;
      }
    }

    if (reqOrigin && !isPrivateLanHost(reqOrigin.hostname)) {
      return `https://${reqOrigin.host}`;
    }

    throw new Error(
      "Production QR URL cannot use localhost or a private IP. Set NEXT_PUBLIC_APP_URL to your public https:// domain."
    );
  }

  // Non-production (or explicit local-LAN production verification mode)
  if (configured && !isLoopbackHost(configured.hostname)) {
    return configured.origin;
  }

  if (reqOrigin && !isLoopbackHost(reqOrigin.hostname)) {
    return reqOrigin.origin;
  }

  const port =
    reqOrigin?.port ||
    configured?.port ||
    env.PORT ||
    ((configured?.protocol ?? reqOrigin?.protocol) === "https:" ? "" : "3000");

  const lanIp =
    options.lanIpOverride !== undefined ? options.lanIpOverride : getLanIpv4Address();

  if (lanIp) {
    return port ? `http://${lanIp}:${port}` : `http://${lanIp}`;
  }

  return configured?.origin ?? reqOrigin?.origin ?? "http://localhost:3000";
}
