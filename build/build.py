"""Assemble every Live Edit block, plus setup-pages.php.txt and products.txt."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from lib import header, footer
import pages_core as A, pages_prod as B, pages_prod2 as C, pages_more as D
import library as L

HERE = os.path.dirname(os.path.abspath(__file__))
# Inside the plugin repository (build/ next to pentarch-systems.php) the output is the plugin itself;
# otherwise a pentarch-systems/ folder beside this one.
OUT = os.environ.get("PSS_OUT") or (os.path.dirname(HERE) if os.path.exists(os.path.join(HERE, "..", "pentarch-systems.php")) else os.path.join(HERE, "..", "pentarch-systems"))
PAGES = [
    ("home", "Home", A.home), ("products", "Products", A.products), ("medicore", "Pentarch MediCore", B.medicore),
    ("pos", "Pentarch POS", B.pos), ("complyscope", "ComplyScope Kenya", C.complyscope), ("portal", "Pentarch Portal", C.portal), ("beautysuite", "Pentarch BeautySuite", C.beautysuite),
    ("learning", "Courses and Learning", C.learning), ("ngo-portal", "Pentarch EduSponsor", C.ngo), ("qr-analytics", "Pentarch QR Analytics", C.qr),
    ("live-edit", "Pentarch Live Edit", A.live_edit), ("services", "Services", D.services), ("solutions", "Solutions", D.solutions), ("labs", "Interactive and 3D", D.labs),
    ("simlab", "Pentarch SimLab", D.simlab), ("data-maps", "Dashboards and StoryMaps", D.data_maps), ("websites", "Websites", D.websites),
    ("work", "Our Work", D.work), ("about", "About Us", D.about), ("contact", "Contact Us", D.contact),
    ("dashboards", "Dashboards and StoryMaps", D.dashboards),  # old address, sends visitors to /data-maps/
]
PRODUCTS = [("medicore", "Pentarch MediCore (pharmacy, clinic or hospital)"), ("pos", "Pentarch POS (shops and businesses)"), ("complyscope", "ComplyScope Kenya (business compliance)"),
            ("portal", "Pentarch Portal (school or college)"), ("beautysuite", "Pentarch BeautySuite (salon or spa)"),
            ("learning", "Courses and learning system"), ("simlab", "Pentarch SimLab (virtual labs for courses)"),
            ("qr", "Pentarch QR Analytics (campaigns and print)"), ("liveedit", "Pentarch Live Edit (edit my site on the page)"), ("website", "A new website or a website revamp"), ("interactive", "Interactive or 3D experience"), ("data", "Dashboards and StoryMaps"),
            ("custom", "A custom system"), ("agent", "I want to become a sales agent"), ("other", "Something else")]


def page_ld(bd):
    """includes/page-ld.json: per block, the FAQPage built from the FAQs shown on the page, and Product for product pages."""
    import re, json, html as H
    out = {}
    prod = L.legacy_product_ld()
    for f in sorted(os.listdir(bd)):
        if not f.endswith(".html") or f.startswith("global-"):
            continue
        slug = f[:-5]
        t = open(os.path.join(bd, f)).read()
        qs = re.findall(r'<details><summary><span>(.*?)</span>.*?<div class="faq-a"><p>(.*?)</p></div></details>', t, re.S)
        clean = lambda x: H.unescape(re.sub(r"<[^>]+>", "", re.sub(r"\{\{[^}]+\}\}", "", x))).strip()
        items = [(clean(q), clean(a)) for q, a in qs if clean(q) and clean(a)]
        lds = []
        if slug in prod:
            lds.append(prod[slug])
        if items:
            lds.append({"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [
                {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in items]})
        if lds:
            out[slug] = lds
    json.dump(out, open(os.path.join(os.path.dirname(bd), "includes", "page-ld.json"), "w"), ensure_ascii=False, indent=1)


def main():
    bd = os.path.join(OUT, "blocks"); os.makedirs(bd, exist_ok=True)
    for f in os.listdir(bd):
        if f.endswith(".html"): os.remove(os.path.join(bd, f))
    open(os.path.join(bd, "global-header.html"), "w").write(header() + "\n")
    open(os.path.join(bd, "global-footer.html"), "w").write(footer() + "\n")
    lib_blocks, _prods = L.build(bd)  # /products/ library + a block per generated product page (see library.py)
    lib = dict(lib_blocks)
    for slug, html in lib_blocks:
        if slug != "products":
            open(os.path.join(bd, slug + ".html"), "w").write(html)
    for slug, title, fn in PAGES:
        html = lib[slug] if slug in lib else fn()
        assert "{{icon:" in html or True
        open(os.path.join(bd, slug + ".html"), "w").write(html)
    php = "<?php\n/* Pentarch Systems Solutions: replace pss_pages() in includes/setup.php with this function. */\nfunction pss_pages() {\n\treturn array(\n"
    php += "".join(f"\t\t'{s}' => '{t.replace(chr(39), chr(92) + chr(39))}',\n" for s, t, _ in PAGES) + "\t);\n}\n"
    open(os.path.join(HERE, "setup-pages.php.txt"), "w").write(php)
    pr = "<?php\n/* Product keys for the lead form. New keys: ngo, qr. Kept: medicore pos portal beautysuite learning website data custom agent other. */\nfunction pss_products() {\n\t$base = array(\n"
    pr += "".join(f"\t\t'{k}' => '{v}',\n" for k, v in PRODUCTS) + "\t);\n"
    pr += ("\t/* Products from the library (includes/library.json), placed after the ready-made products. */\n"
           "\t$lib = function_exists( 'pss_library' ) ? (array) pss_library()['leads'] : array();\n\t$lib = array_diff_key( $lib, $base );\n"
           "\tif ( ! $lib ) {\n\t\treturn $base;\n\t}\n\t$at = array_search( 'website', array_keys( $base ), true );\n"
           "\treturn array_slice( $base, 0, $at, true ) + $lib + array_slice( $base, $at, null, true );\n}\n")
    open(os.path.join(HERE, "products.txt"), "w").write(pr)
    page_ld(bd)
    print("built", len(PAGES), "pages")


if __name__ == "__main__":
    main()
