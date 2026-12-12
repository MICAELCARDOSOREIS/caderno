import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

const MAX_URLS = 2;
const MAX_BYTES = 128 * 1024;
const MAX_TEXT = 1800;

function isPrivateIp(ip: string): boolean {
  const normalized = ip.toLowerCase();
  if (normalized === "::1" || normalized === "::" || normalized.startsWith("fe80:") || normalized.startsWith("fc") || normalized.startsWith("fd")) {
    return true;
  }
  const v4 = normalized.startsWith("::ffff:") ? normalized.slice(7) : normalized;
  if (isIP(v4) !== 4) return false;
  const parts = v4.split(".").map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
  const [a, b] = parts;
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 100 && b >= 64 && b <= 127)
  );
}

export async function isSafePublicUrl(rawUrl: string): Promise<URL | null> {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  const host = url.hostname.toLowerCase();
  if (!host || host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) {
    return null;
  }
  if (isIP(host)) {
    return isPrivateIp(host) ? null : url;
  }
  try {
    const records = await lookup(host, { all: true });
    if (!records.length || records.some((r) => isPrivateIp(r.address))) return null;
    return url;
  } catch {
    return null;
  }
}

function htmlToText(html: string): string {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const descMatch = html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i)
    ?? html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+name=["']description["']/i);

  const body = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, " ")
    .trim();

  const parts = [
    titleMatch?.[1] ? `Título: ${titleMatch[1].replace(/\s+/g, " ").trim()}` : "",
    descMatch?.[1] ? `Descrição: ${descMatch[1].trim()}` : "",
    body ? `Conteúdo: ${body}` : "",
  ].filter(Boolean);

  return parts.join(" | ").slice(0, MAX_TEXT);
}

export function extractUrls(text: string): string[] {
  const matches = text.match(/https:\/\/[^\s\]\)>"']+/gi) ?? [];
  const unique = Array.from(new Set(matches.map((u) => u.replace(/[.,;!?]+$/, ""))));
  return unique.slice(0, MAX_URLS);
}

export async function fetchLinksContext(messageText: string): Promise<string> {
  const urls = extractUrls(messageText);
  if (!urls.length) return "";

  const summaries = await Promise.all(
    urls.map(async (rawUrl) => {
      const safeUrl = await isSafePublicUrl(rawUrl);
      if (!safeUrl) return "";
      try {
        let target = safeUrl;
        let res = await fetch(target.toString(), {
          method: "GET",
          headers: { Accept: "text/html,text/plain,application/json", "User-Agent": "CadernoBot/1.0" },
          redirect: "manual",
          signal: AbortSignal.timeout(5000),
        });
        if (res.status >= 300 && res.status < 400) {
          const location = res.headers.get("location");
          if (!location) return "";
          const redirected = await isSafePublicUrl(new URL(location, target).toString());
          if (!redirected) return "";
          target = redirected;
          res = await fetch(target.toString(), {
            method: "GET",
            headers: { Accept: "text/html,text/plain,application/json", "User-Agent": "CadernoBot/1.0" },
            redirect: "error",
            signal: AbortSignal.timeout(5000),
          });
        }
        if (!res.ok) return "";
        const type = res.headers.get("content-type")?.toLowerCase() ?? "";
        if (!type.includes("text/") && !type.includes("json") && !type.includes("xml")) return "";

        const reader = res.body?.getReader();
        if (!reader) return "";
        const chunks: Uint8Array[] = [];
        let total = 0;
        while (total < MAX_BYTES) {
          const { done, value } = await reader.read();
          if (done || !value) break;
          chunks.push(value);
          total += value.byteLength;
        }
        await reader.cancel().catch(() => {});
        const raw = Buffer.concat(chunks).toString("utf8");
        const clean = type.includes("html") ? htmlToText(raw) : raw.replace(/\s+/g, " ").trim().slice(0, MAX_TEXT);
        return clean ? `[Página ${safeUrl.toString()}]: ${clean}` : "";
      } catch {
        return "";
      }
    })
  );

  return summaries.filter(Boolean).join("\n");
}
