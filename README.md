<div align="center">

# NatsPaper

**A bilingual, research-grade writing platform built with Astro and TypeScript.**

Essays on software architecture, physics, philosophy and cognition, published as fast,
accessible, statically generated pages.

[**Read the site →**](https://natspaper.vercel.app/)

[![CI](https://github.com/NikaNats/Natspaper/actions/workflows/ci.yml/badge.svg)](https://github.com/NikaNats/Natspaper/actions/workflows/ci.yml)
[![Deploy](https://github.com/NikaNats/Natspaper/actions/workflows/cd-deploy.yml/badge.svg)](https://github.com/NikaNats/Natspaper/actions/workflows/cd-deploy.yml)
[![Node.js](https://img.shields.io/badge/Node.js-26_LTS-5FA04E?logo=nodedotjs&logoColor=white)](./.nvmrc)
[![Astro](https://img.shields.io/badge/Astro-7-BC52EE?logo=astro&logoColor=white)](https://astro.build/)
[![TypeScript](https://img.shields.io/badge/TypeScript-6_strict-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-green)](./LICENSE)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./.github/assets/screenshot-home-dark.webp">
  <img alt="The NatsPaper home page: author introduction, social links and a list of selected writing." src="./.github/assets/screenshot-home-light.webp" width="880">
</picture>

</div>

## Contents

- [Highlights](#highlights)
- [Tech stack](#tech-stack)
- [Quick start](#quick-start)
- [Configuration](#configuration)
- [Writing a post](#writing-a-post)
- [Scripts](#scripts)
- [Project structure](#project-structure)
- [Quality gates](#quality-gates)
- [Deployment](#deployment)
- [AI-assisted development](#ai-assisted-development)
- [Contributing](#contributing)
- [Security](#security)
- [License](#license)

## Highlights

**Reading experience**

- **Bilingual by design.** English and Georgian (`/en/…`, `/ka/…`) with BCP 47 locale tags. A Georgian
  reader who opens an English-only post sees it with a clear notice instead of a 404.
- **Academic tooling.** Server-rendered KaTeX math (MathML validated at build time), numbered references
  with DOIs, TL;DR key points, article series, callouts, figure captions and a sticky table of contents.
- **Code that reads well.** [Expressive Code](https://expressive-code.com/) blocks with file titles,
  line numbers, collapsible sections and a print stylesheet.
- **Instant search** over a prebuilt, per-locale JSON index, plus RSS and Atom feeds for every language.
- **Light and dark themes** with no flash on load, respecting `prefers-color-scheme`.

**Engineering**

- **Static output, zero runtime.** Plain HTML and CSS served from the edge. JavaScript ships only where
  a feature needs it.
- **Design tokens as source of truth.** Colours, type and spacing live in a
  [DTCG 2025.10](https://www.designtokens.org/) file (`tokens/design-tokens.tokens.json`), compiled to CSS
  custom properties and Tailwind utilities.
- **Accessibility is tested, not assumed.** Every light/dark colour pair is audited against
  [APCA](https://git.apcacontrast.com/) contrast targets, and Playwright runs axe-core checks on real pages.
- **Hardened headers.** A hash-based Content Security Policy with no `unsafe-inline` scripts, regenerated on
  every build, plus HSTS and frame protection. See [SECURITY.md](./SECURITY.md).
- **Type-safe content.** Zod schemas validate every post's frontmatter, so a broken post fails the build
  instead of the page.
- **Automatic social cards.** Open Graph images rendered per post with Satori and Resvg behind a
  concurrency limiter, so large builds don't run out of memory.
- **Privacy-friendly analytics.** Vercel Web Analytics and Speed Insights: no cookies, no consent banner.

## Tech stack

| Layer     | Choice                                                                                                                           |
| :-------- | :------------------------------------------------------------------------------------------------------------------------------- |
| Framework | [Astro 7](https://astro.build/) (static output, content collections)                                                             |
| Language  | [TypeScript 6](https://www.typescriptlang.org/) in strict mode                                                                   |
| Styling   | [Tailwind CSS 4](https://tailwindcss.com/) driven by DTCG design tokens                                                          |
| Content   | Markdown/MDX, [remark-math](https://github.com/remarkjs/remark-math) + [KaTeX](https://katex.org/), custom remark/rehype plugins |
| Code      | [Expressive Code](https://expressive-code.com/)                                                                                  |
| OG images | [Satori](https://github.com/vercel/satori) + [Resvg](https://github.com/yisibl/resvg-js)                                         |
| Comments  | [Giscus](https://giscus.app/) (GitHub Discussions), optional                                                                     |
| Testing   | [Vitest](https://vitest.dev/), Astro Container API, [Playwright](https://playwright.dev/) + axe-core                             |
| Quality   | ESLint, Stylelint, Prettier, Husky + lint-staged, SonarQube Cloud, Dependabot                                                    |
| Hosting   | [Vercel](https://vercel.com/) with Web Analytics and Speed Insights                                                              |

## Quick start

**Requirements:** Node.js 26 (pinned in [`.nvmrc`](./.nvmrc)) and pnpm 12 (pinned in `package.json`,
installed for you by Corepack).

```bash
git clone https://github.com/NikaNats/Natspaper.git
cd Natspaper

nvm use            # or fnm use / volta, anything that reads .nvmrc
corepack enable    # provides the exact pnpm version
pnpm install

pnpm dev           # http://localhost:4321
```

> [!TIP]
> No environment file is needed to run the site locally. Every variable has a safe default.

## Configuration

Site identity, navigation, socials and feature flags live in one typed file:
[`src/config.ts`](./src/config.ts). Toggle features such as dark mode, archives, dynamic OG images or the
"edit this page" link from the `FEATURES` object.

Environment variables are declared and validated at build time by Astro's native `astro:env` schema in
[`config/env.ts`](./config/env.ts). Copy
[`.env.example`](./.env.example) to `.env.local` to override them.

| Variable                           | Purpose                                               | Default                        |
| :--------------------------------- | :---------------------------------------------------- | :----------------------------- |
| `SITE_WEBSITE`                     | Production URL for canonical links, sitemap and feeds | `https://natspaper.vercel.app` |
| `PUBLIC_GOOGLE_SITE_VERIFICATION`  | Google Search Console verification token              | unset                          |
| `PUBLIC_GISCUS_REPO`               | Repository for Giscus comments (`owner/repo`)         | unset (comments off)           |
| `PUBLIC_GISCUS_REPO_ID`            | Giscus repository id                                  | unset                          |
| `PUBLIC_GISCUS_CATEGORY`           | Discussions category name                             | unset                          |
| `PUBLIC_GISCUS_CATEGORY_ID`        | Discussions category id                               | unset                          |
| `BUILD_VERSION`, `BUILD_TIMESTAMP` | Optional build metadata                               | unset                          |

## Writing a post

Posts live in `src/content/blog/<locale>/`. The file name becomes the slug, and a post with the same file
name in both locales is treated as a translation.

```markdown
---
title: "System Design Series - Part 1: Fundamentals"
description: "The core vocabulary of system design: requirements, estimation, latency and throughput."
summary: "The words you need before you draw the first box." # optional, for post lists; max 85 characters, 70 in Georgian
pubDatetime: 2025-01-11T10:00:00.000Z
modDatetime: 2026-11-09T00:00:00.000Z # optional
tags: [system-design, architecture]
featured: true # optional, shows the post on the home page
draft: false # optional
tldr: # optional, 1 to 4 key points
  - Requirements come before architecture.
series: # optional
  id: system-design
  order: 1
  title: "System Design Fundamentals"
references: # optional, cited in text by id
  - id: kleppmann2017
    title: "Designing Data-Intensive Applications"
    author: "Kleppmann, M."
    year: 2017
---

Inline math like $E = mc^2$ and display math with `$$ … $$` are rendered at build time.
```

The full schema, with every constraint, is in [`src/content.config.ts`](./src/content.config.ts). Drafts are
never published (run `SHOW_DRAFTS=true pnpm dev` to preview them), and a post with a future `pubDatetime` stays out of production builds until that time.

## Scripts

| Command               | What it does                                                          |
| :-------------------- | :-------------------------------------------------------------------- |
| `pnpm dev`            | Compile tokens and start the dev server with hot reload               |
| `pnpm build`          | Type-check, build, regenerate CSP hashes and verify the output        |
| `pnpm preview`        | Serve the production build locally                                    |
| `pnpm lint`           | ESLint and Stylelint                                                  |
| `pnpm format`         | Format with Prettier (`format:check` to verify only)                  |
| `pnpm test:run`       | Unit and integration tests (Vitest)                                   |
| `pnpm test:coverage`  | The same, with the 80% coverage threshold enforced                    |
| `pnpm test:component` | Astro component tests via the Container API                           |
| `pnpm test:e2e`       | Playwright end-to-end and accessibility tests                         |
| `pnpm test:all`       | APCA audit, unit, component and E2E tests                             |
| `pnpm audit:apca`     | Check design-token colour pairs against APCA contrast targets         |
| `pnpm build:tokens`   | Compile `tokens/design-tokens.tokens.json` into CSS custom properties |
| `pnpm security:audit` | Fail on high-severity dependency advisories                           |

## Project structure

```text
.
├── config/                  # Astro integrations, Vite and env config
├── scripts/                 # Token compiler, APCA audit, CSP hash generator, build verifier
├── tokens/                  # DTCG design tokens (source of truth for the visual system)
├── public/                  # Static assets served as-is
├── src/
│   ├── config.ts            # Site identity, feature flags, socials, navigation
│   ├── content.config.ts    # Zod schema for posts
│   ├── content/blog/{en,ka} # Posts, one folder per locale
│   ├── components/
│   │   ├── ui/              # Presentational building blocks
│   │   ├── layout/          # Header, footer, navigation
│   │   ├── post/            # Article parts: TOC, series, references, reading time
│   │   └── features/        # Stateful features: search, theme, comments, SEO, analytics
│   ├── layouts/             # Page shells
│   ├── pages/[locale]/      # Locale-aware routes, feeds and search index
│   ├── lib/                 # Custom remark/rehype plugins
│   ├── i18n/                # Locale config and dictionaries
│   ├── integrations/        # Build-time checks (MathML, dist finalisation)
│   ├── styles/              # Global CSS and generated token layer
│   └── utils/               # Post repository, OG images, RSS, SEO, i18n helpers
└── tests/
    ├── unit/ integration/   # Vitest
    ├── component/           # Astro Container API
    └── e2e/ e2e-browser/    # Playwright
```

Design decisions and extension points are documented in [ARCHITECTURE.md](./ARCHITECTURE.md).

## Quality gates

Every pull request runs [CI](./.github/workflows/ci.yml); merges to `master` deploy only after the same
checks pass again.

| Gate               | Checks                                                                  |
| :----------------- | :---------------------------------------------------------------------- |
| Static analysis    | ESLint, Stylelint, Prettier, `astro check`                              |
| Unit & integration | Vitest with an enforced 80% coverage threshold                          |
| Components         | Astro Container API rendering tests                                     |
| End to end         | Playwright journeys: navigation, i18n, dark mode, mobile menu, axe-core |
| Build              | Production build, fresh CSP hashes, artifact verification, bundle size  |
| Supply chain       | `pnpm audit`, SHA-pinned GitHub Actions kept current by Dependabot      |
| Code quality       | SonarQube Cloud analysis and quality gate                               |

Pre-commit hooks (Husky + lint-staged) lint and format staged files before they reach CI.

## Deployment

The site deploys to Vercel through GitHub Actions:

- **Pull requests** get a preview deployment ([`preview.yml`](./.github/workflows/preview.yml)).
- **Pushes to `master`** deploy to production after verification ([`cd-deploy.yml`](./.github/workflows/cd-deploy.yml)).

The workflows need these repository secrets: `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`, and
`SONARCLOUD_TOKEN` for code analysis. Set `SITE_WEBSITE` in the Vercel project if you deploy under your own
domain. Step-by-step instructions are in [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md).

## AI-assisted development

The repository ships context for coding agents so their changes follow the project's conventions:

- [`.github/copilot-instructions.md`](./.github/copilot-instructions.md): project overview and ground rules.
- [`.github/instructions/`](./.github/instructions/): scoped rules for Astro, TypeScript, CSS and tests.
- [`.github/skills/`](./.github/skills/): repeatable workflows such as adding a post, a component or a
  feature, fixing a bug, reviewing a PR and running an SEO audit.

## Contributing

Issues and pull requests are welcome. Before opening a PR:

1. Branch from `master`.
2. Run `pnpm lint`, `pnpm test:run` and `pnpm build` locally.
3. Keep commits focused and describe the user-visible change in the PR.

## Security

Please report vulnerabilities privately through
[GitHub Security Advisories](https://github.com/NikaNats/Natspaper/security/advisories/new) rather than a
public issue. The security model is described in [SECURITY.md](./SECURITY.md).

## Acknowledgements

Inspired by [Hugo PaperMod](https://github.com/adityatelange/hugo-PaperMod) and
[AstroPaper](https://github.com/satnaing/astro-paper).

## License

Code is released under the [MIT License](./LICENSE).
