import { describe, expect, it } from "vitest";
import { groupTags } from "@/utils/post/groupTags";

const tags = (...names: string[]) => names.map(tag => ({ tag }));

describe("groupTags()", () => {
  it("groups tags in topic order and keeps their own order", () => {
    expect(groupTags(tags("repair", "dotnet", "laptops", "csharp"))).toEqual([
      { topic: "software", tags: tags("dotnet", "csharp") },
      { topic: "hardware", tags: tags("repair", "laptops") },
    ]);
  });

  it("leaves out a topic without posts", () => {
    expect(groupTags(tags("csharp")).map(g => g.topic)).toEqual(["software"]);
    expect(groupTags([])).toEqual([]);
  });

  it("keeps a tag that no topic claims", () => {
    expect(groupTags(tags("brand-new", "constructor"))).toEqual([
      { topic: "other", tags: tags("brand-new", "constructor") },
    ]);
  });
});
