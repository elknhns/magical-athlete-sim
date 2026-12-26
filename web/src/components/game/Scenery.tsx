import { useEffect, useState, type RefObject } from "react";
import type { Rect, Standing } from "@/lib/scenery";

export interface Surroundings {
  /** The whole page, seen from the element's corner. */
  page: Rect;
  /** What else is in the way there: the title, the buttons, the racers, the sheet. */
  panels: Rect[];
}

/** What is around the board on the page. Measured again when either changes size. */
export function useSurroundings(ref: RefObject<HTMLElement | null>): Surroundings | undefined {
  const [around, setAround] = useState<Surroundings>();
  useEffect(() => {
    const el = ref.current;
    const race = el?.closest(".race");
    if (!el || !race) return;
    const measure = () => {
      const from = el.getBoundingClientRect();
      const seen = (r: DOMRect): Rect => ({ x: r.x - from.x, y: r.y - from.y, w: r.width, h: r.height });
      const whole = race.getBoundingClientRect();
      setAround({
        page: { x: -from.x, y: whole.y - from.y, w: document.documentElement.clientWidth, h: whole.height },
        panels: [...race.querySelectorAll(".race-head > *, .avatar, .race-sheet")].map((p) => seen(p.getBoundingClientRect())),
      });
    };
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    watch.observe(document.documentElement);
    return () => watch.disconnect();
  }, [ref]);
  return around;
}

/** The props around the board, in a layer that covers the page. */
export function Scenery({ page, standing, x = 0, y = 0 }: { page: Rect; standing: Standing[]; /** Where the board's box starts in the parent. */ x?: number; y?: number }) {
  return (
    <div aria-hidden className="scenery" style={{ left: page.x + x, top: page.y + y, width: page.w, height: page.h }}>
      {standing.map((s, i) => (
        // eslint-disable-next-line @next/next/no-img-element -- small SVGs, nothing to optimize
        <img key={i} src={s.src} alt="" style={{ left: s.x - page.x, top: s.y - page.y, width: s.w, height: s.h }} />
      ))}
    </div>
  );
}
