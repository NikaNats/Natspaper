/**
 * DOM helpers shared by the search dialog and the search page.
 * Text is always inserted as text nodes, never as HTML.
 */
import { highlight } from "./engine";

/** Replaces the children of `parent` with `text`, matches wrapped in <mark>. */
export function renderHighlighted(
  parent: HTMLElement,
  text: string,
  terms: string[]
): void {
  parent.replaceChildren(
    ...highlight(text, terms).map(({ text: part, match }) => {
      if (!match) return part;
      const mark = document.createElement("mark");
      mark.textContent = part;
      return mark;
    })
  );
}
