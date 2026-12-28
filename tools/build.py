"""Put the shared parts into every page, and join the stylesheets into one file.

Usage (from the repo root):

    python tools/build.py                            Update the site. Safe to run any time.
    python tools/build.py check                      Change nothing. Report anything out of date.
    python tools/build.py new ai-for-teachers "AI for Teachers"
                                                     Start a new page from src/page-template.html.
    python tools/build.py package                    Make dist/, the copy that goes online: site/ plus
                                                     a redirect for each old address in src/redirects.txt.
                                                     GitHub runs this when it publishes.

What it does:

1. Styles: joins the files listed in src/styles/main.css into site/assets/css/styles.css.
2. Shared parts: each page marks where a shared part goes, like this:

       <!-- shared:header -->
       ...filled in from src/shared/header.html...
       <!-- /shared:header -->

   Edit the file in src/shared/, never the text between the markers: the build replaces it.
   Everything outside the markers is the page's own content, and is never touched.
3. Version tags: styles.css?v=... and main.js?v=... change by themselves when a file changes.

In a shared file you can use:

    <i class="ico ico-NAME"></i>    becomes the icon (names are in tools/icons.py)
    {{name|default text}}           a value the page can set in its marker, for links:
                                    <!-- shared:contact-band email_subject="AI workshop enquiry" -->
"""
from __future__ import annotations

import hashlib
import re
import shutil
import sys
from datetime import date
from html import escape
from pathlib import Path
from urllib.parse import quote

import icons

ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / "site"                           # everything that goes online
SHARED = ROOT / "src" / "shared"
STYLES = ROOT / "src" / "styles"
PAGE_TEMPLATE = ROOT / "src" / "page-template.html"
CSS_FILE = SITE / "assets" / "css" / "styles.css"
JS_FILE = SITE / "assets" / "js" / "main.js"
SITEMAP = SITE / "sitemap.xml"
REDIRECTS = ROOT / "src" / "redirects.txt"
DIST = ROOT / "dist"                           # made by the package command

REQUIRED_PARTS = ("head", "header", "footer")   # every page must have these

SHARED_BLOCK = re.compile(
    r'(?P<start>[ \t]*<!-- shared:(?P<name>[\w-]+)(?P<settings>(?: \w+="[^"]*")*) -->\n)'
    r'.*?'
    r'(?P<end>[ \t]*<!-- /shared:(?P=name) -->)', re.S)
SETTING = re.compile(r'(\w+)="([^"]*)"')
VALUE = re.compile(r"\{\{(\w+)(?:\|([^}]*))?\}\}")
IMPORT = re.compile(r'^@import "([^"]+)";', re.M)
DROPDOWN = re.compile(r'<li class="has-sub">.*?</ul>', re.S)
PAGE_SCRIPT = re.compile(r'(src="(assets/js/[\w./-]+\.js)\?v=)[0-9a-f]{8}"')   # a script only some pages load


class BuildError(Exception):
    """Something the person running the build needs to fix."""


# --------------------------------------------------------------------------- files

def read(path: Path) -> str:
    if not path.is_file():
        raise BuildError(f"missing file: {path.relative_to(ROOT)}")
    return path.read_bytes().decode("utf-8").replace("\r\n", "\n")


def write(path: Path, text: str) -> None:
    """Save with CRLF line endings, as the rest of the site uses."""
    path.write_bytes(text.replace("\n", "\r\n").encode("utf-8"))


def site_pages() -> list[Path]:
    return sorted(SITE.glob("*.html"))


def version(text: str) -> str:
    """A short fingerprint: it changes only when the file's content changes."""
    return hashlib.sha256(text.encode("utf-8")).hexdigest()[:8]


# --------------------------------------------------------------------------- styles

def join_styles() -> str:
    """One stylesheet, in the order main.css lists the files."""
    names = IMPORT.findall(read(STYLES / "main.css"))
    on_disk = {p.relative_to(STYLES).as_posix() for p in STYLES.rglob("*.css")} - {"main.css"}
    forgotten = on_disk - set(names)
    if forgotten:
        raise BuildError(f"add to src/styles/main.css: {', '.join(sorted(forgotten))}")

    joined = ["/* Built by tools/build.py. Do not edit: change the files in src/styles/ instead. */\n"]
    for name in names:
        joined.append(f"\n/* ========== {name} ========== */\n\n{read(STYLES / name).strip()}\n")
    return "".join(joined)


# --------------------------------------------------------------------------- shared parts

def shared_part(name: str, settings: dict[str, str], page_name: str) -> str:
    """The finished HTML of one shared part, for one page."""
    def fill(match: re.Match) -> str:
        key, default = match.groups()
        value = settings.get(key, default)
        if value is None:
            raise BuildError(f"{page_name}: shared:{name} needs a value for {key}")
        return quote(value, safe="")             # these values all go inside links

    html = VALUE.sub(fill, read(SHARED / f"{name}.html"))
    html = icons.render_text(html)
    if name == "header":
        html = highlight_menu(html, page_name)
    return html.rstrip("\n") + "\n"


def highlight_menu(header: str, page_name: str) -> str:
    """Mark this page's menu link as current, and its parent item if it's in a dropdown."""
    link = f'<a href="{page_name}">'

    def mark_parent(match: re.Match) -> str:
        item = match.group(0)
        is_child = link in item.split('<ul class="sub-nav"')[1]
        return re.sub(r'<a (href="[^"]*")>', r'<a \1 class="is-active">', item, count=1) if is_child else item

    header = DROPDOWN.sub(mark_parent, header)
    return header.replace(link, f'<a href="{page_name}" aria-current="page">')


def build_page(html: str, page_name: str, versions: dict[str, str]) -> str:
    found = []

    def fill_block(match: re.Match) -> str:
        found.append(match["name"])
        settings = {**versions, **dict(SETTING.findall(match["settings"]))}
        return match["start"] + shared_part(match["name"], settings, page_name) + match["end"]

    html = SHARED_BLOCK.sub(fill_block, html)
    # A page's own script gets the same kind of version tag as main.js.
    html = PAGE_SCRIPT.sub(lambda m: f'{m[1]}{version(read(SITE / m[2]))}"', html)
    if len(re.findall(r"<!-- /?shared:", html)) != 2 * len(found):
        raise BuildError(f"{page_name}: a shared: marker is misspelt or not closed")
    missing = [part for part in REQUIRED_PARTS if part not in found]
    if missing:
        raise BuildError(f"{page_name}: no marker for {', '.join('shared:' + m for m in missing)}")
    return html


# --------------------------------------------------------------------------- sitemap

def sitemap_problems() -> list[str]:
    listed = re.findall(r"<loc>https?://[^/]+/([^<]*)</loc>", read(SITEMAP))
    expected = {"" if p.name == "index.html" else p.name for p in site_pages()}
    problems = [f"sitemap.xml does not list {name or 'the homepage'}" for name in sorted(expected - set(listed))]
    problems += [f"sitemap.xml lists {name or 'the homepage'}, which does not exist"
                 for name in sorted(set(listed) - expected)]
    return problems


# --------------------------------------------------------------------------- redirects

REDIRECT_PAGE = """<!doctype html>
<html lang="en-IN">
<head>
  <meta charset="utf-8">
  <meta http-equiv="refresh" content="0; url={url}">
  <title>This page has moved</title>
</head>
<body>
  <p>This page has moved. <a href="{url}">Go to the new page</a>.</p>
</body>
</html>
"""


def redirects() -> dict[str, str]:
    """Old address -> new page, from src/redirects.txt."""
    found = {}
    for line in read(REDIRECTS).splitlines():
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        match = re.fullmatch(r"([a-z0-9-]+(?:/|\.html))\s*->\s*([a-z0-9-]+\.html)", line)
        if not match:
            raise BuildError(f'src/redirects.txt: write each line as "old-page.html -> new-page.html", not "{line}"')
        old, new = match.groups()
        if not (SITE / new).is_file():
            raise BuildError(f"src/redirects.txt: {new} does not exist")
        if (SITE / old).is_file():
            raise BuildError(f"src/redirects.txt: {old} is still a page, so it can't be redirected")
        found[old] = new
    return found


# --------------------------------------------------------------------------- commands

def build(check_only: bool = False) -> int:
    redirects()                                  # stops here if one leads to a missing page
    css = join_styles()
    versions = {"css_version": version(css), "js_version": version(read(JS_FILE))}

    # Work everything out before saving anything, so an error never leaves the site half built.
    wanted = {CSS_FILE: css}
    for page in site_pages():
        wanted[page] = build_page(read(page), page.name, versions)

    changed = [p for p, text in wanted.items() if not p.is_file() or read(p) != text]
    for path in changed:
        print("out of date:" if check_only else "updated:", path.relative_to(ROOT).as_posix())
        if not check_only:
            write(path, wanted[path])

    problems = sitemap_problems()
    for problem in problems:
        print("WARNING:", problem)

    if not changed and not problems:
        print(f"Everything is up to date ({len(wanted) - 1} pages).")
    return 1 if check_only and (changed or problems) else 0


def package() -> int:
    if build(check_only=True):
        raise BuildError("fix the above first (python tools/build.py updates out-of-date files)")
    if DIST.exists():
        shutil.rmtree(DIST)
    shutil.copytree(SITE, DIST)
    for old, new in redirects().items():
        if old.endswith("/"):                    # an old folder address, like ai-mentor/
            (DIST / old).mkdir()
            write(DIST / old / "index.html", REDIRECT_PAGE.format(url=f"../{new}"))
        else:
            write(DIST / old, REDIRECT_PAGE.format(url=new))
        print(f"redirect: {old} -> {new}")
    return 0


def new_page(name: str, title: str) -> int:
    if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", name):
        raise BuildError('page names use small letters, numbers and hyphens, like "ai-for-teachers"')
    path = SITE / f"{name}.html"
    if path.exists():
        raise BuildError(f"{path.name} already exists")

    sitemap = read(SITEMAP)
    home = re.search(r"<loc>(https?://[^/]+/)</loc>", sitemap).group(1)
    page = read(PAGE_TEMPLATE).replace("PAGE-URL", f"{home}{path.name}").replace("PAGE-TITLE", escape(title))
    entry = f"  <url>\n    <loc>{home}{path.name}</loc>\n    <lastmod>{date.today()}</lastmod>\n  </url>\n"

    write(path, page)
    write(SITEMAP, sitemap.replace("</urlset>", entry + "</urlset>"))
    build()
    print(f"\nNext: fill in the TODOs in site/{path.name}, then link to it from src/shared/header.html or another page.")
    return 0


def main(args: list[str]) -> int:
    try:
        if not args:
            return build()
        if args == ["check"]:
            return build(check_only=True)
        if args == ["package"]:
            return package()
        if args[0] == "new" and len(args) == 3:
            return new_page(args[1], args[2])
    except BuildError as error:
        print("ERROR:", error)
        return 1
    print(__doc__)
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
