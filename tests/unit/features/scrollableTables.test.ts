import { afterEach, describe, expect, it, vi } from "vitest";
import { ScrollableTables, markEdges } from "@/utils/features/scrollableTables";

function region(scrollWidth: number, clientWidth: number, scrollLeft: number) {
  const el = document.createElement("div");
  Object.defineProperties(el, {
    scrollWidth: { value: scrollWidth },
    clientWidth: { value: clientWidth },
    scrollLeft: { value: scrollLeft },
  });
  markEdges(el);
  return el.getAttributeNames().sort();
}

describe("markEdges", () => {

  it("marks nothing when the table fits", () => {
    expect(region(390, 390, 0)).toEqual([]);
  });

  it("points to the end before scrolling", () => {
    expect(region(640, 390, 0)).toEqual(["data-more-end", "data-overflow"]);
  });

  it("points both ways in the middle", () => {
    expect(region(640, 390, 100)).toEqual([
      "data-more-end",
      "data-more-start",
      "data-overflow",
    ]);
  });

  it("drops the end hint at the end, also at a fractional position", () => {
    expect(region(640, 390, 249.5)).toEqual([
      "data-more-start",
      "data-overflow",
    ]);
  });
});

describe("ScrollableTables", () => {
  const feature = new ScrollableTables();
  const disconnect = vi.fn();

  function mount() {
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(
          private callback: (entries: { target: Element }[]) => void
        ) {}
        observe(target: Element) {
          this.callback([{ target }]);
        }
        disconnect = disconnect;
      }
    );
    document.body.innerHTML = '<div class="table-scroll"></div>';
    const el = document.querySelector<HTMLElement>(".table-scroll")!;
    Object.defineProperties(el, {
      scrollWidth: { value: 640 },
      clientWidth: { value: 390 },
      scrollLeft: { value: 0, writable: true },
    });
    return el;
  }

  afterEach(() => {
    feature.cleanup();
    vi.unstubAllGlobals();
    document.body.innerHTML = "";
  });

  it("marks a wide table at once and follows scrolling", () => {
    const el = mount();
    feature.init();
    expect(el.hasAttribute("data-more-end")).toBe(true);

    el.scrollLeft = 250;
    el.dispatchEvent(new Event("scroll"));
    expect(el.hasAttribute("data-more-start")).toBe(true);
    expect(el.hasAttribute("data-more-end")).toBe(false);
  });

  it("stops following after cleanup", () => {
    const el = mount();
    feature.init();
    feature.cleanup();
    expect(disconnect).toHaveBeenCalled();

    el.scrollLeft = 250;
    el.dispatchEvent(new Event("scroll"));
    expect(el.hasAttribute("data-more-start")).toBe(false);
  });

  it("does nothing on a page without tables", () => {
    expect(() => feature.init()).not.toThrow();
  });
});
