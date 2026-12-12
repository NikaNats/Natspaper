export { NAVIGATION as navLinks } from "@/config";

export function isActive(
  currentPath: string,
  linkPath: string,
  locale: string
): boolean {
  // Remove trailing slash from current pathname if exists
  const normalizedCurrentPath =
    currentPath.endsWith("/") && currentPath !== "/"
      ? currentPath.slice(0, -1)
      : currentPath;

  const currentPathArray = normalizedCurrentPath
    .split("/")
    .filter((p: string) => p.trim());
  const pathArray = linkPath.split("/").filter((p: string) => p.trim());

  // Compare paths, accounting for language prefix
  // For example: /en/posts should match /posts
  const currentPagePath = currentPathArray.slice(1); // Remove language code
  const checkPagePath = pathArray.slice(0); // The path to check

  if (
    currentPagePath.length === 0 &&
    checkPagePath.length === 1 &&
    checkPagePath[0] === "posts"
  ) {
    // Homepage (after language code) against /posts link
    return false;
  }

  // The first-segment clause must also require the path locale to match the
  // requested locale — otherwise "/ka/posts" highlights the "en" menu entry
  // whenever the two locales ever diverge.
  return (
    normalizedCurrentPath === `/${locale}${linkPath}` ||
    normalizedCurrentPath === `/${locale}${linkPath}/` ||
    (currentPathArray[0] === locale && currentPagePath[0] === checkPagePath[0])
  );
}
