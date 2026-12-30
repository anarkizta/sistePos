"use client";

import { useEffect } from "react";

// Registra el service worker solo en producción; en desarrollo no interfiere.
export default function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Sin service worker la app sigue funcionando online.
      });
    });
  }, []);

  return null;
}
