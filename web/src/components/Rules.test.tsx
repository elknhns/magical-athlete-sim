import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { loadFilms } from "./Demo";
import { NOTES, RACERS } from "@/lib/content";
import { Rules } from "./Rules";

test("every racer is there with its card and fine print", () => {
  render(<Rules />);
  for (const r of RACERS) {
    expect(screen.getByText(r.text)).toBeTruthy();
    expect(NOTES[r.id]?.length, r.id).toBeGreaterThan(0);
  }
  expect(screen.queryByRole("heading", { name: "In this race" })).toBeNull();
});

test("during a race, its racers come first", () => {
  render(<Rules racing={["kraken", "echo"]} />);
  const here = screen.getByRole("heading", { name: "In this race" }).parentElement!;
  expect(within(here).getAllByRole("listitem").filter((li) => li.querySelector("details"))).toHaveLength(2);
});

test("every racer and tile opens to a film of its own", async () => {
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  const films = await loadFilms();
  const { container } = render(<Rules />);
  const all = [...container.querySelectorAll("details")];
  expect(all).toHaveLength(Object.keys(films).length);
  for (const d of all) {
    d.open = true;
    fireEvent(d, new Event("toggle"));
  }
  expect(await screen.findAllByRole("figure")).toHaveLength(all.length);
});
