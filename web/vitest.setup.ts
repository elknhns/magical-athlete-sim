import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

// What jsdom doesn't have.
window.matchMedia = (query: string) => ({ matches: false, media: query }) as MediaQueryList;
window.scrollTo = () => {};
HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
  this.open = true;
};
HTMLElement.prototype.setPointerCapture ??= () => {};

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.useRealTimers();
});
