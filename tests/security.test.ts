import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { safeNext } from "@/lib/security/safe-redirect";
import { buildCsp } from "@/lib/security/csp";
import { lockRemaining, MAX_FAILURES, WINDOW_MS } from "@/lib/security/attempts";

describe("safeNext (open redirect)", () => {
  it("keeps pages of the app", () => {
    expect(safeNext("/rejoindre?code=ABCDEFGH", "/x")).toBe("/rejoindre?code=ABCDEFGH");
  });
  it("refuses other sites", () => {
    for (const bad of ["//evil.example", "/\\evil.example", "https://evil.example", "javascript:alert(1)", "/\u0000x", "", null]) {
      expect(safeNext(bad, "/tableau-de-bord")).toBe("/tableau-de-bord");
    }
  });
});

describe("sign-in attempts", () => {
  const now = 1_000_000_000;
  it("allows up to 4 recent failures", () => {
    expect(lockRemaining(Array(MAX_FAILURES - 1).fill(now - 1000), now)).toBe(0);
  });
  it("waits after 5 failures, until the oldest of them is 10 minutes old", () => {
    const f = [now - 60_000, now - 50_000, now - 40_000, now - 30_000, now - 20_000];
    expect(lockRemaining(f, now)).toBe(WINDOW_MS - 60_000);
  });
  it("forgets failures older than 10 minutes", () => {
    expect(lockRemaining(Array(MAX_FAILURES).fill(now - WINDOW_MS - 1), now)).toBe(0);
  });
});

describe("Content-Security-Policy", () => {
  const url = /NEXT_PUBLIC_SUPABASE_URL=(\S+)/.exec(readFileSync(".env.production", "utf8"))![1];
  const csp = buildCsp(url);
  it("only allows this app and the Supabase project", () => {
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain(`connect-src 'self' ${url} ${url.replace("https:", "wss:")}`);
    expect(csp).toContain("object-src 'none'");
    expect(csp).not.toContain("unsafe-eval");
  });
  it("vercel.json sends the same policy, and forbids framing", () => {
    const cfg = JSON.parse(readFileSync("vercel.json", "utf8"));
    const header = cfg.headers[0].headers.find((h: { key: string }) => h.key === "Content-Security-Policy").value;
    expect(header).toBe(`${csp}; frame-ancestors 'none'`);
  });
});
