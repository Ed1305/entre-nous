/**
 * Only follow "?suite=" to a page of this app. "//evil.example" or "/\evil.example" would
 * leave the site (open redirect), so they fall back to the default page.
 */
export function safeNext(next: string | null | undefined, fallback: string): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || /[\\\u0000-\u001f]/.test(next)) return fallback;
  return next;
}
