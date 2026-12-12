"use client";

import { useSyncExternalStore } from "react";
import type { Orientation } from "./board";

const QUERY = "(orientation: portrait)";

function subscribe(onChange: () => void) {
  const m = window.matchMedia(QUERY);
  m.addEventListener("change", onChange);
  return () => m.removeEventListener("change", onChange);
}

/** The screen's orientation, updated live when a phone is turned. */
export function useOrientation(): Orientation {
  return useSyncExternalStore(
    subscribe,
    () => (window.matchMedia(QUERY).matches ? "portrait" : "landscape"),
    () => "landscape",
  );
}
