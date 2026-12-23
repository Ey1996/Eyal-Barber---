"use client";
import { useEffect } from "react";

const CURRENT = process.env.NEXT_PUBLIC_APP_VERSION;
const TRIED_KEY = "bb_update_tried";
const MIN_AWAY_MS = 30 * 1000;

// Never reload over something the user is in the middle of
function isBusy() {
  if (document.querySelector(".bb-modal-backdrop")) return true;
  return [...document.querySelectorAll("input, textarea")].some(
    (el) => !["checkbox", "radio", "button", "submit", "file"].includes(el.type) && el.value
  );
}

/* When the app comes back to the screen, load the new version if one was published.
   The installed phone app stays in memory for days, so without this it keeps showing old code. */
export default function AutoUpdate() {
  useEffect(() => {
    if (!CURRENT || CURRENT === "dev") return;
    let hiddenAt = 0;
    const check = async () => {
      try {
        const res = await fetch("/api/version", { cache: "no-store" });
        if (!res.ok) return;
        const { version } = await res.json();
        if (!version || version === CURRENT) return;
        if (document.visibilityState !== "visible" || isBusy()) return;
        // One attempt per version, so a stale cache can never cause a reload loop
        if (window.sessionStorage.getItem(TRIED_KEY) === version) return;
        window.sessionStorage.setItem(TRIED_KEY, version);
        window.location.reload();
      } catch (e) { /* offline: try again next time */ }
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") { hiddenAt = Date.now(); return; }
      if (hiddenAt && Date.now() - hiddenAt >= MIN_AWAY_MS) check();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);
  return null;
}
