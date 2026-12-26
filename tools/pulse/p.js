/* Pentarch Pulse: cookie-free visits and clicks. */
(function () {
  if (navigator.webdriver || /bot|crawl|spider|headless/i.test(navigator.userAgent)) return;
  var END = 'https://pentarchsystemssolutions.co.ke/pulse/collect.php';
  var host = location.hostname.replace(/^www\./, '');
  var tz = ''; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
  var t0 = Date.now(), sent = false;
  function send(e, extra) {
    var d = { s: host, e: e, p: location.pathname, r: document.referrer ? (function () { try { var u = new URL(document.referrer); return u.hostname === location.hostname ? '' : u.hostname; } catch (x) { return ''; } })() : '', tz: tz };
    for (var k in extra) d[k] = extra[k];
    var body = JSON.stringify(d);
    if (navigator.sendBeacon) { navigator.sendBeacon(END, new Blob([body], { type: 'text/plain' })); }
    else { try { fetch(END, { method: 'POST', body: body, keepalive: true, mode: 'no-cors' }); } catch (x) {} }
  }
  send('view');
  document.addEventListener('click', function (ev) {
    var a = ev.target.closest && ev.target.closest('a,button,[role=button],input[type=submit]');
    if (!a) return;
    var href = a.getAttribute('href') || '';
    var kind = /^tel:/.test(href) ? 'call' : /wa\.me|whatsapp/.test(href) ? 'whatsapp' : /^mailto:/.test(href) ? 'email'
      : /maps\.(google|app)|goo\.gl\/maps/.test(href) ? 'map' : (a.matches('[class*=cart],[name=add-to-cart],[class*=add_to_cart]') ? 'cart'
      : (href && /^https?:/.test(href) && a.hostname !== location.hostname) ? 'out' : (a.tagName !== 'A' ? 'button' : 'link'));
    var label = (a.getAttribute('aria-label') || a.textContent || href || '').replace(/\s+/g, ' ').trim().slice(0, 80);
    send('click', { k: kind, l: label });
  }, true);
  document.addEventListener('submit', function (ev) { send('click', { k: 'form', l: (ev.target.getAttribute('id') || ev.target.getAttribute('action') || 'form').slice(0, 80) }); }, true);
  function leave() { if (sent) return; sent = true; send('leave', { ms: Date.now() - t0 }); }
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') leave(); });
  window.addEventListener('pagehide', leave);
})();
