# Saravana Perumal R's website

A plain HTML, CSS and JavaScript site. Open `site/index.html` in a browser to see it.

## The one rule

After changing anything in `src/` or `site/assets/js/`, run:

```
python tools/build.py
```

It needs Python only, with nothing to install. It's safe to run any time. The one exception is the 3D ring on the reviews page: after changing `src/scripts/reviews-3d.js`, run `npm install` once and then `npm run build:3d` (needs Node.js).

## Where things are

```
site/                         Everything that goes online
  index.html, about.html, ...   the 15 pages, edit their content directly
  assets/                       images, icons, scripts, and the finished stylesheet
    css/styles.css                built from src/styles, don't edit it
    js/main.js                    menu, FAQ, contact form, animations
    js/reviews-3d.js              the 3D ring on reviews.html, built from src/scripts
  sitemap.xml, robots.txt       for search engines

src/                          The parts you edit that feed every page
  shared/                       head, header (menu), footer, contact band
  styles/                       the look of the site, in small files
    main.css                      the list of all style files, in order
    base/                         colours, fonts, text
    layout/                       header, footer, page sections
    components/                   buttons, cards, tags, FAQ and so on
    pages/                        styles for one page only
    effects/                      paper texture, scroll animation, printing
  scripts/reviews-3d.js         source of the 3D reviews ring (npm install, then npm run build:3d)
  photos/                       full-size original photos (not published)
  page-template.html            the starting point for a new page
  redirects.txt                 old addresses that lead to renamed pages

tools/                        build.py (site), icons.py (icons), seo_docs.py (Google docs check)
mcp_server/                   lets AI assistants read the site
seo-docs/                     copies of Google's SEO docs, and the checklist
docs/                         the design spec, the logo guide and icon credits
.github/                      puts site/ online when main changes
CLAUDE.md                     facts, page copy and rules for Claude Code
```

## I want to...

| I want to | Do this |
| --- | --- |
| Change the words on a page | Edit that page in `site/`, outside the `shared:` markers |
| Change the menu | Edit `src/shared/header.html`, then build |
| Change the footer or WhatsApp button | Edit `src/shared/footer.html`, then build |
| Change the contact band | Edit `src/shared/contact-band.html`, then build |
| Change a colour or font | Edit `src/styles/base/colours-and-sizes.css`, then build |
| Change how one page looks | Edit its file in `src/styles/pages/`, then build |
| Add a style file | Create it in `src/styles/`, list it in `main.css`, then build |
| Add an icon | Write `<i class="ico ico-NAME"></i>` in a page, then run `python tools/icons.py render` |
| Add a page | `python tools/build.py new ai-for-teachers "AI for Teachers"` |
| Rename a page | Rename the file, update the links to it and `sitemap.xml`, and add the old address to `src/redirects.txt` |
| Check nothing is out of date | `python tools/build.py check` |

## How the shared parts work

Each page has markers like these:

```html
<!-- shared:footer -->
   ...the footer...
<!-- /shared:footer -->
```

The build fills in everything between the markers from `src/shared/`. Edits made between them are replaced, so edit the file in `src/shared/` instead. The build never touches anything outside the markers.
