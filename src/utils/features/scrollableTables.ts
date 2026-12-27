/**
 * Scrollable Tables Feature Class
 * Tells the stylesheet which edges of a wide table hide more columns.
 *
 * Sets on each `.table-scroll` region:
 * - `data-overflow` when the table is wider than the region (first column
 *   becomes sticky),
 * - `data-more-start` / `data-more-end` while columns are hidden on that side.
 *
 * All the visuals live in prose.css. Without JavaScript the table still
 * scrolls, it only loses the hint.
 */

import type { Feature } from "./Feature";

export class ScrollableTables implements Feature {
  private controller: AbortController | null = null;
  private observer: ResizeObserver | null = null;

  public init(): void {
    this.cleanup();
    const regions = document.querySelectorAll<HTMLElement>(".table-scroll");
    if (regions.length === 0) return;

    this.controller = new AbortController();
    this.observer = new ResizeObserver(entries => {
      for (const entry of entries) markEdges(entry.target as HTMLElement);
    });

    for (const region of regions) {
      region.addEventListener("scroll", () => markEdges(region), {
        passive: true,
        signal: this.controller.signal,
      });
      this.observer.observe(region);
    }
  }

  public cleanup(): void {
    this.controller?.abort();
    this.controller = null;
    this.observer?.disconnect();
    this.observer = null;
  }
}

export function markEdges(region: HTMLElement): void {
  // 1px tolerance: scroll positions are fractional on high-density screens.
  const hidden = region.scrollWidth - region.clientWidth;
  region.toggleAttribute("data-overflow", hidden > 1);
  region.toggleAttribute("data-more-start", region.scrollLeft > 1);
  region.toggleAttribute("data-more-end", hidden - region.scrollLeft > 1);
}
