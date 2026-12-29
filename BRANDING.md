# NikaNats

Use **NikaNats** as the personal brand in the header and on sharing cards. Credit **Nika Natsvlishvili** or **ნიკა ნაცვლიშვილი** on the homepage, articles and cards. Keep the same spelling as the GitHub handle.

## Profile copy

Keep the personal portrait as the profile photo. Use the headers in social/ with either background. GitHub uses the README image. The NN square is a spare brand asset.

### LinkedIn

Software engineer · C# and .NET · პროგრამული ინჟინერი

I write about software systems in English and Georgian. I use working examples to explain how code runs, from a single thread to a distributed system.

ქართულად და ინგლისურად ვწერ პროგრამულ სისტემებზე. პრაქტიკული მაგალითებით ვხსნი, როგორ მუშაობს კოდი ერთი ნაკადიდან განაწილებულ სისტემამდე.

### GitHub

Software engineer · C# and .NET · I write about software systems in English and Georgian. ქართულად და ინგლისურად ვწერ პროგრამულ სისტემებზე.

### X

Software engineer. I write about how software works. პროგრამული ინჟინერი. ვწერ იმაზე, როგორ მუშაობს პროგრამული სისტემები.

### Facebook

Software engineer · პროგრამული ინჟინერი · NikaNats · EN / KA

## NN 11

Allow at least a quarter of the symbol height on each side. Use ink on ivory and ivory on ink. Preserve the original proportions. Use the compact icon at 16–48 px. Keep the square icon background opaque. For the horizontal lockup use the transparent NikaNats files.

The OG cards use warm ivory on ink with light bronze (#D2B796) for supporting text. Article images are generated at 1200 × 630 in both locales. Keep blue for technical diagrams.

Run pnpm build followed by node scripts/export-brand.mjs to regenerate the local NikaNats-11 folder.

## Editorial checklist

- Start with a concrete question. For example, what happens to the thread when C# reaches an incomplete await?
- Explain the smallest model that answers it. Show a trace, working example or measurement and identify where the model breaks down.
- Write in the first person for experiments. Document the setup, cite sources and say what changed if an assumption proved wrong.
- Name the mechanism in the title. Preserve published URLs when editing headlines.
- Aim to publish both languages together. Label English-only links clearly. Link translations only when both versions exist.
- Keep the featured selection focused on async/await, consensus and system design until new work better illustrates the approach.

## Visual identity

- Use [the horizontal logo](public/nikanats.svg) for publication credits. The lettering is outlined so the file works without installed fonts. Leave at least one quarter of the mark's height clear on each side. Below 160 px wide, use [the NN monogram](public/nn.svg). In navigation, keep the adjacent name as live text.
- Use Inter for interface labels and Source Serif 4 for Latin editorial display on cards. Use Noto Sans Georgian for Georgian card titles. Keep Georgian headline tracking natural with room between lines. Check mixed strings such as C# and .NET at 375 px.
- Static artwork uses ink #171717 on paper #F5F3EE. Use blue #345D9D for emphasis. The site has separate accessible light and dark theme tokens in `tokens/design-tokens.tokens.json`.
- Draw diagrams on a 720 × 240 canvas with 24 units of padding. Use 30-unit labels and 3-unit connectors. A solid border groups the active quorum. A dashed border groups isolated nodes. Repeat counts in text and describe the conclusion in localized alt text. See [the Raft example](public/raft-partition.svg).
- Edit [the artwork source](scripts/brand-art.mjs) and run `pnpm build:brand` to regenerate the SVGs. Keep the current portrait until a replacement is approved.

## Proposed domain and contact

The live site is `https://nikanats.vercel.app`.

Proposed domain and mailbox are `nikanats.com` and `hello@nikanats.com`. Availability, pricing and ownership are unverified. Keep the current address until the chosen mailbox can send and receive test messages. Update the mail link in `src/config.ts` and inspect both feeds after the change.

## Verification and release order

1. Edit the shared brand settings, then run `pnpm build` and `pnpm exec vitest run`. Check both homepages, About pages and sharing cards at mobile and desktop sizes.
2. When publication is approved, confirm the preferred domain and ownership. If changing hosts, configure DNS and HTTPS, update the site URL and test redirects preserving article paths.
3. Check live canonicals, language links, sitemap, feeds and social images. Inspect a homepage and article in each language using LinkedIn Post Inspector.
4. Update profile links and bios after the destination is stable. Check handle availability before considering any account rename.
5. Record a baseline for branded queries in Search Console. Review impressions, clicks and average position after three months alongside new bilingual articles and any available RSS readership data.
