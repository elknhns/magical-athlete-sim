"use client";

import { useEffect, useState } from "react";

/** Whole seconds left until `deadline` (local ms), ticking. Null if none. */
export function useCountdown(deadline: number | null): number | null {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    if (deadline === null) return;
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 250);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [deadline]);
  if (deadline === null || now === null) return null;
  return Math.max(0, Math.ceil((deadline - now) / 1000));
}
