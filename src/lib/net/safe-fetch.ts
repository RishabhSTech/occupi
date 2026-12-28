import dns from "node:dns";
import http from "node:http";
import https from "node:https";
import net, { BlockList } from "node:net";

const blocked = new BlockList();
for (const [net4, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
] as const) {
  blocked.addSubnet(net4, prefix, "ipv4");
}
for (const [net6, prefix] of [
  ["::", 128],
  ["::1", 128],
  ["fc00::", 7],
  ["fe80::", 10],
  ["ff00::", 8],
] as const) {
  blocked.addSubnet(net6, prefix, "ipv6");
}

/** Unwraps IPv4-mapped IPv6 (::ffff:a.b.c.d and ::ffff:hhhh:hhhh) to dotted IPv4. */
function unmap(ip: string): string {
  const dotted = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i);
  if (dotted) return dotted[1];
  const hex = ip.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/i);
  if (hex) {
    const hi = parseInt(hex[1], 16);
    const lo = parseInt(hex[2], 16);
    return `${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`;
  }
  return ip;
}

export function isPublicAddress(input: string): boolean {
  const ip = unmap(input.replace(/^\[|\]$/g, ""));
  const version = net.isIP(ip);
  if (version === 0) return false;
  return !blocked.check(ip, version === 4 ? "ipv4" : "ipv6");
}

export function assertSafeUrl(raw: string, insecureForTests = false): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Not a valid URL");
  }
  if (!insecureForTests) {
    if (url.protocol !== "https:") throw new Error("Only https:// URLs are allowed");
    if (url.port && url.port !== "443") throw new Error("Only the standard https port is allowed");
  } else if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error("Only http(s) URLs are allowed");
  }
  if (url.username || url.password) throw new Error("URLs with credentials are not allowed");
  const host = url.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost")) throw new Error("That address is not allowed");
  const bare = host.replace(/^\[|\]$/g, "");
  if (net.isIP(bare) && !isPublicAddress(bare)) throw new Error("That address is not allowed");
  return url;
}

export type SafeFetchOptions = {
  timeoutMs?: number;
  maxBytes?: number;
  maxRedirects?: number;
  lookup?: typeof dns.lookup;
  /** Tests only: permits http:// and loopback addresses so a local server can stand in. */
  allowInsecureForTests?: boolean;
};

const REDIRECT = new Set([301, 302, 303, 307, 308]);

export async function safeFetchText(rawUrl: string, opts: SafeFetchOptions = {}): Promise<string> {
  const timeoutMs = opts.timeoutMs ?? 10_000;
  const maxBytes = opts.maxBytes ?? 1_000_000;
  const maxRedirects = opts.maxRedirects ?? 3;
  const insecure = opts.allowInsecureForTests === true;
  const resolver = opts.lookup ?? dns.lookup;
  const deadline = Date.now() + timeoutMs;

  const checkedLookup = ((hostname: string, options: dns.LookupOptions, cb: (...args: unknown[]) => void) => {
    (resolver as unknown as (h: string, o: object, c: (e: Error | null, a: dns.LookupAddress[]) => void) => void)(
      hostname,
      { ...options, all: true },
      (err, addrs) => {
        if (err) return cb(err);
        const list = Array.isArray(addrs) ? addrs : [];
        const ok = list.length > 0 && list.every((a) => isPublicAddress(a.address) || (insecure && a.address === "127.0.0.1"));
        if (!ok) return cb(new Error("That address is not allowed"));
        if (options.all) return cb(null, list);
        cb(null, list[0].address, list[0].family);
      },
    );
  }) as unknown as typeof dns.lookup;

  let current = assertSafeUrl(rawUrl, insecure);
  for (let hop = 0; ; hop++) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) throw new Error("Feed request timed out");
    const result = await new Promise<{ status: number; location?: string; body: string }>((resolve, reject) => {
      const lib = current.protocol === "https:" ? https : http;
      const timer = setTimeout(() => req.destroy(new Error("Feed request timed out")), remaining);
      const req = lib.request(
        current,
        { method: "GET", lookup: checkedLookup, headers: { "user-agent": "Occupi-Calendar-Sync/1", accept: "text/calendar, text/plain, */*" } },
        (res) => {
          const status = res.statusCode ?? 0;
          if (REDIRECT.has(status)) {
            res.resume();
            clearTimeout(timer);
            return resolve({ status, location: res.headers.location, body: "" });
          }
          const chunks: Buffer[] = [];
          let size = 0;
          let failed = false;
          res.on("data", (chunk: Buffer) => {
            if (failed) return;
            size += chunk.length;
            if (size > maxBytes) {
              failed = true;
              clearTimeout(timer);
              reject(new Error("Feed is too large"));
              req.destroy();
              return;
            }
            chunks.push(chunk);
          });
          res.on("end", () => {
            if (failed) return;
            clearTimeout(timer);
            resolve({ status, body: Buffer.concat(chunks).toString("utf8") });
          });
          res.on("error", (e) => {
            clearTimeout(timer);
            reject(e);
          });
        },
      );
      req.on("error", (e) => {
        clearTimeout(timer);
        reject(e);
      });
      req.end();
    });
    if (REDIRECT.has(result.status)) {
      if (hop >= maxRedirects) throw new Error("Too many redirects");
      if (!result.location) throw new Error("Redirect without a location");
      current = assertSafeUrl(new URL(result.location, current).toString(), insecure);
      continue;
    }
    if (result.status < 200 || result.status >= 300) throw new Error(`Feed returned status ${result.status}`);
    return result.body;
  }
}

/** For a bare host name (mail servers): refuses localhost and private IP literals. DNS answers are not checked here. */
export function assertSafeHost(raw: string): string {
  const host = raw.trim().toLowerCase().replace(/^\[|\]$/g, "");
  if (!host || /[\s/@:?#]/.test(host.replace(/^[0-9a-f:]+$/, ""))) throw new Error("That mail server address is not valid");
  if (host === "localhost" || host.endsWith(".localhost")) throw new Error("That address is not allowed");
  if (net.isIP(host) && !isPublicAddress(host)) throw new Error("That address is not allowed");
  return host;
}
