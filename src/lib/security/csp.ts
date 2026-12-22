/**
 * Content-Security-Policy shared by the web app (vercel.json header) and the Android app
 * (meta tag in the root layout). Scripts and data may only come from this app and from Supabase.
 * 'unsafe-inline' is needed for the inline scripts of a static Next.js export.
 */
export function buildCsp(supabaseUrl: string | undefined, dev = false): string {
  let origin = "";
  try {
    if (supabaseUrl) origin = new URL(supabaseUrl).origin;
  } catch {
    origin = "";
  }
  const wss = origin.replace(/^https:/, "wss:");
  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob:${origin ? ` ${origin}` : ""}`,
    "font-src 'self'",
    `connect-src 'self'${origin ? ` ${origin} ${wss}` : ""}${dev ? " ws:" : ""}`,
    "worker-src 'self'",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ");
}
