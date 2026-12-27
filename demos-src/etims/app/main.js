// Pentarch eTIMS Connect: app shell and routing.
import { html, render, Icon, useStore, useRoute, useState, useEffect, go, Toasts, ModalHost, Tour, initTheme, toggleTheme, confirmBox, toast, useMobile } from '../shared/ui.js';
import { createStore } from '../core/store.js';
import { S, op } from './common.js';
import * as V from './screens.js';
import * as I from './invoices.js';
import * as M from './import.js';

const KEY = 'pentarch-etims-v1';
const store = createStore({ key: KEY, tables: op.TABLES, seed: (s) => op.seedAll(s) });
S.store = store;
window.pentarchDemo = { store, op };

const NAV = [
  { h: 'Work', items: [['', 'Overview', 'i-layout-dashboard', V.Overview], ['import', 'Import invoices', 'i-file-up', M.Import], ['invoices', 'Invoices', 'i-file-text', I.Invoices], ['queue', 'Transmission queue', 'i-send', I.Queue], ['credit-notes', 'Credit notes', 'i-file-minus', I.CreditNotes], ['purchases', 'Supplier invoices', 'i-inbox', V.Purchases]] },
  { h: 'Records', items: [['items', 'Item register', 'i-package', V.Items], ['customers', 'Customers', 'i-users', V.Customers], ['stock', 'Stock movements', 'i-boxes', V.Stock]] },
  { h: 'Returns', items: [['vat', 'VAT return (VAT3)', 'i-landmark', V.Vat], ['checks', 'Checks', 'i-list-checks', V.Reconcile]] },
  { h: 'Set-up', items: [['device', 'Device and KRA link', 'i-cpu', V.Device], ['clients', 'Clients', 'i-briefcase-business', V.Clients], ['settings', 'Users and demo data', 'i-settings-2', V.Settings]] },
];
const ROUTES = Object.fromEntries(NAV.flatMap((g) => g.items.map(([k, , , C]) => [k, C])));

const TOUR = [
  { sel: '.trainbar', title: 'Training mode', body: 'Everything here runs against a simulated KRA sandbox. Control unit numbers, signatures and QR codes are generated for the demo and are not valid tax invoices.', before: () => go('') },
  { sel: '.flow', title: 'From your books to a signed invoice', body: 'Invoices come in from Excel, QuickBooks or Sage, are checked, queued, sent and signed. Each box opens the list behind it.', before: () => go('') },
  { sel: '.drop', title: 'Import from what you use today', body: 'Upload a CSV or Excel export, or load the sample QuickBooks file. Columns are matched for you and every row is checked before anything is queued.', before: () => go('import') },
  { sel: '.dev-pill', title: 'When KRA is down', body: 'Switch the KRA link off under Device to see what happens in an outage: invoices wait, the 24-hour notice is tracked, and nothing is sent twice when the link returns.', before: () => go('queue') },
  { sel: '.page', title: 'VAT3 from signed invoices', body: 'The return view adds up signed sales and accepted supplier invoices by tax type, as KRA will see them. You still file on iTax.', before: () => go('vat') },
  { sel: '.client-btn', title: 'For accountants', body: 'Switch between client companies here, or open Clients for a board of every client’s queue, supplier invoices and VAT due.', before: () => go('clients') },
];

function NavList({ route, onNav }) {
  const cid = op.client(store).id;
  const q = store.where('invoices', (x) => x.clientId === cid && ['failed', 'blocked'].includes(x.status)).length;
  const qq = store.where('invoices', (x) => x.clientId === cid && ['queued', 'retrying'].includes(x.status)).length;
  const pw = store.where('purchases', (x) => x.clientId === cid && x.status === '01').length;
  const cnt = { queue: q ? [q, 'err'] : qq ? [qq, ''] : null, purchases: pw ? [pw, ''] : null };
  const u = op.user(store);
  return html`${NAV.map((g) => html`<div class="navgroup"><h4>${g.h}</h4>${g.items.filter(([k]) => k !== 'clients' || u.role === 'accountant').map(([k, label, ic]) => html`<a href=${'#/' + k} class=${route === k ? 'on' : ''} onClick=${onNav}><${Icon} n=${ic} size=${17} />${label}${cnt[k] && html`<span class=${'cnt ' + cnt[k][1]}>${cnt[k][0]}</span>`}</a>`)}</div>`)}`;
}

function Shell() {
  useStore(store);
  const r = useRoute(); const mobile = useMobile(1024);
  const [menu, setMenu] = useState(false); const [tour, setTour] = useState(false); const [help, setHelp] = useState(false); const [acct, setAcct] = useState(false);
  const [k, id] = r.parts; const key = k || '';
  useEffect(() => { if (!localStorage.getItem(KEY + '-tour')) setTimeout(() => setTour(true), 700); }, []);
  useEffect(() => { setMenu(false); setHelp(false); setAcct(false); window.scrollTo(0, 0); }, [r.parts.join('/')]);
  const c = op.client(store); const u = op.user(store); const dev = op.device(store);
  let View = ROUTES[key] || V.Overview;
  if (key === 'invoices' && id) View = id === 'new' ? I.NewInvoice : I.InvoiceDetail;
  if (key === 'clients' && u.role !== 'accountant') View = V.Overview;
  const reset = async () => { if (await confirmBox('Reset the demo?', 'This removes your changes and reloads the three sample client companies.', 'Reset demo', true)) { localStorage.removeItem(KEY); store.reset(); toast('Sample data restored'); go(''); } };
  const myClients = store.all('clients').filter((x) => u.clients.includes(x.id));
  const pickClient = (x) => { store.quiet(() => store.setting('client', x.id)); setAcct(false); toast(`Working in ${x.name}`); };
  const signIn = (x) => { store.quiet(() => { store.setting('user', x.id); if (!x.clients.includes(op.client(store).id)) store.setting('client', x.clients[0]); }); setAcct(false); toast(`Signed in as ${x.name}, ${op.ROLES[x.role].label}`); };
  const side = html`<a class="brandmark" href="#/"><span class="bm-ic">P</span><span class="bm-t"><b>Pentarch eTIMS Connect</b><span>by Pentarch Systems</span></span></a><${NavList} route=${key} onNav=${() => setMenu(false)} />
    <div class="side-foot">Signed in as <b style="color:#fff">${u.name}</b><br />${op.ROLES[u.role].label}</div>`;
  return html`<div class="shell">
    <div class="trainbar" role="note"><b>TRAINING</b><span>Sandbox simulation. Nothing is sent to KRA and no invoice here is a valid tax invoice until this integration is certified.</span></div>
    ${!mobile && html`<aside class="side" aria-label="Main menu">${side}</aside>`}
    ${mobile && menu && html`<div class="mnav-back" onClick=${() => setMenu(false)}></div><nav class="mnav" aria-label="Main menu">${side}</nav>`}
    <header class="topbar">
      ${mobile && html`<button class="icon-btn" aria-label="Open menu" onClick=${() => setMenu(true)}><${Icon} n="i-menu" size=${20} /></button>`}
      <div class="help-wrap" style="min-width:0"><button class="client-btn" aria-label="Switch client or user" onClick=${() => setAcct(!acct)}><span class="cb-av">${c.short.split(' ').map((w) => w[0]).join('').slice(0, 2)}</span><span class="cb-t"><b>${c.name}</b><span>${c.pin}</span></span><${Icon} n="i-chevron-down" size=${15} /></button>
        ${acct && html`<div class="dropdown left"><div class="um-h">Client company</div>${myClients.map((x) => html`<button onClick=${() => pickClient(x)}><${Icon} n=${x.id === c.id ? 'i-circle-check' : 'i-building-2'} /> ${x.name}</button>`)}
          <div class="um-h">Sign in as (sample users)</div>${store.all('users').map((x) => html`<button onClick=${() => signIn(x)}><${Icon} n=${x.id === u.id ? 'i-circle-check' : 'i-user'} /><span><b>${x.name}</b><br /><span class="small muted">${x.title}</span></span></button>`)}</div>`}</div>
      <span class="grow"></span>
      <a class=${'dev-pill' + (dev.online === false ? ' off' : '')} href="#/device" title="KRA link status"><i></i><span>${dev.online === false ? 'KRA unreachable' : `${dev.kind} connected`}</span></a>
      <div class="help-wrap"><button class="icon-btn" aria-label="Help and settings" onClick=${() => setHelp(!help)}><${Icon} n="i-circle-help" size=${19} /></button>
        ${help && html`<div class="dropdown"><button onClick=${() => { setHelp(false); setTour(true); }}><${Icon} n="i-route" /> Restart the tour</button><button onClick=${() => { const t = toggleTheme(KEY + '-theme'); toast(t === 'dark' ? 'Dark mode on' : 'Light mode on'); }}><${Icon} n="i-moon" /> Light / dark mode</button><button onClick=${reset}><${Icon} n="i-rotate-ccw" /> Reset demo</button></div>`}</div>
    </header>
    <main><div class="page"><${View} key=${r.parts.join("/") + JSON.stringify(r.query) + c.id} id=${id} route=${r} /></div></main>
    <footer class="foot"><span><b>Pentarch eTIMS Connect</b> by Pentarch Systems</span><span>Training build · sample businesses are fictional · KRA responses are simulated</span></footer>
    <${Toasts} /><${ModalHost} /><${Tour} steps=${TOUR} storageKey=${KEY + '-tour'} open=${tour} onClose=${() => setTour(false)} />
  </div>`;
}

function boot() {
  initTheme(KEY + '-theme');
  let data = null; try { data = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { data = null; }
  store.init(data && data.meta && data.clients?.length ? data : null);
  let t = null; store.setPersist((db) => { clearTimeout(t); t = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { console.warn('could not save', e); } }, 200); });
  if (!data) localStorage.setItem(KEY, JSON.stringify(store.db));
  // automatic retries for invoices whose wait has passed, while the KRA link is up
  setInterval(() => { const due = op.dueRetries(store); if (due.length) { const res = op.sendMany(store, due); if (res.signed) toast(`${res.signed} queued ${res.signed === 1 ? 'invoice' : 'invoices'} signed on automatic retry`); } }, 5000);
  const root = document.getElementById('app'); root.textContent = '';
  render(html`<${Shell} />`, root);
}
boot();
