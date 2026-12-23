/**
 * Full post HTML for feeds (RSS <content:encoded>, Atom <content>).
 *
 * Renders the same compiled content as the post page through Astro's
 * Container API, then makes it portable for feed readers: root-relative
 * links and images become absolute, in-page anchors point at the post URL,
 * and interactive or presentational chrome (scripts, styles, copy buttons)
 * is removed. Feed readers apply their own sanitizer as well.
 */
import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { render, type CollectionEntry } from "astro:content";

let containerPromise: ReturnType<typeof AstroContainer.create> | undefined;

export async function renderFeedHtml(
  post: CollectionEntry<"blog">,
  postUrl: string,
  origin: string
): Promise<string> {
  containerPromise ??= AstroContainer.create();
  const container = await containerPromise;
  const { Content } = await render(post);
  const html = await container.renderToString(Content);
  return makePortable(html, postUrl, origin);
}

export function makePortable(
  html: string,
  postUrl: string,
  origin: string
): string {
  return (
    html
      .replace(/<script\b[\s\S]*?<\/script>/gi, "")
      .replace(/<style\b[\s\S]*?<\/style>/gi, "")
      .replace(/<button\b[\s\S]*?<\/button>/gi, "")
      // srcset: every candidate URL
      .replace(/\ssrcset="([^"]*)"/gi, (_m, set: string) => {
        const abs = set
          .split(",")
          .map(c => c.trim().replace(/^\/(?!\/)/, `${origin}/`))
          .join(", ");
        return ` srcset="${abs}"`;
      })
      .replace(/\s(href|src)="\/(?!\/)([^"]*)"/gi, ` $1="${origin}/$2"`)
      .replace(/\shref="#([^"]*)"/gi, ` href="${postUrl}#$1"`)
  );
}
