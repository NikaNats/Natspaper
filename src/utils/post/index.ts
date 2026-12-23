// This file is the public API for the 'post' module.
// It provides a single, cohesive entry point for all post-related operations.

export { default as getPostsByTag } from "./getPostsByTag";
export { default as getSortedPosts } from "./getSortedPosts";
export { default as getUniqueTags } from "./getUniqueTags";
export { default as postFilter } from "./postFilter";
export {
  getAdjacentPosts,
  resolveOgImageUrl,
  generatePostStructuredData,
} from "./postHelpers";
export {
  calculateReadingTime,
  calculateReadingTimeFromWords,
  calculateAcademicReadingTime,
  formatReadingTime,
  getReadingTimeDisplay,
} from "./readingTime";
export type { CalibratedReadingTime } from "./readingTime";
export {
  getPostTitleTransitionName,
  getTagTransitionName,
  viewTransitionStyle,
} from "./getPostTitleTransitionName";
export { getPostSlug, getPostUrl, getPostLocale } from "./postUrl";
