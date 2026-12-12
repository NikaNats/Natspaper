import type { CollectionEntry } from "astro:content";

type GroupKey = string | number | symbol;

type GroupFunction<T> = (item: T, index?: number) => GroupKey;

const getPostsByGroupCondition = (
  posts: CollectionEntry<"blog">[],
  groupFunction: GroupFunction<CollectionEntry<"blog">>
) => {
  // Null-prototype record: on a plain {} the keys "__proto__"/"constructor"
  // resolve through the prototype chain, so `??=` never assigns and `.push`
  // throws. A null-prototype object makes every group key a plain own property.
  const result: Record<GroupKey, CollectionEntry<"blog">[]> = Object.create(
    null
  ) as Record<GroupKey, CollectionEntry<"blog">[]>;
  for (let i = 0; i < posts.length; i++) {
    const item = posts[i];
    if (item === undefined) continue; // Skip undefined items
    const groupKey = groupFunction(item, i);
    (result[groupKey] ??= []).push(item);
  }
  return result;
};

export default getPostsByGroupCondition;
