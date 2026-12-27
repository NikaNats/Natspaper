/**
 * Loads and validates /{locale}/search-index.json in the browser.
 *
 * Never throws: the result says what went wrong, so the UI can tell the
 * reader "search is unavailable, retry" instead of a misleading "no
 * matches". Successful loads are cached per URL for the life of the page
 * (including client-side navigations); failures are not cached, so the next
 * attempt really retries.
 */
import { prepareEntries, type PreparedEntry } from "./engine";
import { SEARCH_INDEX_VERSION, type SearchIndexEntry } from "./types";

export type SearchLoadError =
  "offline" | "network" | "timeout" | "http" | "invalid";

export type SearchLoadResult =
  | { ok: true; items: PreparedEntry[] }
  | { ok: false; error: SearchLoadError; detail?: string };

export const LOAD_TIMEOUT_MS = 10_000;

const FIELDS = ["t", "d", "k", "b", "u", "p", "l"] as const;

function isEntry(value: unknown): value is SearchIndexEntry {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    FIELDS.every(field => typeof record[field] === "string") &&
    (record["u"] as string).startsWith("/")
  );
}

/**
 * Validates parsed JSON. Malformed entries are dropped rather than failing
 * the whole index; a wrong version or a non-array is an error.
 */
export function parseSearchIndex(data: unknown): SearchIndexEntry[] | null {
  if (typeof data !== "object" || data === null) return null;
  const file = data as { v?: unknown; entries?: unknown };
  if (file.v !== SEARCH_INDEX_VERSION || !Array.isArray(file.entries))
    return null;
  return file.entries.filter(isEntry);
}

function timeoutSignal(ms: number, signal?: AbortSignal): AbortSignal {
  const timeout = AbortSignal.timeout(ms);
  return signal && "any" in AbortSignal
    ? AbortSignal.any([signal, timeout])
    : timeout;
}

const cache = new Map<string, PreparedEntry[]>();

export async function loadSearchIndex(
  url: string,
  {
    signal,
    timeoutMs = LOAD_TIMEOUT_MS,
  }: { signal?: AbortSignal; timeoutMs?: number } = {}
): Promise<SearchLoadResult> {
  const cached = cache.get(url);
  if (cached) return { ok: true, items: cached };

  let response: Response;
  try {
    response = await fetch(url, {
      signal: timeoutSignal(timeoutMs, signal),
      headers: { Accept: "application/json" },
    });
  } catch (error) {
    const name = (error as { name?: string } | null)?.name;
    if (name === "TimeoutError") return { ok: false, error: "timeout" };
    if (typeof navigator !== "undefined" && navigator.onLine === false)
      return { ok: false, error: "offline" };
    return { ok: false, error: "network", detail: String(error) };
  }

  if (!response.ok)
    return { ok: false, error: "http", detail: String(response.status) };

  let data: unknown;
  try {
    data = await response.json();
  } catch (error) {
    const name = (error as { name?: string } | null)?.name;
    if (name === "TimeoutError") return { ok: false, error: "timeout" };
    return { ok: false, error: "invalid", detail: "JSON parse error" };
  }

  const entries = parseSearchIndex(data);
  if (!entries) return { ok: false, error: "invalid", detail: "shape" };

  const items = prepareEntries(entries);
  cache.set(url, items);
  return { ok: true, items };
}

/** Test hook: forget cached indexes. */
export function clearSearchIndexCache(): void {
  cache.clear();
}
