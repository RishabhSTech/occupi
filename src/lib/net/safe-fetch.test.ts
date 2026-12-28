import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { assertSafeUrl, isPublicAddress, safeFetchText } from "./safe-fetch";

describe("isPublicAddress", () => {
  it.each(["127.0.0.1", "10.1.2.3", "172.16.0.1", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "::1", "fc00::1", "fe80::1", "::ffff:127.0.0.1", "::ffff:7f00:1", "224.0.0.1", "not-an-ip"])(
    "refuses %s",
    (ip) => expect(isPublicAddress(ip)).toBe(false),
  );
  it.each(["8.8.8.8", "2606:4700::1111", "1.1.1.1"])("allows %s", (ip) => expect(isPublicAddress(ip)).toBe(true));
});

describe("assertSafeUrl", () => {
  it.each([
    "http://example.com/a.ics",
    "https://user:pw@example.com/a.ics",
    "https://127.0.0.1/a.ics",
    "https://[::1]/a.ics",
    "https://localhost/a.ics",
    "https://foo.localhost/a.ics",
    "file:///etc/passwd",
    "https://example.com:8443/a.ics",
    "not a url",
  ])("rejects %s", (url) => expect(() => assertSafeUrl(url)).toThrow());
  it("accepts a plain https URL", () => {
    expect(assertSafeUrl("https://example.com/cal.ics?t=1").hostname).toBe("example.com");
  });
});

describe("safeFetchText", () => {
  let server: Server;
  let port = 0;
  let mode: "ok" | "big" | "slow" | "loop" | "toPrivate" = "ok";
  beforeAll(async () => {
    server = createServer((req, res) => {
      if (mode === "ok") return void res.end("BEGIN:VCALENDAR");
      if (mode === "big") return void res.end("x".repeat(5000));
      if (mode === "loop") {
        res.writeHead(302, { location: `/${Math.random()}` });
        return void res.end();
      }
      if (mode === "toPrivate") {
        res.writeHead(302, { location: "http://internal.test/x" });
        return void res.end();
      }
      // slow: never answer
    });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    port = (server.address() as AddressInfo).port;
  });
  afterAll(() => {
    server.closeAllConnections();
    server.close();
  });

  // Fake DNS: public.test is "public" (served by the local server), internal.test is private.
  const lookup = ((host: string, _opts: unknown, cb: (...a: unknown[]) => void) => {
    const address = host === "internal.test" ? "10.0.0.5" : "127.0.0.1";
    cb(null, [{ address, family: 4 }]);
  }) as never;
  const opts = { allowInsecureForTests: true, lookup, timeoutMs: 800 };
  const url = () => `http://public.test:${port}/cal.ics`;

  it("returns the body", async () => {
    mode = "ok";
    await expect(safeFetchText(url(), opts)).resolves.toBe("BEGIN:VCALENDAR");
  });
  it("re-checks every redirect hop against private addresses", async () => {
    mode = "toPrivate";
    await expect(safeFetchText(url(), opts)).rejects.toThrow();
  });
  it("stops after too many redirects", async () => {
    mode = "loop";
    await expect(safeFetchText(url(), { ...opts, maxRedirects: 3 })).rejects.toThrow("Too many redirects");
  });
  it("rejects a body over the size limit", async () => {
    mode = "big";
    await expect(safeFetchText(url(), { ...opts, maxBytes: 1000 })).rejects.toThrow("Feed is too large");
  });
  it("rejects a server that never answers at the timeout", async () => {
    mode = "slow";
    await expect(safeFetchText(url(), { ...opts, timeoutMs: 300 })).rejects.toThrow("timed out");
  });
  it("refuses plain http in normal use before connecting", async () => {
    mode = "ok";
    await expect(safeFetchText(url(), { lookup })).rejects.toThrow();
  });
});
