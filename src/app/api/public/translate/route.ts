import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/api-utils";
import { lookupCulinaryTerm, type SupportedLanguage } from "@/lib/i18n";
import { enforceRateLimit } from "@/lib/rate-limit";

const translateSchema = z.object({
  targetLang: z.enum(["en", "hi", "or", "kn", "te", "mr"]),
  texts: z.array(z.string().max(500)).min(1).max(60),
});

const TRANSLATION_CACHE_MAX = 2500;
const serverCache = new Map<string, string>();

function setCache(key: string, value: string) {
  if (serverCache.size >= TRANSLATION_CACHE_MAX) {
    const oldestKey = serverCache.keys().next().value;
    if (oldestKey) serverCache.delete(oldestKey);
  }
  serverCache.set(key, value);
}

async function translateSingleText(
  text: string,
  targetLang: SupportedLanguage
): Promise<string> {
  const trimmed = text.trim();
  if (!trimmed || targetLang === "en" || /^[\d\s.,₹$€£+\-/%]+$/.test(trimmed)) {
    return text;
  }

  const dictHit = lookupCulinaryTerm(trimmed, targetLang);
  if (dictHit) return dictHit;

  const cacheKey = `${targetLang}::${trimmed}`;
  const cached = serverCache.get(cacheKey);
  if (cached) return cached;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);

    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(
      targetLang
    )}&dt=t&q=${encodeURIComponent(trimmed)}`;

    const res = await fetch(url, {
      method: "GET",
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    clearTimeout(timer);

    if (!res.ok) return text;
    const data = (await res.json()) as unknown;
    if (Array.isArray(data) && Array.isArray(data[0])) {
      const translated = (data[0] as unknown[])
        .map((chunk) => (Array.isArray(chunk) && typeof chunk[0] === "string" ? chunk[0] : ""))
        .join("")
        .trim();
      if (translated) {
        setCache(cacheKey, translated);
        return translated;
      }
    }
  } catch {
    // Graceful fallback when offline or translation upstream times out
  }

  return text;
}

export async function POST(req: NextRequest) {
  try {
    await enforceRateLimit(req, "publicRead");
    const body = await req.json();
    const parsed = translateSchema.parse(body);

    const uniqueTexts = Array.from(
      new Set(parsed.texts.map((t) => t.trim()).filter(Boolean))
    );

    if (parsed.targetLang === "en" || uniqueTexts.length === 0) {
      const identity: Record<string, string> = {};
      for (const t of uniqueTexts) identity[t] = t;
      return NextResponse.json({
        targetLang: parsed.targetLang,
        translations: identity,
      });
    }

    const translations: Record<string, string> = {};
    const CHUNK_SIZE = 10;
    for (let i = 0; i < uniqueTexts.length; i += CHUNK_SIZE) {
      const slice = uniqueTexts.slice(i, i + CHUNK_SIZE);
      const settled = await Promise.all(
        slice.map(async (src) => [src, await translateSingleText(src, parsed.targetLang)] as const)
      );
      for (const [src, translated] of settled) {
        translations[src] = translated;
      }
    }

    return NextResponse.json({
      targetLang: parsed.targetLang,
      translations,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
