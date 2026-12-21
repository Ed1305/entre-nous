"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * Android-only glue (no effect on the web/PWA):
 * - hardware back button navigates back, and leaves the app from the dashboard
 * - invite links (entrenous://rejoindre?code=… or https links) open the join screen
 * - status bar colour follows the theme
 */
export function NativeBridge() {
  const router = useRouter();
  useEffect(() => {
    const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
    if (!cap?.isNativePlatform?.()) return;
    const cleanups: (() => void)[] = [];
    void (async () => {
      const { App } = await import("@capacitor/app");
      const { StatusBar, Style } = await import("@capacitor/status-bar");
      const back = await App.addListener("backButton", ({ canGoBack }) => {
        const home = ["/", "/tableau-de-bord/", "/tableau-de-bord"].includes(location.pathname);
        if (canGoBack && !home) history.back();
        else void App.exitApp();
      });
      const open = await App.addListener("appUrlOpen", ({ url }) => {
        const u = new URL(url.replace(/^entrenous:\/\//, "https://app/"));
        const code = u.searchParams.get("code");
        if (u.pathname.replace(/\/$/, "").endsWith("rejoindre")) router.push(`/rejoindre/${code ? `?code=${encodeURIComponent(code)}` : ""}`);
      });
      const sync = () => {
        const dark = document.documentElement.dataset.theme === "dark";
        void StatusBar.setStyle({ style: dark ? Style.Dark : Style.Light });
        void StatusBar.setBackgroundColor({ color: dark ? "#1F1015" : "#FAF8F4" });
      };
      sync();
      const mo = new MutationObserver(sync);
      mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
      cleanups.push(() => back.remove(), () => open.remove(), () => mo.disconnect());
    })();
    return () => cleanups.forEach((f) => f());
  }, [router]);
  return null;
}
