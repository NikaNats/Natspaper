/**
 * Shared Astro Container setup for component tests.
 *
 * The container gets the site's real i18n routing so `Astro.currentLocale`
 * resolves from the request URL exactly as it does in production, and the
 * site URL so `Astro.site` / `Astro.url.origin` behave like the build.
 */
import { experimental_AstroContainer as AstroContainer } from "astro/container";
import type { AstroComponentFactory } from "astro/runtime/server/index.js";
import type { SSRManifest } from "astro";
import { Window } from "happy-dom";
import { DEFAULT_LANG, SUPPORTED_LANGS, type Lang } from "@/i18n/config";

export const SITE_ORIGIN = "https://example.com";

let containerPromise: Promise<AstroContainer> | undefined;

function getContainer(): Promise<AstroContainer> {
  containerPromise ??= AstroContainer.create({
    astroConfig: { site: SITE_ORIGIN },
    // The container reads i18n only from its manifest, and fills every
    // other manifest field with defaults. This mirrors astro.config.ts
    // (prefixDefaultLocale: true -> "pathname-prefix-always").
    manifest: {
      i18n: {
        strategy: "pathname-prefix-always",
        defaultLocale: DEFAULT_LANG,
        locales: [...SUPPORTED_LANGS],
        fallback: undefined,
        fallbackType: "redirect",
        domainLookupTable: {},
        domains: {},
      },
    } as Pick<SSRManifest, "i18n"> as SSRManifest,
  });
  return containerPromise;
}

export interface RenderOptions {
  props?: Record<string, unknown>;
  slots?: Record<string, string>;
  /** Locale whose route the component renders under (default: "en"). */
  locale?: Lang;
  /** Path after the locale prefix, e.g. "posts/my-post/". */
  path?: string;
}

/** Render a component to an HTML string under a localized route. */
export async function render(
  component: AstroComponentFactory,
  { props = {}, slots, locale = "en", path = "" }: RenderOptions = {}
): Promise<string> {
  const container = await getContainer();
  return container.renderToString(component, {
    props,
    slots,
    request: new Request(`${SITE_ORIGIN}/${locale}/${path}`),
  });
}

/**
 * Parse rendered HTML so tests can query it like a page. The suite runs in
 * the node environment (Astro's renderer needs server conditions), so the
 * DOM comes from a standalone happy-dom window instead of a global one.
 */
export type Dom = ReturnType<typeof toDom>;

export function toDom(html: string) {
  const { document } = new Window();
  document.body.innerHTML = html;
  return document.body;
}

/** Render, then parse: the common case for structural assertions. */
export async function renderDom(
  component: AstroComponentFactory,
  options?: RenderOptions
) {
  return toDom(await render(component, options));
}
