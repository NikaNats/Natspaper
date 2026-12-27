/**
 * Tag Translation System - Hybrid Approach
 *
 * URLs remain unified in English (e.g., /en/tags/web-development and /ka/tags/web-development)
 * Display text is translated per language
 */

export const tagTranslations = {
  en: {
    "system-design": "System Design",
    architecture: "Architecture",
    scalability: "Scalability",
    algorithms: "Algorithms",
    "async-await": "Async/Await",
    "compiler-design": "Compiler Design",
    consensus: "Consensus",
    csharp: "C#",
    databases: "Databases",
    "distributed-systems": "Distributed Systems",
    dotnet: ".NET",
    hardware: "Hardware",
    internals: "Internals",
    laptops: "Laptops",
    repair: "Repair",
    "thermal-management": "Thermal Management",
    docs: "docs",
  },
  ka: {
    "system-design": "სისტემების დიზაინი",
    architecture: "არქიტექტურა",
    scalability: "მასშტაბირებადობა",
    algorithms: "ალგორითმები",
    "async-await": "Async/Await",
    "compiler-design": "კომპილატორის დიზაინი",
    consensus: "კონსენსუსი",
    csharp: "C#",
    databases: "მონაცემთა ბაზები",
    "distributed-systems": "განაწილებული სისტემები",
    dotnet: ".NET",
    hardware: "აპარატურა",
    internals: "შიდა მექანიზმები",
    laptops: "ლეპტოპები",
    repair: "შეკეთება",
    "thermal-management": "გაგრილება",
    docs: "დოკუმენტაცია",
  },
} as const;

/** Groups of the Topics page, in display order. Labels: `topics.*` in ui.ts. */
export const TOPICS = ["software", "hardware", "other"] as const;
export type Topic = (typeof TOPICS)[number];

/** The group of every known tag; a new tag does not compile without one. */
export const tagTopics: Record<keyof typeof tagTranslations.en, Topic> = {
  "system-design": "software",
  architecture: "software",
  scalability: "software",
  algorithms: "software",
  "async-await": "software",
  "compiler-design": "software",
  consensus: "software",
  csharp: "software",
  databases: "software",
  "distributed-systems": "software",
  dotnet: "software",
  internals: "software",
  hardware: "hardware",
  laptops: "hardware",
  repair: "hardware",
  "thermal-management": "hardware",
  docs: "other",
};
