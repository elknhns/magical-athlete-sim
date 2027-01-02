import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { api } from "@/lib/api";
import { getCounted, visitorId } from "@/lib/session";
import { Questions } from "./Questions";

const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

beforeEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

test("each question is asked once, and nobody is counted before they say so", () => {
  const wish = vi.spyOn(api, "wish").mockResolvedValue(null);
  const { unmount } = render(<Questions />);
  click("I’d want one");
  expect(wish).toHaveBeenCalledWith(true);
  expect([getCounted(), visitorId()]).toEqual([null, ""]);
  click("Count me");
  expect(visitorId()).not.toBe("");
  screen.getByText("Thanks for playing!");
  unmount();
  expect(render(<Questions />).container.textContent).toBe("");
});

test("saying no works as well, also when the server can’t be reached", () => {
  vi.spyOn(api, "wish").mockRejectedValue(new Error("offline"));
  render(<Questions />);
  click("Not for me");
  click("No, thanks");
  expect([getCounted(), visitorId()]).toEqual([false, ""]);
});
