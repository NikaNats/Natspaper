/**
 * Callout blocks using the GitHub "alert" syntax:
 *
 *   > [!NOTE]
 *   > Useful information the reader should know.
 *
 * Supported types: NOTE, TIP, IMPORTANT, WARNING, CAUTION. The blockquote is
 * rendered as <aside class="callout callout--{type}"> with a visible label
 * (English or Georgian, from the file path) so the type is never conveyed by
 * colour alone (WCAG 1.4.1). Any other blockquote is left untouched.
 */

const LABELS = {
  en: {
    note: "Note",
    tip: "Tip",
    important: "Important",
    warning: "Warning",
    caution: "Caution",
  },
  ka: {
    note: "შენიშვნა",
    tip: "რჩევა",
    important: "მნიშვნელოვანი",
    warning: "გაფრთხილება",
    caution: "სიფრთხილე",
  },
};

const MARKER = /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\][ \t]*(?:\r?\n)?/i;

function localeOf(file) {
  const path = String(file?.path ?? file?.history?.[0] ?? "");
  return /[\\/]ka[\\/]/.test(path) ? "ka" : "en";
}

function walk(node, fn) {
  if (!node || typeof node !== "object") return;
  if (Array.isArray(node.children)) {
    for (const child of node.children) walk(child, fn);
  }
  fn(node);
}

export function remarkCallouts() {
  return (tree, file) => {
    const labels = LABELS[localeOf(file)];
    walk(tree, node => {
      if (node.type !== "blockquote") return;
      const first = node.children?.[0];
      if (first?.type !== "paragraph") return;
      const text = first.children?.[0];
      if (text?.type !== "text") return;
      const match = MARKER.exec(text.value);
      if (!match) return;

      const type = match[1].toLowerCase();
      text.value = text.value.slice(match[0].length);
      if (!text.value) first.children.shift();
      if (first.children.length === 0) node.children.shift();

      node.data = {
        ...node.data,
        hName: "aside",
        hProperties: { className: ["callout", `callout--${type}`] },
      };
      node.children.unshift({
        type: "paragraph",
        data: { hProperties: { className: ["callout__title"] } },
        children: [{ type: "text", value: labels[type] }],
      });
    });
  };
}

export default remarkCallouts;
