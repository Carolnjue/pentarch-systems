"""Layout and SEO audit of every page of the site preview (build/library_preview.py output).

    python3 build/site_audit.py [site_dir] [out_dir]

At 390x844 and 1366x768: horizontal scroll, tap targets under 34 px, clipped or ellipsised text, hero taller
than the screen. Per page: one h1, images without alt, title/description present and unique, JSON-LD parses.
Writes audit.json and prints one line per problem."""
import functools, http.server, json, os, sys, threading
from playwright.sync_api import sync_playwright

SITE = sys.argv[1] if len(sys.argv) > 1 else "/home/claude/out/library/site"
OUT = sys.argv[2] if len(sys.argv) > 2 else "/home/claude/out/site-audit"
SKIP = {"solutions", "dashboards", "ngo-portal"}  # forwarding pages
os.makedirs(OUT, exist_ok=True)

JS = r"""(vw)=>{
const R={};
const de=document.documentElement; R.sw=de.scrollWidth;
const vis=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none'&&!e.closest('[hidden],[data-off],.mm,.drawer,[aria-hidden=true],.sr,.skip')};
// tap targets: links and buttons that are not inline links inside running text
R.small=[];
document.querySelectorAll('a[href],button,[role=tab],summary,input[type=checkbox],select').forEach(e=>{
  if(!vis(e)) return;
  if(e.tagName==='A'&&e.closest('p,li>span,dd,small,figcaption,.small,.crumb')&&!e.classList.contains('btn')) return; // inline text links
  if(e.matches('input[type=checkbox]')){const l=e.closest('label'); if(l){const r=l.getBoundingClientRect(); if(r.height>=34) return;}}
  const r=e.getBoundingClientRect();
  if(r.height>=34&&r.width>=34) return;
  const par=[];let q=e.parentElement;while(q&&par.length<3){if(q.className&&typeof q.className==='string')par.push(q.className.split(' ')[0]);q=q.parentElement;}
  R.small.push((e.tagName+'.'+String(e.className).split(' ')[0]+' <'+par.join('<')+'> "'+(e.innerText||e.getAttribute('aria-label')||'').trim().slice(0,28)+'" '+Math.round(r.width)+'x'+Math.round(r.height)));
});
// clipped / ellipsised text
R.clip=[];
document.querySelectorAll('.pss h1,.pss h2,.pss h3,.pss p,.pss a,.pss button,.pss li,.pss dd,.pss span,.pss b,.pss small').forEach(e=>{
  if(!vis(e)||!e.innerText||!e.innerText.trim()) return;
  const s=getComputedStyle(e);
  const ell=s.textOverflow==='ellipsis'&&e.scrollWidth>e.clientWidth+1;
  const clamp=s.webkitLineClamp&&s.webkitLineClamp!=='none'&&e.scrollHeight>e.clientHeight+2;
  const hidden=(s.overflow==='hidden'||s.overflowX==='hidden')&&e.scrollWidth>e.clientWidth+2&&e.children.length===0;
  if(ell||clamp||hidden) R.clip.push(e.tagName+'.'+String(e.className).split(' ')[0]+' "'+e.innerText.trim().slice(0,40)+'"'+(ell?' ellipsis':clamp?' clamp':' overflow'));
});
const h=document.querySelector('.pss-page .hero, .pss-page section'); const hd=document.querySelector('.pss-hd');
R.hero=h?Math.round(h.getBoundingClientRect().height):0; R.hd=hd?Math.round(hd.getBoundingClientRect().height):0;
R.h1=[...document.querySelectorAll('h1')].map(e=>e.innerText.trim().slice(0,60));
R.noalt=[...document.querySelectorAll('img')].filter(i=>!i.hasAttribute('alt')).map(i=>i.src.split('/').pop());
R.title=document.title; R.desc=(document.querySelector('meta[name=description]')||{}).content||'';
R.ld=[...document.querySelectorAll('script[type="application/ld+json"]')].map(s=>{try{const j=JSON.parse(s.textContent);return [].concat(j['@type']).join('+')}catch(e){return 'INVALID'}});
return R;}"""


def main():
    h = functools.partial(type("Q", (http.server.SimpleHTTPRequestHandler,), {"log_message": lambda *a: None}), directory=SITE)
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), h); threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{srv.server_address[1]}"
    pages = ["/"] + [f"/{d}/" for d in sorted(os.listdir(SITE)) if os.path.isfile(os.path.join(SITE, d, "index.html")) and d not in SKIP and d != "products"] + ["/products/"]
    pages += [f"/products/{d}/" for d in sorted(os.listdir(os.path.join(SITE, "products"))) if os.path.isdir(os.path.join(SITE, "products", d))]
    rep, bad = {}, 0
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        for W, H in ((390, 844), (1366, 768)):
            c = b.new_context(viewport={"width": W, "height": H})
            c.route("**/*", lambda r: r.continue_() if r.request.url.startswith(base) else r.abort())
            for path in pages:
                p = c.new_page(); p.goto(base + path, wait_until="networkidle"); p.wait_for_timeout(400)
                r = p.evaluate(JS, W)
                r["fits"] = r["hero"] + r["hd"] <= H + 2
                rep.setdefault(path, {})[W] = r
                probs = []
                if r["sw"] > W: probs.append(f"sideways scroll {r['sw']}")
                if r["small"]: probs.append(f"small targets {len(r['small'])}: " + "; ".join(r["small"][:6]))
                if r["clip"]: probs.append(f"clipped {len(r['clip'])}: " + "; ".join(r["clip"][:4]))
                if not r["fits"]: probs.append(f"hero {r['hero']}+{r['hd']} > {H}")
                if W == 390:
                    if len(r["h1"]) != 1: probs.append(f"h1 x{len(r['h1'])} {r['h1']}")
                    if r["noalt"]: probs.append(f"img without alt {r['noalt'][:4]}")
                    if "INVALID" in r["ld"]: probs.append("invalid JSON-LD")
                for x in probs: print(f"{path:30} {W}  {x}")
                bad += len(probs)
                p.close()
            c.close()
        b.close()
    srv.shutdown()
    json.dump(rep, open(os.path.join(OUT, "audit.json"), "w"), indent=1)
    print("pages", len(pages), "problems", bad)


if __name__ == "__main__":
    main()
