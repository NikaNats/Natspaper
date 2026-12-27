import { describe, it, expect } from "vitest";
import {
  MAX_TERMS,
  normalizeText,
  normalizeWithMap,
  tokenizeQuery,
} from "@/utils/search/normalize";

describe("normalizeText", () => {
  it("folds case and accents", () => {
    expect(normalizeText("Résumé ÀÉÎ")).toBe("resume aei");
  });

  it("leaves Georgian Mkhedruli unchanged", () => {
    expect(normalizeText("ალგორითმი")).toBe("ალგორითმი");
  });

  it("folds Georgian Mtavruli capitals to Mkhedruli", () => {
    expect(normalizeText("ᲐᲚᲒᲝᲠᲘᲗᲛᲘ")).toBe("ალგორითმი");
  });
});

describe("normalizeWithMap", () => {
  it("maps every normalized unit back to its original character", () => {
    const { text, map } = normalizeWithMap("Café ok");
    expect(text).toBe("cafe ok");
    expect(map).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  it("handles expansions (ligatures) and astral characters", () => {
    const { text, map } = normalizeWithMap("ﬁ😀x");
    expect(text).toBe("fi😀x");
    // "ﬁ" → "fi" (both from 0), emoji is two UTF-16 units from offset 1.
    expect(map).toEqual([0, 0, 1, 1, 3]);
  });
});

describe("tokenizeQuery", () => {
  it("splits on whitespace, normalizes and de-duplicates", () => {
    expect(tokenizeQuery("  Async   AWAIT async ")).toEqual(["async", "await"]);
  });

  it("keeps symbols inside terms", () => {
    expect(tokenizeQuery("c# async/await")).toEqual(["c#", "async/await"]);
  });

  it("returns nothing for a blank query", () => {
    expect(tokenizeQuery("   ")).toEqual([]);
  });

  it("caps the number of terms", () => {
    const query = Array.from({ length: 30 }, (_, i) => `t${i}`).join(" ");
    expect(tokenizeQuery(query)).toHaveLength(MAX_TERMS);
  });

  it("ignores text beyond the maximum query length", () => {
    expect(tokenizeQuery(`${"a".repeat(200)} tail`)).toEqual(["a".repeat(200)]);
  });
});
