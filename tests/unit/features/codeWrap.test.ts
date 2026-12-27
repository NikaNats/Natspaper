import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CodeWrap } from "@/utils/features/codeWrap";

let resize: () => void;
const disconnect = vi.fn();

/** `rows` is how many rows the only code line takes at the current width. */
function article(rows: number, label = ' data-wrap-label="Wrap"') {
  document.body.innerHTML = `
    <article id="article"${label}>
      <div class="expressive-code"><figure>
        <figcaption class="header"></figcaption>
        <pre class="wrap"><div class="ec-line"><div class="code" style="line-height: 20px">x</div></div></pre>
      </figure></div>
    </article>`;
  const code = document.querySelector<HTMLElement>(".code")!;
  code.getBoundingClientRect = () => new DOMRect(0, 0, 300, rows * 20);
}

const pre = () => document.querySelector<HTMLElement>("pre")!;
const buttons = () =>
  document.querySelectorAll<HTMLButtonElement>(".code-wrap-toggle");

describe("CodeWrap", () => {
  let feature: CodeWrap;

  beforeEach(() => {
    disconnect.mockClear();
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(callback: () => void) {
          resize = callback;
        }
        observe() {
          resize();
        }
        disconnect = disconnect;
      }
    );
    feature = new CodeWrap();
  });

  afterEach(() => {
    feature.cleanup();
    vi.unstubAllGlobals();
    document.body.innerHTML = "";
  });

  it("offers the switch on a block with a wrapped line", () => {
    article(2);
    feature.init();

    const [button] = buttons();
    expect(button?.hidden).toBe(false);
    expect(button?.getAttribute("aria-label")).toBe("Wrap");
    expect(button?.getAttribute("aria-pressed")).toBe("true");
  });

  it("hides the switch when every line fits, and follows resizes", () => {
    article(1);
    feature.init();
    expect(buttons()[0]?.hidden).toBe(true);

    document.querySelector<HTMLElement>(".code")!.getBoundingClientRect = () =>
      new DOMRect(0, 0, 200, 40);
    resize();
    expect(buttons()[0]?.hidden).toBe(false);
  });

  it("toggles wrapping and starts again from the left edge", () => {
    article(2);
    feature.init();
    const button = buttons()[0]!;

    button.click();
    expect(pre().classList.contains("wrap")).toBe(false);
    expect(button.getAttribute("aria-pressed")).toBe("false");

    pre().scrollLeft = 50;
    button.click();
    expect(pre().classList.contains("wrap")).toBe(true);
    expect(button.getAttribute("aria-pressed")).toBe("true");
    expect(pre().scrollLeft).toBe(0);
  });

  it("keeps the switch on an unwrapped block only while it scrolls", () => {
    article(2);
    feature.init();
    buttons()[0]!.click();

    Object.defineProperty(pre(), "clientWidth", { value: 300 });
    Object.defineProperty(pre(), "scrollWidth", {
      value: 500,
      configurable: true,
    });
    resize();
    expect(buttons()[0]?.hidden).toBe(false);

    Object.defineProperty(pre(), "scrollWidth", { value: 300 });
    resize();
    expect(buttons()[0]?.hidden).toBe(true);
  });

  it("adds one button however often it starts", () => {
    article(2);
    feature.init();
    feature.init();
    expect(buttons()).toHaveLength(1);
  });

  it("restores the default on cleanup", () => {
    article(2);
    feature.init();
    buttons()[0]!.click();
    feature.cleanup();

    expect(buttons()).toHaveLength(0);
    expect(pre().classList.contains("wrap")).toBe(true);
    expect(disconnect).toHaveBeenCalled();
  });

  it("does nothing without an article, a header or a code block", () => {
    feature.init();
    expect(buttons()).toHaveLength(0);

    article(2);
    document.querySelector(".header")!.remove();
    feature.init();
    expect(buttons()).toHaveLength(0);
  });
});
