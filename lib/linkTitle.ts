import { resolve4 } from "node:dns/promises";
import { isIP } from "node:net";
import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";
/** Restrict lookup to normal public website names and their standard ports. */
export function titleLookupUrl(value: string): URL | null {
  try {
    const url = new URL(value);
    if (
      !["http:", "https:"].includes(url.protocol) ||
      url.username ||
      url.password ||
      url.port ||
      isIP(url.hostname) ||
      !url.hostname.includes(".") ||
      /(^|\.)(localhost|local|internal|lan|home|localdomain|test|invalid)$/.test(url.hostname) ||
      value.length > 4000
    )
      return null;
    url.hash = "";
    return url;
  } catch {
    return null;
  }
}
export function publicTitleAddress(ip: string): boolean {
  if (isIP(ip) !== 4) return false;
  const [a, b, c] = ip.split(".").map(Number);
  return !(
    a === 0 ||
    a === 10 ||
    a === 127 ||
    ip === "168.63.129.16" ||
    a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && (b === 168 || b === 0 || (b === 88 && c === 99))) ||
    (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) ||
    (a === 203 && b === 0 && c === 113)
  );
}
function cleanTitle(value: string): string | null {
  const entities: Record<string, string> = {
    amp: "&",
    quot: '"',
    apos: "'",
    lt: "<",
    gt: ">",
    nbsp: " ",
    ndash: "–",
    mdash: "—",
    hellip: "…",
  };
  const title = value
    .replace(/&#(x[\da-f]+|\d+);?/gi, (_, n: string) => {
      const point = n[0].toLowerCase() === "x" ? parseInt(n.slice(1), 16) : Number(n);
      return point > 0 && point <= 0x10ffff && !(point >= 0xd800 && point <= 0xdfff)
        ? String.fromCodePoint(point)
        : " ";
    })
    .replace(/&([a-z]+);/gi, (all, name: string) => entities[name.toLowerCase()] ?? all)
    .replace(/<[^>]*>/g, " ")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 200);
  return title &&
    !/^(instagram|facebook|youtube|log in.*|login.*|access denied.*|page not found.*|just a moment.*|attention required.*)$/i.test(
      title,
    )
    ? title
    : null;
}
export function extractPageTitle(html: string): string | null {
  const source = html
    .slice(0, 262144)
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, "");
  let social: string | null = null;
  for (const tag of source.match(/<meta\b[^>]{0,4096}>/gi) || []) {
    const attrs: Record<string, string> = {};
    for (const match of Array.from(
      tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g),
    ))
      attrs[match[1].toLowerCase()] = match[2] ?? match[3] ?? match[4];
    const name = (attrs.property || attrs.name || "").toLowerCase();
    if (name === "og:title") {
      const value = cleanTitle(attrs.content || "");
      if (value) return value;
    }
    if (name === "twitter:title") social = cleanTitle(attrs.content || "");
  }
  return social || cleanTitle(source.match(/<title\b[^>]*>([\s\S]*?)<\/title\s*>/i)?.[1] || "");
}
async function fetchPage(
  url: URL,
  address: string,
  signal: AbortSignal,
): Promise<{ html?: string; redirect?: string }> {
  return new Promise((resolve, reject) => {
    const request = (url.protocol === "https:" ? httpsRequest : httpRequest)(
      url,
      {
        method: "GET",
        agent: false,
        family: 4,
        signal,
        lookup: (_name, _options, callback) => callback(null, address, 4),
        headers: {
          Accept: "text/html,application/xhtml+xml",
          "Accept-Encoding": "identity",
          "User-Agent": "Routino-Link-Title/1.0",
        },
      },
      (response) => {
        if (response.statusCode && [301, 302, 303, 307, 308].includes(response.statusCode)) {
          const redirect = response.headers.location;
          response.destroy();
          resolve({ redirect });
          return;
        }
        if (
          response.statusCode !== 200 ||
          !/^text\/html\b|^application\/xhtml\+xml\b/i.test(
            response.headers["content-type"] || "",
          ) ||
          (response.headers["content-encoding"] &&
            response.headers["content-encoding"] !== "identity")
        ) {
          response.destroy();
          resolve({});
          return;
        }
        let html = "",
          size = 0;
        response.setEncoding("utf8");
        response.on("data", (chunk: string) => {
          size += Buffer.byteLength(chunk);
          html += chunk.slice(0, Math.max(0, 262144 - html.length));
          if (size >= 262144 || /<\/head\s*>/i.test(html)) {
            resolve({ html });
            response.destroy();
          }
        });
        response.on("end", () => resolve({ html }));
        response.on("error", reject);
      },
    );
    request.on("error", reject);
    request.end();
  });
}
export async function lookupPageTitle(value: string): Promise<string | null> {
  const controller = new AbortController(),
    timeout = setTimeout(() => controller.abort(), 4500);
  try {
    let url = titleLookupUrl(value);
    if (!url) return null;
    const aborted = new Promise<never>((_, reject) =>
      controller.signal.addEventListener("abort", () => reject(new Error("Lookup timed out")), {
        once: true,
      }),
    );
    for (let hop = 0; hop < 4; hop++) {
      const addresses = await Promise.race([resolve4(url.hostname), aborted]);
      if (!addresses.length || addresses.some((ip) => !publicTitleAddress(ip))) return null;
      // Connect to the validated address while retaining the original HTTP host and TLS hostname.
      const response = await Promise.race([
        fetchPage(url, addresses[0], controller.signal),
        aborted,
      ]);
      if (response.redirect) {
        url = titleLookupUrl(new URL(response.redirect, url).href);
        if (!url) return null;
        continue;
      }
      return response.html ? extractPageTitle(response.html) : null;
    }
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
    controller.abort();
  }
}
