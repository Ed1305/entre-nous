/**
 * Courtesy limit on sign-in attempts in this browser: after 5 failures in 10 minutes the
 * form waits. The real limit is enforced by Supabase Auth on the server (per IP address).
 */
export const MAX_FAILURES = 5;
export const WINDOW_MS = 10 * 60 * 1000;
const KEY = "entre-nous-signin-failures";

/** Milliseconds left before another attempt is allowed (0 = allowed). */
export function lockRemaining(failures: number[], now: number): number {
  const recent = failures.filter((t) => now - t < WINDOW_MS).sort((a, b) => a - b);
  if (recent.length < MAX_FAILURES) return 0;
  return recent[recent.length - MAX_FAILURES] + WINDOW_MS - now;
}

export function readFailures(): number[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((t) => typeof t === "number") : [];
  } catch {
    return [];
  }
}

export function recordFailure(now = Date.now()) {
  const kept = readFailures().filter((t) => now - t < WINDOW_MS);
  try {
    localStorage.setItem(KEY, JSON.stringify([...kept, now].slice(-MAX_FAILURES)));
  } catch {}
}

export function clearFailures() {
  try {
    localStorage.removeItem(KEY);
  } catch {}
}
