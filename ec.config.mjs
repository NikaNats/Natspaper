// ec.config.mjs
import { defineEcConfig } from "astro-expressive-code";
import { pluginLineNumbers } from "@expressive-code/plugin-line-numbers";
import { pluginCollapsibleSections } from "@expressive-code/plugin-collapsible-sections";
import { readFileSync } from "node:fs";

// Code blocks sit on the site's own code surface instead of the GitHub
// themes' pure white / blue-grey. The sRGB values come straight from the
// design tokens (the same source as --code-bg), so they cannot drift.
const tokens = JSON.parse(
  readFileSync(
    new URL("./tokens/design-tokens.tokens.json", import.meta.url),
    "utf8"
  )
);
const codeSurface = mode =>
  tokens.semantic[mode].surface.codeBg.$extensions["com.natspaper.srgb"];

// Readable names for the header label of untitled blocks. Shell languages
// are left out on purpose: Expressive Code gives them a terminal frame.
const LANGUAGE_LABELS = {
  bash: "Bash",
  c: "C",
  cpp: "C++",
  cs: "C#",
  csharp: "C#",
  css: "CSS",
  diff: "Diff",
  go: "Go",
  html: "HTML",
  java: "Java",
  javascript: "JavaScript",
  js: "JavaScript",
  json: "JSON",
  jsx: "JSX",
  kotlin: "Kotlin",
  latex: "LaTeX",
  markdown: "Markdown",
  md: "Markdown",
  mdx: "MDX",
  py: "Python",
  python: "Python",
  rs: "Rust",
  rust: "Rust",
  sql: "SQL",
  swift: "Swift",
  tex: "LaTeX",
  toml: "TOML",
  ts: "TypeScript",
  tsx: "TSX",
  typescript: "TypeScript",
  xml: "XML",
  yaml: "YAML",
  yml: "YAML",
};

// Where a wrapped line may break besides spaces: after a member dot and after
// an opening bracket. Themes colour the two sides separately, so this looks at
// the text of the whole line, not of one span.
const BREAK_POINT =
  /(?<=[\p{L}\d_)\]>]\.)(?=[\p{L}_])|(?<=\p{L}\()(?=[^)\s])/gu;

const textOf = node =>
  node.type === "text"
    ? node.value
    : (node.children ?? []).map(textOf).join("");

function addBreakPoints(line) {
  const breaks = Array.from(textOf(line).matchAll(BREAK_POINT), m => m.index);
  let offset = 0;

  const visit = node => {
    node.children = node.children.flatMap(child => {
      if (child.type === "element") visit(child);
      if (child.type !== "text") return child;

      const start = offset;
      const end = (offset += child.value.length);
      const parts = [];
      let from = start;
      for (const at of breaks.filter(b => b > start && b <= end)) {
        parts.push(
          { type: "text", value: child.value.slice(from - start, at - start) },
          { type: "element", tagName: "wbr", properties: {}, children: [] }
        );
        from = at;
      }
      if (from < end)
        parts.push({ type: "text", value: child.value.slice(from - start) });
      return parts;
    });
  };
  visit(line);
}

export default defineEcConfig({
  // "Github Dark Dimmed" fits your academic/clean aesthetic better than "One Dark"
  themes: ["github-dark-dimmed", "github-light"],

  // Repaint each theme's surfaces with the site token. Doing it here (rather
  // than with a CSS variable) lets minSyntaxHighlightingColorContrast below
  // re-check every token colour against the real background at build time.
  customizeTheme: theme => {
    const surface = codeSurface(theme.type);
    theme.bg = surface;
    theme.colors["editor.background"] = surface;
    theme.colors["editorGroupHeader.tabsBackground"] = surface;
    theme.colors["tab.activeBackground"] = surface;
    theme.colors["titleBar.activeBackground"] = surface;
    theme.colors["terminal.background"] = surface;
    // Coloured text on a dark surface reads dimmer than its WCAG ratio
    // suggests (APCA), so dark code gets 7.5:1: AAA 7:1 with headroom for
    // the tinted ins/del/mark lines. Light code keeps the global 5:1 below.
    // Hues are kept; only lightness moves.
    if (theme.type === "dark")
      theme.ensureMinSyntaxHighlightingColorContrast(7.5);
    return theme;
  },

  plugins: [
    pluginLineNumbers(),
    pluginCollapsibleSections(),
    // Untitled blocks show their language in the header instead of an empty
    // bar; a fence's own title="File.cs" always wins.
    {
      name: "language-label",
      hooks: {
        preprocessCode({ codeBlock }) {
          if (codeBlock.props.title) return;
          const label = LANGUAGE_LABELS[codeBlock.language?.toLowerCase()];
          if (label) codeBlock.props.title = label;
        },
      },
    },
    // Let wrapped lines break as `builder.|AwaitUnsafe…(|ref`. Browsers see
    // no break there, so on phones they cut long identifiers in the middle
    // instead. <wbr> is not text: copying gives the same code.
    {
      name: "code-break-points",
      hooks: {
        postprocessRenderedLine({ renderData }) {
          addBreakPoints(renderData.lineAst);
        },
      },
    },
    // WCAG 2.1.1 (scrollable-region-focusable): add tabindex="0" to <pre>
    // so keyboard users can scroll code blocks that overflow horizontally
    {
      name: "a11y-focusable-pre",
      hooks: {
        postprocessRenderedBlock({ renderData }) {
          // blockAst is <figure>; find the <pre> child
          const figure = renderData.blockAst;
          const pre = figure.children?.find(
            node => node.type === "element" && node.tagName === "pre"
          );
          if (pre?.type === "element") {
            pre.properties ??= {};
            pre.properties.tabIndex = 0;
          }
        },
      },
    },
  ],

  styleOverrides: {
    // Clean, subtle borders using transparency for better blending
    borderRadius: "0.5rem",
    borderWidth: "1px",
    borderColor: ({ theme }) =>
      theme.name.includes("dark")
        ? "rgba(255, 255, 255, 0.1)"
        : "rgba(0, 0, 0, 0.1)",

    // More breathing room for readability
    codePaddingBlock: "1.25rem",
    codePaddingInline: "1.5rem",

    // Remove default shadows for a flat, academic look
    frames: {
      shadowColor: "transparent",
      frameBoxShadowCssValue: "none",
      // Flat tabs: no coloured accent line above the file name
      editorActiveTabIndicatorTopColor: "transparent",
      // The dark theme's own terminal title is below 4.5:1 on our surface
      terminalTitlebarForeground: ({ theme }) =>
        theme.type === "dark"
          ? "rgba(255, 255, 255, 0.7)"
          : theme.colors["titleBar.activeForeground"],
    },

    // Same platform monospace stack as the rest of the site (--font-code)
    codeFontFamily:
      "var(--font-code), ui-monospace, SFMono-Regular, Menlo, monospace",
    codeFontSize: "0.9375rem", // 15px on phones (16px root), ~17px on desktop (18px root)
    codeLineHeight: "1.6",

    // Line numbers — must meet WCAG 4.5:1 on code background
    // (backgrounds are the site code surface, see customizeTheme)
    // dark #2a2a2e; rgba(255,255,255,0.7) → about 7.6:1 ✓ (AAA, like the code)
    // light #F2F0EC; #595959 → about 6:1 ✓, and still above 4.5:1 on
    // the tinted background of ins/del/mark lines
    lineNumbers: {
      foreground: ({ theme }) =>
        theme.name.includes("dark") ? "rgba(255, 255, 255, 0.7)" : "#595959",
      background: "transparent",
    },

    // Selection/Highlight colors
    textMarkers: {
      defaultChroma: "45", // Slightly more vibrant highlights
      backgroundOpacity: "0.15",
      borderOpacity: "0.5",
    },

    // Minimal Scrollbars (Invisible until hover)
    scrollbarThumbColor: ({ theme }) =>
      theme.name.includes("dark")
        ? "rgba(255, 255, 255, 0.1)"
        : "rgba(0, 0, 0, 0.1)",
    scrollbarThumbHoverColor: ({ theme }) =>
      theme.name.includes("dark")
        ? "rgba(255, 255, 255, 0.3)"
        : "rgba(0, 0, 0, 0.3)",
  },

  defaultProps: {
    wrap: true, // Prevent horizontal scroll on mobile
    showLineNumbers: true, // Academic standard
    // "auto" shows title="File.cs" (or the language label above) in an
    // editor-tab header and gives shell sessions a terminal frame.
    frame: "auto",
  },

  // Ensure accessibility standards
  minSyntaxHighlightingColorContrast: 5,
  // ThemeManager sets data-theme="light" | "dark" on <html>; match those
  // values instead of the default theme-name selector, which never matched.
  themeCssSelector: theme => `[data-theme='${theme.type}']`,
  // No-JS visitors have no data-theme attribute: follow the OS preference,
  // like the site's own tokens do (html:not([data-theme])).
  useDarkModeMediaQuery: true,
});
