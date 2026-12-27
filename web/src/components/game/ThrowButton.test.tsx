import { fireEvent, render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { ThrowButton, type Throw } from "./ThrowButton";

const open = () => {
  const onThrow = vi.fn<(t: Throw) => void>();
  render(<ThrowButton onThrow={onThrow}>Roll the die</ThrowButton>);
  return { onThrow, button: screen.getByRole("button") };
};

test("throws when you let go, once", () => {
  const { onThrow, button } = open();
  fireEvent.pointerDown(button, { button: 0, pointerId: 1 });
  expect(screen.getByText("Let go to throw!")).toBeTruthy();
  expect(onThrow).not.toHaveBeenCalled();
  fireEvent.pointerUp(button, { pointerId: 1 });
  fireEvent.click(button, { detail: 1 });
  expect(onThrow).toHaveBeenCalledTimes(1);
  expect(onThrow.mock.calls[0][0].seed).toBeGreaterThan(0);
});

test("works from the keyboard and for a screen reader", () => {
  const first = open();
  fireEvent.keyDown(first.button, { key: " " });
  fireEvent.keyUp(first.button, { key: " " });
  expect(first.onThrow).toHaveBeenCalledTimes(1);
});

test("a click without a press throws too", () => {
  const { onThrow, button } = open();
  fireEvent.click(button, { detail: 0 });
  expect(onThrow).toHaveBeenCalledTimes(1);
});

test("a cancelled touch doesn't throw", () => {
  const { onThrow, button } = open();
  fireEvent.pointerDown(button, { button: 0, pointerId: 1 });
  fireEvent.pointerCancel(button, { pointerId: 1 });
  fireEvent.pointerUp(button, { pointerId: 1 });
  expect(onThrow).not.toHaveBeenCalled();
});
