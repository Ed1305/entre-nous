"use client";
import { useEffect } from "react";

/** Registers /sw.js in production web builds (not inside the Android app, which bundles its files). */
export function ServiceWorker() {
  useEffect(() => {
    const isNative = typeof window !== "undefined" && "Capacitor" in window;
    if (process.env.NODE_ENV !== "production" || isNative || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  return null;
}
