import { TOPICS, tagTopics, type Topic } from "@/i18n/dictionaries/tags";

/**
 * Split a tag list into the topic groups of the Topics page.
 *
 * Groups keep the order of TOPICS and tags keep the order of the input.
 * A group without tags is left out, so a topic appears with its first post.
 * A tag that no topic claims lands in "other" instead of disappearing.
 */
export function groupTags<T extends { tag: string }>(
  tags: T[]
): { topic: Topic; tags: T[] }[] {
  const topicOf = new Map<string, Topic>(Object.entries(tagTopics));
  return TOPICS.map(topic => ({
    topic,
    tags: tags.filter(({ tag }) => (topicOf.get(tag) ?? "other") === topic),
  })).filter(group => group.tags.length > 0);
}
