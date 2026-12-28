# D26 Orizuru: Design Spec

> **Note (Dec 2026):** the name Orizuru is no longer used on the site, and the hanko seal is gone. The logo is now the black-and-white paper crane in `docs/logo-guide.png`. The colours, type and layout rules below still apply. Where this file and CLAUDE.md differ, CLAUDE.md wins.

Design brief for the Saravana Perumal R portfolio, direction **D26 (Orizuru, Jar Sunshine Bright, Hina Mincho)**. Hand this to whoever builds the site. It describes the look, the tokens, the page structure and the rules. The content facts come from the project CLAUDE.md, not from this file.

## 1. Concept

A personal portfolio told through the paper crane and its story: the saying that folding a thousand paper cranes grants a wish, and Sadako Sasaki, the girl in Hiroshima who folded cranes in hospital in 1955. Every section keeps to that theme. Learning AI is one fold at a time, and a thousand small folds make a crane.

Visual language is Japanese print design: washi paper, ink, a sun disc, a brushed enso ring, a hanko seal, vertical kanji labels and a faint seigaiha wave pattern. The palette is taken from a jar of coloured origami cranes: sunshine yellow, amber, orange and coral, with deep brown ink.

## 2. Colour tokens

| Token | Hex | Used for |
| --- | --- | --- |
| paper | `#FFFCF0` | Page background, text on dark bands, button text |
| paper-2 | `#FFEE9E` | Alternate section background ("How can I help you?") |
| sumi | `#2E2210` | Headings, contact band, enso ring |
| ai (band) | `#8A4B0F` | Story band, primary button, large kanji labels |
| accent | `#B35A00` | Eyebrow text, stat numbers and borders, hanko seal, timeline dots |
| tint | `#FFD24D` | Numerals and small labels on the dark bands |
| soft | `#FFF3CC` | Paragraph text on the dark bands |
| rule | `#F0D27A` | Dividers |
| body | `#3C2E18` | Body text |
| sun disc | `#FFC82E` | Disc behind the hero crane |
| footer | `#3F4650` | Footer background, text `#FFFCF0` |

Hero crane fills: near wing `#FF9F1C`, far wing `#FFD966`, body and neck `#FF7A2F`, beak tip `#8A4B0F`, tail `#FF5D3A`.

Contrast notes (checked by calculation, not by tool): accent `#B35A00` on paper is about 4.7 to 1. Paper on `#8A4B0F` is above 6 to 1. Do not use the sun yellow or tint as text on the light page, they are too pale. Re-check with a contrast tool in the build.

## 3. Typography

| Role | Font | Notes |
| --- | --- | --- |
| Headings, kanji labels, numerals | **Hina Mincho** | One weight only (400). Set `font-weight: 400` and `font-synthesis: none` so browsers do not fake a bold. |
| Body, buttons, nav | **Noto Sans JP** | 400, 500, 700. |

Google Fonts link:

```
https://fonts.googleapis.com/css2?family=Hina+Mincho&family=Noto+Sans+JP:wght@400;500;700&display=swap
```

Scale used in the prototype (desktop): H1 56px, H2 38 to 42px, H3 21 to 23px, body 17px at line-height 1.8, small labels 14 to 15px with 0.16 to 0.22em letter spacing, large kanji labels 56 to 88px. Navigation and eyebrows are in capitals with wide tracking.

Self-host the fonts in the final build if page speed matters, and preload the heading font.

## 4. Layout and components

Max content width 1200px, side padding 32px, section padding 96px top and bottom. Buttons are square-cornered (2px radius), 14px by 30px padding, bold with 0.06em tracking.

**Header.** Hanko seal (44px square, accent background, 鶴 in paper, rotated -3 degrees) plus the name in the heading font. Nav: Story, About, Paths, Journey, Contact (Contact in accent, bold).

**Hero.** Three parts: a vertical 千羽鶴 (senbazuru, "a thousand cranes") in `writing-mode: vertical-rl` at 88px with a small vertical romaji line, the copy column (eyebrow, one H1, intro, two buttons), and the art column with a sun disc (300px circle), a brushed enso ring (SVG circle, dashed to leave a gap) and the multicolour crane (inline SVG, six polygons).

**Story band (物語).** Full-width band in `ai`, with a seigaiha wave pattern as an inline SVG pattern at 16 percent opacity. Heading, intro, and three cards numbered with kanji 一 二 三: the legend, Sadako 1955, why I teach with it.

**About (師).** Vertical 師 label, heading, two paragraphs and the signature line. Beside it a 2 by 2 grid of stat boxes with accent borders: 100+ learners, 2013, 18 projects, 4 languages.

**Paths (How can I help you?).** Section on paper-2. One row of four columns separated by thin rules, with kanji numerals 壱 弐 参 四: AI mentoring, AI workshops, corporate AI training, generative and agentic AI.

**Journey (道).** Four steps on a ruled line with accent dots: research, diploma and internship, Dexpro, Blackbox Learning.

**Contact (折).** Sumi band with a larger hanko seal showing 折, heading, one paragraph and two buttons (WhatsApp, Email).

**Footer.** Slate bar with the one-line address.

## 5. Responsive rules (not shown in the prototype)

The prototype fixes column counts. For the build:

- Below 1000px: story cards, stat boxes and path columns drop to 2 columns. Below 640px, 1 column.
- Below 700px: hero stacks (copy first, art second). Vertical kanji labels become horizontal, smaller, and sit above their headings.
- Navigation collapses into a Menu button below 1100px.
- Hero H1 scales with `clamp(34px, 6vw, 56px)`.
- Respect `prefers-reduced-motion`. Nothing in the base design animates, so keep any added motion subtle (a slow crane float, a fade on scroll).

## 6. Content rules

Copy comes from the project CLAUDE.md. In short:

- No invented facts, numbers, clients or testimonials. Unknown items stay as marked TODOs outside the shipped page.
- No em dashes. No emoji. Icons only, drawn as simple SVG.
- Do not show a phone number. WhatsApp is reached only through a "Message on WhatsApp" button.
- Do not publish prices.
- One H1 per page. Sections are H2, cards and FAQ questions are H3.
- The Sadako story is general knowledge, not from CLAUDE.md. Check the wording before launch.
- The kanji (千羽鶴, 物語, 師, 道, 折, 壱 弐 参 四, 鶴) and the romaji line should be reviewed by a Japanese reader before launch.

## 7. SEO and technical notes

- Home page title, description and H1 follow the SEO metadata section of CLAUDE.md. The prototype H1 ("AI trainer in Kerala, one fold at a time.") is a draft.
- Per-page `<title>`, meta description, canonical link and Open Graph tags, written directly in each page's head.
- JSON-LD: `ProfessionalService` (or `Person` plus `WebSite` on the home page) and a `FAQPage` block that matches the visible FAQ text exactly.
- Hero crane and decorative SVG are `aria-hidden`. The hero crane has a text alternative. Kanji labels are decorative and `aria-hidden`; the meaning lives in the visible headings.
- Add `lang="ja"` on any block of Japanese text longer than a label.
- Real photos need descriptive alt text, explicit width and height, lazy loading below the fold, and WebP or AVIF.
- Keep the wave pattern as an SVG pattern or CSS, not a raster image, so the page stays light.
- Add the page to `sitemap.xml`, allow it in `robots.txt`, and link it from the home page with the anchor text "AI trainer in Kerala".

## 8. Open items

1. Final H1 and title tag wording.
2. Real photos (portrait, teaching) and the crane jar photo with clickable notes, if wanted.
3. Real testimonials for the jar notes. None may be invented.
4. Live domain, for canonical URLs and schema.
5. Japanese reader to confirm the kanji.
6. Final check of Sadako story wording.
7. Decide whether to keep the vertical kanji on mobile.

## 9. Source

Prototype artboards live on the Paper Crane Portfolio canvas: D26 is the font variation "Hina Mincho" of D22 "Jar Sunshine Bright", itself a brighter version of D20 "Jar Sunshine", from D "Orizuru, Japanese design".
