/**
 * Code Wrap Feature Class
 * Adds a "wrap long lines" switch to the header of code blocks.
 *
 * Blocks wrap by default, so nothing is cut off on a phone. Wrapping hides the
 * shape of deeply indented code though, so a reader can switch one block to
 * horizontal scrolling and back.
 *
 * - The button appears only on blocks that have a line too long for the
 *   current width, and follows resizes.
 * - Without JavaScript the blocks simply stay wrapped.
 * - Labels come from `data-wrap-label` on the article (localized at build).
 */

import type { Feature } from "./Feature";

const ICON =
  '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M3 12h15a3 3 0 1 1 0 6h-4M16 16l-2 2 2 2M3 18h7"/></svg>';

interface Block {
  pre: HTMLElement;
  button: HTMLButtonElement;
}

export class CodeWrap implements Feature {
  private blocks: Block[] = [];
  private observer: ResizeObserver | null = null;

  public init(): void {
    this.cleanup();

    const article = document.getElementById("article");
    if (!article) return;
    const label = article.dataset["wrapLabel"] ?? "Wrap long lines";

    for (const pre of article.querySelectorAll<HTMLElement>(
      ".expressive-code pre.wrap"
    )) {
      const header = pre.parentElement?.querySelector(".header");
      if (!header) continue;

      const button = document.createElement("button");
      button.type = "button";
      button.className = "code-wrap-toggle";
      button.title = label;
      button.setAttribute("aria-label", label);
      button.setAttribute("aria-pressed", "true");
      button.hidden = true;
      button.innerHTML = ICON;
      button.addEventListener("click", () => {
        const wrapped = pre.classList.toggle("wrap");
        button.setAttribute("aria-pressed", String(wrapped));
        pre.scrollLeft = 0;
      });

      header.appendChild(button);
      this.blocks.push({ pre, button });
    }

    if (this.blocks.length === 0) return;
    this.observer = new ResizeObserver(() => this.update());
    this.observer.observe(article);
  }

  public cleanup(): void {
    this.observer?.disconnect();
    this.observer = null;
    for (const { pre, button } of this.blocks) {
      pre.classList.add("wrap");
      button.remove();
    }
    this.blocks = [];
  }

  /** Measure every block first, then write, so layout runs once. */
  private update(): void {
    const needed = this.blocks.map(({ pre }) => hasLongLine(pre));
    this.blocks.forEach(({ button }, i) => {
      button.hidden = !needed[i];
    });
  }
}

/** True when a line wraps now, or scrolls if wrapping is switched off. */
function hasLongLine(pre: HTMLElement): boolean {
  if (!pre.classList.contains("wrap")) return pre.scrollWidth > pre.clientWidth;
  // The first line can carry block padding, so compare text, not boxes.
  for (const code of pre.querySelectorAll<HTMLElement>(".ec-line .code")) {
    const lineHeight = Number.parseFloat(getComputedStyle(code).lineHeight);
    const { height } = code.getBoundingClientRect();
    if (height > lineHeight * 1.5) return true;
  }
  return false;
}
