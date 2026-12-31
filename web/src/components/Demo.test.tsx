import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { Demo } from "./Demo";

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test("a film goes on while the screen around it is drawn again and again", async () => {
  const { rerender } = render(<Demo id="hare" name="The Hare" />);
  await act(() => vi.dynamicImportSettled());
  const seen = new Set<string>();
  for (let ms = 0; ms < 40_000; ms += 200) {
    rerender(<Demo id="hare" name="The Hare" />);
    act(() => vi.advanceTimersByTime(200));
    seen.add(document.querySelector("figcaption")?.textContent ?? "");
  }
  expect(screen.getByRole("figure", { name: "What The Hare does" })).toBeTruthy();
  expect([...seen]).toEqual(expect.arrayContaining(["Rolled 2. The Hare: Roll again", "Rolled 2 + 5. The Hare: Move 7", "Rolled 4 + 3. Too sure of himself: the Hare falls asleep and doesn't move", "The Hare sleeps through his turn and wakes up"]));
});
