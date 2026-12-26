# Page generator

The page designs in `../blocks/*.html` are generated from these Python modules. Edit the modules, not the blocks.

- `lib.py` – shared parts: header, footer, sections, tabs, journeys (`journey_tour`), screen tours (`tour`), real screenshots (`shot`, with address-bar text in `URLS`).
- `pages_core.py` (home, products, Live Edit), `pages_prod.py` (MediCore, POS), `pages_prod2.py` (Portal, BeautySuite, Learning, NGO Portal, QR Analytics), `pages_more.py` (solutions, labs, SimLab, data and maps, websites, work, about, contact, the old /dashboards/ address), `mocks.py` (HTML/CSS illustrations with sample data).
- `../assets/pss.css` and `../assets/pss.js` are written by hand.

Build and check:

```
python3 build.py      # writes ../blocks/*.html, plus setup-pages.php.txt and products.txt (copy into includes/ if pages or products change)
python3 preview.py    # wraps each block in a test page in .preview/, using the real images in ../assets/img
node shoot.js         # Playwright: 1366, 1024 and 390 px screenshots in .shots/, flags horizontal scroll, clipped content and console errors
python3 dsheet.py .shots/<file>.png   # contact sheets for reading long screenshots
```

After pushing to GitHub, use "Update from GitHub" in wp-admin → Pentarch Systems (with "restore the page designs" ticked) to import the new blocks into Live Edit.

## Product library (/products/ and /products/<slug>/)

`library.py` builds the searchable product library and one page per product from `../demos/<slug>/product.json`. It runs inside `build.py`, so the command is the same:

```
python3 build/build.py                 # library + every page; re-run whenever a demo or product.json is added or changed
python3 build/library_preview.py       # static preview at /home/claude/out/library/site (links work over HTTP)
python3 build/library_shoot.py         # Playwright at 1440 and 390: screenshots, overflow, hero height, search/filter/sort/player tests
```

- Products that already have a page (MediCore, POS, ComplyScope, Portal, BeautySuite, Courses, SimLab, QR Analytics, Live Edit, Dashboards, StoryMaps, Websites) are in `CATALOGUE` in `library.py`; the library links to their pages. EduSponsor has no page of its own, so it gets a generated one from `EDUSPONSOR`.
- Every `demos/<slug>/product.json` becomes `/products/<slug>/` (block `product-<slug>.html`). A demo with `index.html` but no product.json yet is listed with its live demo only, if its `<title>` says "by Pentarch Systems". A half-written product.json is skipped for that run.
- Optional product.json fields the library reads: `industries` (retail, health, education, isp, logistics, energy, agriculture, finance, ngo, hospitality, services, ai), `type` (system, website, tool, device), `hero_screenshot`, and `screenshot` on a feature group or a video-script shot. Without them, industries come from `KNOWN` or from the text.
- Screenshots are copied from `demos/<slug>/shots/*-1440.png` (and one `-390.png` for the hero phone) into `assets/img/pss-shot-lib-<slug>-<name>-<hash>.jpg`. The hash changes when a shot changes, so WordPress imports the new picture; stale ones are deleted on each run.
- `includes/library.json` carries the pages, titles, descriptions, OG images, JSON-LD, lead-form keys and the demo list. `includes/library.php` reads it: it creates the child pages under Products, prints the head tags, serves `/demo/<slug>/` from `demos/<slug>/`, adds the demos to the WordPress sitemap, and refreshes the library blocks and pages by itself after "Update from GitHub" when library.json has changed.
- Pricing "reasoning" in product.json is internal and is never printed.
