"""Playwright checks and screenshots for the product library preview.

    python3 build/library_shoot.py [site_dir] [shots_dir]

Serves the preview over HTTP, then at 1440 and 390 px: screenshots /products/ and every /products/<slug>/,
flags horizontal scroll, console errors, heroes taller than the screen, and exercises search, filters,
sort, grid view and the walk-through player."""
import functools, http.server, json, os, sys, threading

SITE = sys.argv[1] if len(sys.argv) > 1 else "/home/claude/out/library/site"
SHOTS = sys.argv[2] if len(sys.argv) > 2 else "/home/claude/out/library"
PORT = int(os.environ.get("PSS_PORT", "0")) or 0


class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def serve():
    h = functools.partial(Q, directory=SITE)
    global PORT
    s = http.server.ThreadingHTTPServer(("127.0.0.1", PORT), h)
    PORT = s.server_address[1]
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return s


def main():
    from playwright.sync_api import sync_playwright
    srv = serve()
    base = f"http://127.0.0.1:{PORT}"
    pages = ["/products/"] + [f"/products/{d}/" for d in sorted(os.listdir(os.path.join(SITE, "products"))) if os.path.isdir(os.path.join(SITE, "products", d))]
    os.makedirs(SHOTS, exist_ok=True)
    rep = []
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        for W, H in ((1440, 900), (390, 844)):
            ctx = b.new_context(viewport={"width": W, "height": H}, device_scale_factor=1)
            ctx.route("**/*", lambda r: r.continue_() if r.request.url.startswith(base) else r.abort())
            for path in pages:
                p = ctx.new_page()
                errs = []
                p.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
                p.on("pageerror", lambda ex: errs.append("PAGEERROR " + str(ex)))
                p.goto(base + path, wait_until="networkidle")
                p.evaluate("async()=>{for(let y=0;y<document.body.scrollHeight;y+=700){scrollTo(0,y);await new Promise(r=>setTimeout(r,25))}scrollTo(0,0)}")
                p.evaluate("()=>Promise.all([...document.images].map(i=>{i.loading='eager';return i.decode().catch(()=>0)}))")
                p.wait_for_timeout(500)
                info = p.evaluate("""()=>{const de=document.documentElement,h=document.querySelector('.pss-page .hero'),hd=document.querySelector('.pss-hd');
                  const over=[];document.querySelectorAll('body *').forEach(el=>{const r=el.getBoundingClientRect();if(r.width&&r.right>innerWidth+1&&getComputedStyle(el).position!=='fixed'&&!el.closest('[data-off],.mm,.drawer,[hidden]')){let q=el.parentElement,c=false;while(q){const o=getComputedStyle(q).overflowX;if(o!=='visible'){c=true;break}q=q.parentElement}if(!c)over.push(el.tagName+'.'+String(el.className).slice(0,30))}});
                  const broken=[...document.images].filter(i=>i.complete&&i.naturalWidth===0&&!i.closest('[data-off]')).map(i=>i.src.split('/').pop());
                  return {sw:de.scrollWidth,hero:h?Math.round(h.getBoundingClientRect().height):0,hd:hd?Math.round(hd.getBoundingClientRect().height):0,over:over.slice(0,5),broken:broken.slice(0,5),title:document.title,ld:[...document.querySelectorAll('script[type="application/ld+json"]')].map(s=>JSON.parse(s.textContent)['@type'])}}""")
                tag = "products" if path == "/products/" else path.strip("/").split("/")[1]
                f = os.path.join(SHOTS, f"{tag}-{W}.png")
                p.screenshot(path=f, full_page=True)
                p.screenshot(path=os.path.join(SHOTS, f"{tag}-{W}-fold.png"))
                fits = info["hero"] + info["hd"] <= H + 2
                rep.append(dict(page=path, w=W, sw=info["sw"], hero=info["hero"], header=info["hd"], fits=fits, over=info["over"], broken=info["broken"],
                                errors=[x for x in errs if "net::" not in x], title=info["title"], jsonld=info["ld"]))
                p.close()
            # interactions on the library
            p = ctx.new_page()
            p.goto(base + "/products/", wait_until="networkidle")
            total = p.locator(".lb-row").count()
            p.fill("[data-lb-q]", "m-pesa")
            p.wait_for_timeout(300)
            mp = p.locator(".lb-row:not([hidden])").count()
            p.fill("[data-lb-q]", "zzzzqq")
            p.wait_for_timeout(300)
            empty = p.locator("[data-lb-empty]").is_visible()
            p.screenshot(path=os.path.join(SHOTS, f"products-empty-{W}.png"))
            p.click("[data-lb-empty] [data-lb-clear]")
            if W < 960:
                p.click(".lb-fd > summary")
            p.check("input[data-f=i][value=education]")
            p.wait_for_timeout(200)
            edu = p.locator(".lb-row:not([hidden])").count()
            url = p.url
            p.screenshot(path=os.path.join(SHOTS, f"products-filter-education-{W}.png"), full_page=False)
            p.select_option("[data-lb-sort]", "a")
            p.wait_for_timeout(100)
            names = p.eval_on_selector_all(".lb-row:not([hidden]) h3", "els=>els.map(e=>e.textContent)")
            grid = None
            if W >= 960:
                p.click("[data-lb-view=grid]")
                p.uncheck("input[data-f=i][value=education]")
                p.wait_for_timeout(200)
                p.screenshot(path=os.path.join(SHOTS, f"products-grid-{W}.png"), full_page=True)
                grid = p.evaluate("document.querySelector('[data-lb-list]').classList.contains('is-grid')")
            p.goto(base + "/products/?industry=isp", wait_until="networkidle")
            isp = p.locator(".lb-row:not([hidden])").count()
            rep.append(dict(test="library", w=W, total=total, mpesa=mp, empty_state=empty, education=edu, url_after_filter=url.replace(base, ""),
                            sorted_az=names == sorted(names, key=lambda s: s.replace("Pentarch ", "").lower()), grid=grid, deep_link_isp=isp))
            p.close()
            # walk-through player on the first generated page that has one
            for path in pages[1:]:
                p = ctx.new_page()
                p.goto(base + path, wait_until="networkidle")
                if p.locator("[data-pdw]").count():
                    p.locator("#watch").scroll_into_view_if_needed()
                    p.click("[data-pdw-play]")
                    p.wait_for_timeout(300)
                    a = p.eval_on_selector("[data-pdw-tc]", "e=>e.textContent")
                    p.click("[data-pdw-next]")
                    p.wait_for_timeout(700)
                    b2 = p.eval_on_selector("[data-pdw-tc]", "e=>e.textContent")
                    p.locator("#watch").screenshot(path=os.path.join(SHOTS, f"{path.strip('/').split('/')[1]}-watch-{W}.png"))
                    playing = p.evaluate("document.querySelector('[data-pdw]').classList.contains('playing')")
                    tabs = p.locator(".pd-ft").count()
                    if tabs > 1:
                        p.locator(".pd-ft").nth(1).click()
                        p.wait_for_timeout(200)
                    tab_ok = p.evaluate("!document.getElementById('pdf-p1')||!document.getElementById('pdf-p1').hasAttribute('data-off')")
                    rep.append(dict(test="player", page=path, w=W, before=a, after_next=b2, playing=playing, feature_tab_switch=tab_ok))
                p.close()
            ctx.close()
        b.close()
    srv.shutdown()
    bad = 0
    for r in rep:
        if "test" in r:
            print("TEST", json.dumps(r))
            continue
        ok = r["sw"] <= r["w"] and not r["errors"] and not r["over"] and not r["broken"] and r["fits"]
        bad += not ok
        print(("ok " if ok else "XX ") + f'{r["page"]:<28} {r["w"]} hero+hd={r["hero"]}+{r["header"]} fits={r["fits"]} sw={r["sw"]} ld={r["jsonld"]} '
              + (f'over={r["over"]} ' if r["over"] else "") + (f'broken={r["broken"]} ' if r["broken"] else "") + (f'err={r["errors"]} ' if r["errors"] else "") + f'| {r["title"]}')
    json.dump(rep, open(os.path.join(SHOTS, "report.json"), "w"), indent=1)
    print("problems:", bad)


if __name__ == "__main__":
    main()
