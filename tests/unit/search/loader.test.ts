import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearSearchIndexCache,
  loadSearchIndex,
  parseSearchIndex,
} from "@/utils/search/loader";
import { SEARCH_INDEX_VERSION } from "@/utils/search/types";

const valid = {
  t: "Title",
  d: "Desc",
  k: "tag",
  b: "Body text",
  u: "/en/posts/a/",
  p: "Jan 1, 2026",
  l: "",
};
const file = { v: SEARCH_INDEX_VERSION, entries: [valid] };

const jsonResponse = (body: unknown, init: ResponseInit = {}) =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
    ...init,
  });

describe("parseSearchIndex", () => {
  it("accepts a well-formed index", () => {
    expect(parseSearchIndex(file)).toEqual([valid]);
  });

  it("rejects non-objects, wrong versions and missing entries", () => {
    expect(parseSearchIndex(null)).toBeNull();
    expect(parseSearchIndex([valid])).toBeNull();
    expect(parseSearchIndex({ v: 1, entries: [valid] })).toBeNull();
    expect(parseSearchIndex({ v: SEARCH_INDEX_VERSION })).toBeNull();
  });

  it("drops malformed entries instead of failing", () => {
    const entries = [
      valid,
      null,
      { ...valid, b: 1 },
      { ...valid, u: "javascript:alert(1)" },
    ];
    expect(parseSearchIndex({ v: SEARCH_INDEX_VERSION, entries })).toEqual([
      valid,
    ]);
  });
});

describe("loadSearchIndex", () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    clearSearchIndexCache();
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("loads, prepares and caches a valid index", async () => {
    fetchMock.mockResolvedValue(jsonResponse(file));
    const first = await loadSearchIndex("/en/search-index.json");
    expect(first.ok && first.items[0]?.body).toBe("body text");
    const second = await loadSearchIndex("/en/search-index.json");
    expect(second.ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("reports HTTP errors with the status and does not cache them", async () => {
    fetchMock.mockResolvedValueOnce(new Response("nope", { status: 404 }));
    expect(await loadSearchIndex("/x.json")).toEqual({
      ok: false,
      error: "http",
      detail: "404",
    });
    fetchMock.mockResolvedValueOnce(jsonResponse(file));
    expect((await loadSearchIndex("/x.json")).ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("reports invalid JSON", async () => {
    fetchMock.mockResolvedValue(new Response("<html>", { status: 200 }));
    expect(await loadSearchIndex("/x.json")).toMatchObject({
      ok: false,
      error: "invalid",
    });
  });

  it("reports an index with the wrong shape", async () => {
    fetchMock.mockResolvedValue(jsonResponse([valid]));
    expect(await loadSearchIndex("/x.json")).toMatchObject({
      ok: false,
      error: "invalid",
      detail: "shape",
    });
  });

  it("reports network failures", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
    expect(await loadSearchIndex("/x.json")).toMatchObject({
      ok: false,
      error: "network",
    });
  });

  it("reports offline when the browser says so", async () => {
    vi.stubGlobal("navigator", { onLine: false });
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
    expect(await loadSearchIndex("/x.json")).toMatchObject({
      ok: false,
      error: "offline",
    });
  });

  it("reports timeouts", async () => {
    fetchMock.mockImplementation(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () =>
            reject(init.signal?.reason)
          );
        })
    );
    expect(await loadSearchIndex("/x.json", { timeoutMs: 10 })).toMatchObject({
      ok: false,
      error: "timeout",
    });
  });
});
