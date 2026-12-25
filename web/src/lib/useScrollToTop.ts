"use client";

import { useLayoutEffect } from "react";

/**
 * Starts a screen at its top. Screens swap inside one page, so the browser
 * would otherwise keep however far the last one was scrolled.
 */
export function useScrollToTop(screen: string | number) {
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [screen]);
}
