"""Static preview of the whole site, with the product library, served over HTTP so links such as /products/<slug>/ and /demo/<slug>/ work.

    python3 build/library_preview.py [out_dir]     # default /home/claude/out/library/site
    python3 -m http.server 8765 -d /home/claude/out/library/site

The real site is WordPress; this only stands in for it (icons, images and the lead form are filled in as the plugin would)."""
import glob, html, json, os, re, shutil, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
ROOT = os.path.dirname(HERE)
OUT = sys.argv[1] if len(sys.argv) > 1 else os.environ.get("PSS_LIB_PREVIEW", "/home/claude/out/library/site")
import preview as PV  # icons (svg) and the stand-in lead form

STUBS = {"LOGO-LOGO-TRANSPARENT": "logo-dark.svg", "LOGOwhitetrans": "logo-white.svg", "LOGO-SYMBOL": "mark.svg"}


def media(m):
    src = m.group(1).strip()
    name = os.path.basename(src)
    for k, v in STUBS.items():
        if k in src:
            return "/img/" + v
    if os.path.exists(os.path.join(ROOT, "assets", "img", name)):
        return "/img/" + name
    return "/img/" + name


def render(h):
    h = re.sub(r'<meta http-equiv="refresh"[^>]*>', '', h).replace("data-redirect=", "data-redirect-preview=")
    h = re.sub(r"\{\{icon:([a-z-]+)\}\}", lambda m: PV.svg(m.group(1)), h)
    h = re.sub(r"\{\{media:([^}]+)\}\}", media, h)
    h = re.sub(r'\[pss_lead_form[^\]]*button="([^"]+)"[^\]]*\]', lambda m: PV.FORM.replace("BUTTON", m.group(1)), h)
    return h


def main():
    os.makedirs(OUT, exist_ok=True)
    for sub in ("img", "fonts", "assets"):
        os.makedirs(os.path.join(OUT, sub), exist_ok=True)
    for f in glob.glob(os.path.join(ROOT, "assets", "img", "*")):
        dst = os.path.join(OUT, "img", os.path.basename(f))
        if not os.path.exists(dst) or os.path.getmtime(dst) < os.path.getmtime(f):
            shutil.copy2(f, dst)
    for f in glob.glob(os.path.join(OUT, "img", "pss-shot-lib-*.jpg")):  # drop library shots that no longer exist
        if not os.path.exists(os.path.join(ROOT, "assets", "img", os.path.basename(f))):
            os.remove(f)
    for v in STUBS.values():
        shutil.copy2(os.path.join(HERE, "stub", v), os.path.join(OUT, "img", v))
    for f in ("pss.css", "pss.js", "pss-library.css", "pss-library.js"):
        shutil.copy2(os.path.join(ROOT, "assets", f), os.path.join(OUT, "assets", f))
    fonts = ""
    for fam, pkg, ws in [("IBM Plex Sans", "ibm-plex-sans", (400, 500, 600, 700)), ("IBM Plex Mono", "ibm-plex-mono", (400, 500, 600))]:
        for wt in ws:
            f = glob.glob(os.path.join(HERE, "fonts", f"fontsource-{pkg}-*", "package", "files", f"{pkg}-latin-{wt}-normal.woff2"))
            if f:
                shutil.copy2(f[0], os.path.join(OUT, "fonts", os.path.basename(f[0])))
                fonts += f'@font-face{{font-family:"{fam}";font-weight:{wt};font-display:swap;src:url("/fonts/{os.path.basename(f[0])}") format("woff2")}}\n'
    demo_link = os.path.join(OUT, "demo")
    if os.path.islink(demo_link) or os.path.exists(demo_link):
        os.remove(demo_link) if os.path.islink(demo_link) else shutil.rmtree(demo_link)
    os.symlink(os.path.join(ROOT, "demos"), demo_link)

    lib = json.load(open(os.path.join(ROOT, "includes", "library.json")))
    pld = json.load(open(os.path.join(ROOT, "includes", "page-ld.json")))
    ldtag = lambda items: "".join(f'<script type="application/ld+json">{json.dumps(x, ensure_ascii=False)}</script>' for x in items)
    meta = {p["block"]: p for p in lib["pages"]}
    hd = render(open(os.path.join(ROOT, "blocks", "global-header.html")).read())
    ft = render(open(os.path.join(ROOT, "blocks", "global-footer.html")).read())
    n = 0
    keep = {m["slug"] for m in lib["pages"]}
    for d in glob.glob(os.path.join(OUT, "products", "*", "")):
        if os.path.basename(os.path.dirname(d)) not in keep:
            shutil.rmtree(d)
    for f in sorted(glob.glob(os.path.join(ROOT, "blocks", "*.html"))):
        slug = os.path.basename(f)[:-5]
        if slug.startswith("global-"):
            continue
        if slug.startswith("product-"):
            m = meta.get(slug)
            if not m:
                continue
            path = m["path"] + "/"
            title, desc = m["doc_title"], m["description"]
            og = "/img/" + os.path.basename(m["og"])
            ld = ldtag(m["jsonld"]) + ldtag(pld.get(slug, []))
        else:
            path = "" if slug == "home" else slug + "/"
            title = "Products | Pentarch Systems Solutions" if slug == "products" else slug.replace("-", " ").title() + " | Pentarch Systems Solutions"
            desc = lib["index"]["description"] if slug == "products" else ""
            og, ld = "/img/pss-share-card.jpg", ldtag(pld.get(slug, []))
        canon = "https://pentarchsystemssolutions.co.ke/" + path
        doc = f'''<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{html.escape(title)}</title><meta name="description" content="{desc.replace(chr(34), "&quot;")}"><link rel="canonical" href="{canon}">
<meta property="og:title" content="{title.replace(chr(34), "&quot;")}"><meta property="og:image" content="{og}">{ld}
<style>{fonts}body{{margin:0}}</style><script>document.documentElement.className+=' js pc-js';window.PC_OK=1</script>
<link rel="stylesheet" href="/assets/pss.css"><link rel="stylesheet" href="/assets/pss-library.css"></head><body class="page-template-pss-canvas">
{hd}<main id="pss-content">{render(open(f).read())}</main>{ft}
<script src="/assets/pss.js"></script><script src="/assets/pss-library.js"></script></body></html>'''
        d = os.path.join(OUT, path)
        os.makedirs(d, exist_ok=True)
        open(os.path.join(d, "index.html"), "w").write(doc)
        n += 1
    print(f"library preview: {n} pages in {OUT}")


if __name__ == "__main__":
    main()
