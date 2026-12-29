import type { APIRoute } from "astro";
import { Resvg } from "@resvg/resvg-js";
import { SUPPORTED_LANGS, type Lang } from "@/i18n/config";
import { renderCard } from "@/utils/og/templates/post";

export function getStaticPaths() {
  return SUPPORTED_LANGS.map(locale => ({ params: { locale } }));
}
export const GET: APIRoute = async ({ params }) => {
  const svg = await renderCard(params.locale as Lang);
  return new Response(new Uint8Array(new Resvg(svg).render().asPng()), {
    headers: { "Content-Type": "image/png" },
  });
};
