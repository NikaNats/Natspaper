/**
 * UI Strings Dictionary for Internationalization (i18n)
 *
 * This file defines all hardcoded UI text that appears in components.
 * Each language should have complete translations for all keys.
 *
 * IMPORTANT: When adding new keys, add them to BOTH en and ka objects.
 * The type system will catch missing keys at compile time.
 */

export const ui = {
  en: {
    // Navigation
    "nav.posts": "Posts",
    "nav.tags": "Topics",
    "nav.about": "About",
    "nav.archives": "Archives",
    "nav.openMenu": "Open Menu",
    "nav.closeMenu": "Close Menu",
    "nav.toggleTheme": "Toggle light & dark theme",
    "nav.search": "Search",
    "nav.light": "Switch to light theme",
    "nav.dark": "Switch to dark theme",
    "search.title": "Search",
    "search.description":
      "Find an article by title, topic or any phrase from its text.",
    "search.label": "Search articles",
    "search.placeholder": "Type a word, e.g. async",
    "search.results": "{count} of {total} articles",
    "search.noResults": "No matches. Try a shorter phrase or a topic.",
    "search.close": "Close search",
    "search.hint": "↑ ↓ to move · Enter to open · Esc to close",
    "search.loading": "Loading…",
    "search.error":
      "Search couldn’t load. Check your connection and try again.",
    "search.retry": "Try again",
    "search.partial":
      "Full-text search is unavailable, so only titles and summaries are searched.",
    "nav.mainMenu": "Main Menu",
    "nav.home": "Home",
    "nav.skipToContent": "Skip to main content",

    // Footer
    "footer.copyright": "All rights reserved.",
    "footer.accessibility": "Accessibility",

    // Post
    "post.goBack": "Go back",
    "post.updatedOn": "Updated on",
    "post.updated": "Updated",
    "post.readingTime": "min read",
    "post.shareOn": "Share on",
    "post.shareThisPost": "Share this post:",
    "post.featured": "Featured",
    "post.englishOnly": "English only",
    "post.series": "Article Series",
    "post.seriesPartOf": "Part {current} of {total}",
    "post.seriesNext": "Next in series",
    "post.references": "References",
    "post.viewSource": "View Source",
    "post.doi": "DOI",
    "post.related": "Read next",
    "post.keyPoints": "Key points",
    "post.resume": "Continue where you left off",

    // Navigation helpers
    "nav.previousPost": "← Previous",
    "nav.nextPost": "Next →",
    "nav.previousArticle": "Previous Article",
    "nav.nextArticle": "Next Article",

    // Tag page
    "tags.allTags": "All Tags",
    "tags.postsWithTag": "Posts with tag",
    "tags.topics": "Topics",
    "topics.software": "Software Engineering",
    "topics.hardware": "Hardware",
    "topics.other": "Other",

    // Archives
    "archives.title": "Archives",
    "archives.byYear": "Posts by Year",

    // Pagination
    "pagination.previous": "← Previous",
    "pagination.next": "Next →",
    "pagination.prev": "Prev",
    "pagination.pageOf": "Page {current} of {total}",
    "pagination.previousPage": "Previous Page",
    "pagination.nextPage": "Next Page",

    // Comments
    "comments.discussion": "Discussion",

    // Hero / Index page
    "hero.featuredPosts": "Featured Posts",

    // Dates
    "date.format.short": "MMM D, YYYY",
    "date.format.long": "MMMM D, YYYY",

    // Accessibility
    "a11y.postTags": "Post tags",
    "a11y.tableOfContents": "Table of contents",
    "code.wrapLines": "Wrap long lines",
    "a11y.postNavigation": "Post Navigation",
    "a11y.breadcrumb": "Breadcrumb",
    "a11y.pagination": "Pagination",
    "a11y.seriesParts": "Series parts",
    "a11y.backToTop": "Back to top of page",
    "a11y.readPost": "Read post: {title}",
    "a11y.readFeaturedPost": "Read featured post: {title}",
    "a11y.languageNotice": "Language availability notice",
    "a11y.enlargeImage": "Enlarge image",
    "a11y.closeImage": "Close enlarged image",

    // Reading time
    "post.words": "words",

    // Table of contents
    "toc.onThisPage": "On this page",

    // Cards
    "post.readArticle": "Read article",

    // Back to top
    "nav.backToTop": "Back to top",

    // Series
    "post.seriesCurrent": "Current",

    // Language picker
    "nav.switchLanguage": "Switch to {language}",

    // Share links
    "share.via": "Share this post via {platform}",
    "share.on": "Share this post on {platform}",
    "share.viaEmail": "Share this post via email",

    // Translation fallback notice
    "post.fallbackTitle": "Article only available in English",
    "post.fallbackBody":
      "Site navigation remains in your selected language, but the body content is served in the original language.",
  },
  ka: {
    // Navigation - fully Georgian
    "nav.posts": "სტატიები",
    "nav.tags": "თემები",
    "nav.about": "ჩემ შესახებ",
    "nav.archives": "არქივი",
    "nav.openMenu": "მენიუს გახსნა",
    "nav.closeMenu": "მენიუს დახურვა",
    "nav.toggleTheme": "ღია და მუქი თემის გადართვა",
    "nav.search": "ძებნა",
    "nav.light": "ღია თემაზე გადასვლა",
    "nav.dark": "მუქ თემაზე გადასვლა",
    "search.title": "ძებნა",
    "search.description":
      "იპოვე სტატია სათაურით, თემით ან ტექსტში არსებული ნებისმიერი ფრაზით.",
    "search.label": "სტატიების ძებნა",
    "search.placeholder": "ჩაწერე სიტყვა, მაგ. consensus",
    "search.results": "{count} / {total} სტატია",
    "search.noResults":
      "სტატია ვერ მოიძებნა. სცადე უფრო მოკლე ფრაზა ან თემის სახელი.",
    "search.close": "ძებნის დახურვა",
    "search.hint": "↑ ↓ არჩევა · Enter გახსნა · Esc დახურვა",
    "search.loading": "იტვირთება…",
    "search.error": "ძებნა ვერ ჩაიტვირთა. შეამოწმე კავშირი და სცადე თავიდან.",
    "search.retry": "თავიდან ცდა",
    "search.partial":
      "სრულტექსტური ძებნა მიუწვდომელია, ამიტომ ვეძებთ მხოლოდ სათაურებსა და აღწერებში.",
    "nav.mainMenu": "მთავარი მენიუ",
    "nav.home": "მთავარი",
    "nav.skipToContent": "ძირითად კონტენტზე გადასვლა",

    // Footer
    "footer.copyright": "ყველა უფლება დაცულია.",
    "footer.accessibility": "ხელმისაწვდომობა",

    // Post
    "post.goBack": "უკან დაბრუნება",
    "post.updatedOn": "განახლებული",
    "post.updated": "განახლდა",
    "post.readingTime": "წთ კითხვა",
    "post.shareOn": "გაზიარება",
    "post.shareThisPost": "გააზიარე ეს სტატია:",
    "post.featured": "გამორჩეული",
    "post.englishOnly": "მხოლოდ ინგლისურად",
    "post.series": "სტატიების სერია",
    "post.seriesPartOf": "ნაწილი {current} / {total}-დან",
    "post.seriesNext": "შემდეგი სერიიდან",
    "post.references": "ლიტერატურა",
    "post.viewSource": "წყაროს ნახვა",
    "post.doi": "DOI",
    "post.related": "შემდეგი საკითხავი",
    "post.keyPoints": "მთავარი იდეები",
    "post.resume": "გააგრძელე იქიდან, სადაც გაჩერდი",

    // Navigation helpers
    "nav.previousPost": "← წინა",
    "nav.nextPost": "შემდეგი →",
    "nav.previousArticle": "წინა სტატია",
    "nav.nextArticle": "შემდეგი სტატია",

    // Tag page
    "tags.allTags": "ყველა თემა",
    "tags.postsWithTag": "სტატიები თემაზე",
    "tags.topics": "თემები",
    "topics.software": "პროგრამული ინჟინერია",
    "topics.hardware": "აპარატურა",
    "topics.other": "სხვა",

    // Archives
    "archives.title": "არქივი",
    "archives.byYear": "სტატიები წლების მიხედვით",

    // Pagination
    "pagination.previous": "← წინა",
    "pagination.next": "შემდეგი →",
    "pagination.prev": "წინა",
    "pagination.pageOf": "გვერდი {current} / {total}",
    "pagination.previousPage": "წინა გვერდი",
    "pagination.nextPage": "შემდეგი გვერდი",

    // Comments
    "comments.discussion": "განხილვა",

    // Hero / Index page
    "hero.featuredPosts": "გამორჩეული სტატიები",

    // Dates
    "date.format.short": "D MMM, YYYY",
    "date.format.long": "D MMMM, YYYY",

    // Accessibility
    "a11y.postTags": "სტატიის თემები",
    "a11y.tableOfContents": "სარჩევი",
    "code.wrapLines": "გრძელი ხაზების გადატანა",
    "a11y.postNavigation": "სტატიებში ნავიგაცია",
    "a11y.breadcrumb": "ნავიგაციის ბილიკი",
    "a11y.pagination": "გვერდებად დაყოფა",
    "a11y.seriesParts": "სერიის ნაწილები",
    "a11y.backToTop": "გვერდის თავში დაბრუნება",
    "a11y.readPost": "სტატიის წაკითხვა: {title}",
    "a11y.readFeaturedPost": "გამორჩეული სტატიის წაკითხვა: {title}",
    "a11y.languageNotice": "შეტყობინება ენის ხელმისაწვდომობის შესახებ",
    "a11y.enlargeImage": "სურათის გადიდება",
    "a11y.closeImage": "გადიდებული სურათის დახურვა",

    // Reading time
    "post.words": "სიტყვა",

    // Table of contents
    "toc.onThisPage": "ამ გვერდზე",

    // Cards
    "post.readArticle": "სტატიის წაკითხვა",

    // Back to top
    "nav.backToTop": "თავში დაბრუნება",

    // Series
    "post.seriesCurrent": "მიმდინარე",

    // Language picker
    "nav.switchLanguage": "ენის შეცვლა: {language}",

    // Share links
    "share.via": "გაზიარება {platform}-ით",
    "share.on": "გაზიარება {platform}-ზე",
    "share.viaEmail": "ელფოსტით გაზიარება",

    // Translation fallback notice
    "post.fallbackTitle": "სტატია მხოლოდ ინგლისურადაა.",
    "post.fallbackBody":
      "თქვენ იმყოფებით ქართულენოვან ინტერფეისში, თუმცა წინამდებარე პუბლიკაცია წარმოდგენილია ორიგინალ ენაზე.",
  },
} as const;

export type UIKey = keyof typeof ui.en;

/**
 * Type guard to ensure ka dictionary has all keys from en
 * This will cause a compile-time error if keys are missing
 */
type ValidateTranslations = {
  [K in UIKey]: (typeof ui.ka)[K] extends string ? true : never;
};

/**
 * Compile-time validation: This will error if `ka` is missing any keys from `en`.
 * The variable is exported to suppress "unused variable" warnings.
 */
export const _validateKa: ValidateTranslations = {} as ValidateTranslations;
