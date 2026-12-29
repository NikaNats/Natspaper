export const brand = {
  site: "NikaNats",
  colors: {
    ink: "#171717",
    paper: "#F5F3EE",
    slate: "#737780",
    accent: "#345D9D",
  },
  card: { width: 1200, height: 630, inset: 80 },
  en: {
    name: "Nika Natsvlishvili",
    role: "Software engineer",
    intro:
      "I explain how software systems work from first principles, in English and Georgian.",
    headline: "How software works, from first principles",
    topics: "Software systems",
  },
  ka: {
    name: "ნიკა ნაცვლიშვილი",
    role: "პროგრამული ინჟინერი",
    intro:
      "ქართულად და ინგლისურად ვხსნი, რა პრინციპებით მუშაობს პროგრამული სისტემები.",
    headline: "როგორ მუშაობს პროგრამული სისტემები?",
    topics: "პროგრამული სისტემები",
  },
};

export function descriptionFor(locale) {
  const { role, intro } = brand[locale];
  return `${role}. ${intro}`;
}

export const cardPath = locale => `/${locale}/og.png`;

// NN 11. The outer terminals stay square. Both diagonals share a stem.
export const nnPath =
  "M0 216V44C0 3 53 -18 82 20L146 108V12C146 4 154 0 168 0C186 0 198 7 210 23L280 113V0H336V181C336 221 294 229 270 195L198 100V204C198 212 189 216 176 216C159 216 147 210 135 194L60 94V216Z";
const smallPath =
  "M0 10V2Q0 0 1.6 0Q2.5 0 3.2 1L6 5V.6Q6 0 7 0Q8 0 8.7 1L12 5.5V0H14V8Q14 10 12.5 10Q11.6 10 11 9L8 5V9.4Q8 10 7 10Q6 10 5.3 9L2 4.5V10Z";

export function monogram({ adaptive = false, compact = false } = {}) {
  const { ink, paper } = brand.colors;
  const view = compact ? "-1 -3 16 16" : "-48 -108 432 432";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view}" width="512" height="512">
  ${adaptive ? `<style>@media (prefers-color-scheme:dark){rect{fill:${paper}}path{fill:${ink}}}</style>` : ""}
  <rect x="-512" y="-512" width="1024" height="1024" fill="${ink}"/>
  <path fill="${paper}" d="${compact ? smallPath : nnPath}"/>
</svg>`;
}
