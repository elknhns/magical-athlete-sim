import { render, screen, within } from "@testing-library/react";
import { expect, test } from "vitest";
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
