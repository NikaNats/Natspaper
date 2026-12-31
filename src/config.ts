import { brand, cardPath, descriptionFor } from "./brand.mjs";
import type {
  SiteConfig,
  FeaturesConfig,
  SocialLink,
  GiscusConfig,
  NavigationItem,
} from "./types";
import { SCHEDULED_POST_MARGIN_MS } from "./utils/post/schedule";

/**
 * MASTER CONFIGURATION
 * --------------------------------------------------------
 * This is the single source of truth for your website.
 * Edit this file to customize your blog's identity, features, and behavior.
 */

// 1. Site Identity & Metadata
export const SITE: SiteConfig = {
  website: "https://natspaper.vercel.app/", // Your production URL
  title: brand.site,
  desc: descriptionFor("en"),
  author: brand.en.name,
  profile: "https://www.linkedin.com/in/nika-natsvlishvili/",

  // Localization Settings
  lang: "en", // Default language for HTML tag
  dir: "ltr", // Text direction: 'ltr' | 'rtl'
  timezone: "Asia/Tbilisi", // For scheduling and date formatting

  // Assets
  ogImage: cardPath("en").slice(1),
};

// CONFIG VALIDATION: Ensure timezone is valid to prevent build crashes in Intl date formatting
try {
  Intl.DateTimeFormat(undefined, { timeZone: SITE.timezone });
} catch {
  throw new Error(
    `❌ Invalid timezone configuration: "${SITE.timezone}".\n` +
      `Please check 'timezone' in src/config.ts. It must be a valid IANA timezone string (e.g., "America/New_York", "Asia/Tbilisi").`
  );
}

// 2. Feature Flags & Behavior
export const FEATURES: FeaturesConfig = {
  // UI/UX Toggles
  lightAndDarkMode: true,
  showBackButton: true,
  showArchives: true,
  showAccessibilityStatement: false,
  showAbout: false, // Work in progress: dev server only until this is true
  scrollSmooth: true,

  // Content & Navigation
  postPerPage: 4,
  postPerIndex: 4,
  rssLimit: 50,

  // Advanced Logic
  scheduledPostMargin: SCHEDULED_POST_MARGIN_MS, // 15 min: posts go live slightly early so the deploy lands on time
  readingTimeWPM: 200, // Words Per Minute calculation
  backToTopThreshold: 0.3, // Scroll % to show button
  dynamicOgImage: true, // Generate social cards automatically

  // robots.txt policy for AI *training* crawlers (GPTBot, ClaudeBot,
  // Google-Extended, ...). AI search engines and assistant fetches are always
  // allowed, so posts can be cited with a link. "disallow" opts out of
  // training without leaving AI search.
  aiTraining: "allow",

  // Edit Link (bottom of posts)
  editPost: {
    enabled: false,
    url: "https://github.com/NikaNats/Natspaper/edit/main/",
    text: "Edit this page",
  },
};

// 3. Social Media Links
// These will appear in the footer and bio sections
export const SOCIALS: SocialLink[] = [
  {
    name: "GitHub",
    href: "https://github.com/NikaNats",
    icon: "IconGitHub", // ID matches filename in src/assets/icons/
    active: true,
  },
  {
    name: "LinkedIn",
    href: "https://www.linkedin.com/in/nika-natsvlishvili/",
    icon: "IconLinkedin",
    active: true,
  },
  {
    name: "Twitter",
    href: "https://x.com/NNats8",
    icon: "IconBrandX",
    active: true,
  },
  {
    name: "Mail",
    href: "mailto:nika.nacvlishvili1@gmail.com",
    icon: "IconMail",
    active: true,
  },
  {
    name: "RSS",
    href: "/rss.xml",
    icon: "IconRss",
    active: true,
  },
];

// 4. Navigation Menu
// Configures the main header menu
export const NAVIGATION: NavigationItem[] = [
  { href: "/posts", text: "nav.posts" },
  { href: "/tags", text: "nav.tags" },
  // Archives is out of the menu while there are few posts: it would repeat
  // the posts list. The page still builds at /archives; put this line back
  // to show it in the menu again.
  // { href: "/archives", text: "nav.archives" },
];

// 5. Giscus Comments Configuration
// Get your values from https://giscus.app/
export const GISCUS: GiscusConfig = {
  enabled: true,
  // Default to empty string so Boolean() checks fail gracefully if env is missing
  repo: import.meta.env.PUBLIC_GISCUS_REPO || "",
  repoId: import.meta.env.PUBLIC_GISCUS_REPO_ID || "",
  category: import.meta.env.PUBLIC_GISCUS_CATEGORY || "",
  categoryId: import.meta.env.PUBLIC_GISCUS_CATEGORY_ID || "",
  mapping: "pathname",
  reactionsEnabled: true,
  emitMetadata: false,
  inputPosition: "top",
  lang: "en",
  loading: "lazy",
};

/** True only when Giscus is enabled AND every required env value is set. */
export const isGiscusConfigured =
  GISCUS.enabled && !!GISCUS.repo && !!GISCUS.repoId && !!GISCUS.categoryId;
