// Pentarch One: app shell, launcher and routing.
import { html, render, Icon, useStore, useRoute, useState, useEffect, go, Toasts, ModalHost, Tour, initTheme, toggleTheme, confirmBox, toast, useMobile, setActionLogger } from '../shared/ui.js';
import { createStore, idbPersistence } from '../core/store.js';
import * as op from '../core/erp-ops.js';
import { seedErp, seedErpBlank, COMPANY, SISTER } from '../core/seed-erp.js';
import { attachAccess, ONE_ROLES, level } from '../core/access.js';
import * as r2 from './round2.js';
import { importWonDeals, syncStatus } from '../core/handoff.js';
import { iso } from '../core/util.js';
import { S, company } from './common.js';
import * as crm from './crm.js';
import * as sales from './sales.js';
import * as acc from './accounting.js';
import * as rep from './reports.js';
import * as inv from './inventory.js';
import * as prj from './projects.js';
import * as hr from './hr.js';
import * as exp from './expenses.js';
import * as hd from './helpdesk.js';
import * as st from './settings.js';

export const APPS = [
  { k: 'crm', name: 'CRM', icon: 'i-handshake', c: '#b4532a', menus: [['pipeline', 'Pipeline', crm.Pipeline], ['leads', 'Leads', crm.Leads], ['activities', 'Activities', crm.Activities], ['analysis', 'Analysis', crm.Analysis]], detail: { leads: crm.LeadForm } },
  { k: 'sales', name: 'Sales', icon: 'i-file-signature', c: '#1f6f8b', menus: [['quotations', 'Quotations', sales.Quotations], ['orders', 'Orders', sales.Orders], ['to-invoice', 'To invoice', sales.ToInvoice], ['customers', 'Customers', sales.Customers], ['analysis', 'Analysis', sales.SalesAnalysis]], detail: { quotations: sales.SaleForm, orders: sales.SaleForm, customers: sales.PartnerForm } },
  { k: 'accounting', name: 'Accounting', icon: 'i-landmark', c: '#0f5e56', menus: [['overview', 'Overview', acc.Overview], ['invoices', 'Customer invoices', acc.CustomerInvoices], ['bills', 'Supplier bills', acc.SupplierBills], ['payments', 'Payments', acc.Payments], ['credit', 'Credit approvals', r2.CreditApprovals], ['reconcile', 'Bank & M-Pesa', acc.Reconcile], ['entries', 'Journal entries', acc.Entries], ['reports', 'Reports', rep.Reports], ['tax', 'VAT & withholding', rep.Tax], ['fx', 'Currency revaluation', r2.Revaluation], ['assets', 'Fixed assets', acc.Assets], ['accounts', 'Chart of accounts', acc.Accounts]], detail: { invoices: acc.InvoiceForm, bills: acc.InvoiceForm, entries: acc.EntryForm, reconcile: acc.ReconcileJournal, reports: rep.ReportView } },
  { k: 'inventory', name: 'Inventory', icon: 'i-warehouse', c: '#7a5a1e', menus: [['overview', 'Overview', inv.Overview], ['transfers', 'Transfers', inv.Transfers], ['products', 'Products', inv.Products], ['valuation', 'Valuation', inv.Valuation], ['replenish', 'Replenishment', inv.Replenish], ['manufacturing', 'Manufacturing', r2.Manufacturing], ['moves', 'Moves history', inv.Moves], ['warehouses', 'Warehouses', inv.Warehouses]], detail: { transfers: inv.PickingForm, products: inv.ProductForm } },
  { k: 'purchase', name: 'Purchase', icon: 'i-shopping-cart', c: '#4b6a2e', menus: [['rfqs', 'Requests for quotation', sales.Rfqs], ['orders', 'Purchase orders', sales.PurchaseOrders], ['to-bill', 'To bill', sales.ToBill], ['vendors', 'Vendors', sales.Vendors], ['analysis', 'Analysis', sales.PurchaseAnalysis]], detail: { rfqs: sales.PurchaseForm, orders: sales.PurchaseForm, vendors: sales.PartnerForm } },
  { k: 'pos', name: 'Point of sale', icon: 'i-shopping-basket', c: '#3f5f8f', menus: [['till', 'Till', r2.PosTill], ['sessions', 'Sessions', r2.PosSessions], ['pentarch-pos', 'Pentarch POS', r2.PosAbout]] },
  { k: 'projects', name: 'Projects', icon: 'i-hard-hat', c: '#a0412d', menus: [['jobs', 'Jobs', prj.Jobs], ['tasks', 'Tasks', prj.Tasks], ['timesheets', 'Timesheets', prj.Timesheets], ['costing', 'Job costing', prj.Costing]], detail: { jobs: prj.JobForm } },
  { k: 'employees', name: 'Employees', icon: 'i-users', c: '#36607a', menus: [['directory', 'Directory', hr.Directory], ['leave', 'Leave', hr.Leave], ['departments', 'Departments', hr.Departments]], detail: { directory: hr.EmployeeForm } },
  { k: 'payroll', name: 'Payroll', icon: 'i-wallet-cards', c: '#2f5d50', menus: [['runs', 'Pay runs', hr.PayRuns], ['p10', 'P10 return', hr.P10], ['p9', 'P9 cards', hr.P9], ['rules', 'Statutory rules', hr.Rules]], detail: { runs: hr.PayRunForm } },
  { k: 'expenses', name: 'Expenses', icon: 'i-receipt', c: '#6d4c7d', menus: [['claims', 'Claims', exp.Claims], ['petty', 'Petty cash', exp.Petty], ['advances', 'Salary advances', exp.Advances]] },
  { k: 'helpdesk', name: 'Helpdesk', icon: 'i-life-buoy', c: '#9a3b4f', menus: [['tickets', 'Tickets', hd.Board], ['list', 'All tickets', hd.List], ['sla', 'SLA report', hd.Sla]], detail: { tickets: hd.TicketForm, list: hd.TicketForm } },
  { k: 'settings', name: 'Settings', icon: 'i-settings-2', c: '#52606d', menus: [['company', 'Company', st.Company], ['currencies', 'Currencies', st.Currencies], ['taxes', 'Taxes', st.Taxes], ['users', 'Users and roles', r2.UsersRoles], ['audit', 'Audit log', r2.AuditLog], ['companies', 'Companies', r2.Companies], ['data', 'Demo data', st.Data]] },
];

const KEY = 'pentarch-one-v1';
const HIST = { 'accounting/invoices': 'invoices', 'accounting/bills': 'invoices', 'accounting/entries': 'moves', 'sales/quotations': 'saleOrders', 'sales/orders': 'saleOrders', 'sales/customers': 'partners', 'purchase/rfqs': 'purchaseOrders', 'purchase/orders': 'purchaseOrders', 'purchase/vendors': 'partners', 'inventory/transfers': 'pickings', 'inventory/products': 'products', 'employees/directory': 'employees', 'payroll/runs': 'payruns', 'crm/leads': 'leads', 'helpdesk/tickets': 'tickets', 'helpdesk/list': 'tickets', 'projects/jobs': 'projects' };
// ---------- companies: each has its own database ----------
const REG = 'pentarch-one-companies';
const defaultReg = () => [{ id: 'main', key: KEY, name: COMPANY.name, seed: 'main' }, { id: 'sister', key: KEY + '-sister', name: SISTER.name, seed: 'sister' }];
const loadReg = () => { try { return JSON.parse(localStorage.getItem(REG)) || defaultReg(); } catch { return defaultReg(); } };
let reg = loadReg(); localStorage.setItem(REG, JSON.stringify(reg));
let currentId = localStorage.getItem(REG + '-current') || 'main'; if (!reg.find((c) => c.id === currentId)) currentId = 'main';
const curCo = () => reg.find((c) => c.id === currentId);
let persist = idbPersistence(curCo().key);
const seedFor = (c) => (s) => (c.seed === 'blank' ? seedErpBlank(s, c.company) : seedErp(s, undefined, c.seed));
const store = createStore({ key: KEY, tables: op.TABLES, seed: (s) => seedFor(curCo())(s) });
S.store = store;
let routeApp = '';
const currentUser = () => r2.currentUser();
attachAccess(store, {
  currentUser,
  context: () => (location.hash || '').slice(2),
  canWrite: () => { const u = currentUser(); if (!u) return true; if (!routeApp) return true; const l = level(u.access, routeApp); if (l === 'w') return true; return `${u.roleLabel} can ${l === 'r' ? 'view' : 'not open'} ${APPS.find((a) => a.k === routeApp)?.name || routeApp}${l === 'r' ? ' but not change it' : ''}. Sign in as a user with access, or ask an administrator.`; },
});
setActionLogger((message) => store.log('action', { message }));
async function openCompany(c) {
  persist = idbPersistence(c.key);
  let data = null; try { data = await persist.load(); } catch { data = null; }
  store.init(data && data.meta && data.accounts?.length ? data : null);
  op.migrateErp(store);
  store.setPersist((db) => persist.save(db)); if (!data) persist.save(store.db);
  store.quiet(() => store.changed());
  if (c.id === 'main') { // won deals waiting from Pentarch CRM become quotations here
    const made = importWonDeals(store, iso(new Date()));
    if (made.length) { made.forEach((so) => store.log('action', { message: `Quotation ${so.name} created from the deal won in Pentarch CRM: ${so.crm.title}`, table: 'saleOrders', recId: so.id })); setTimeout(() => toast(`${made.length === 1 ? `Quotation ${made[0].name}` : `${made.length} quotations`} from deals won in Pentarch CRM, ready to confirm in Sales`), 400); }
  }
}
S.companies = {
  list: () => reg, current: curCo,
  async switchTo(id) { await persist.save(store.db); currentId = id; localStorage.setItem(REG + '-current', id); await openCompany(curCo()); toast(`Now working in ${curCo().name}`); go(''); },
  async create(info) { const id = 'c' + Date.now(); const company = { name: info.name, short: info.name.split(' ').slice(0, 2).join(' '), pin: (info.pin || '').toUpperCase(), vat: true, address: info.address || '', postal: '', phone: info.phone || '', email: info.email || '', currency: 'KES', bank: '', paybill: '' };
    reg = [...reg, { id, key: `${KEY}-${id}`, name: info.name, seed: 'blank', company }]; localStorage.setItem(REG, JSON.stringify(reg)); store.log('action', { message: `Created company ${info.name}` }); await S.companies.switchTo(id); },
  async loadAll() { const out = []; for (const c of reg) { if (c.id === currentId) { out.push({ name: c.name, db: store.db }); continue; } const p = idbPersistence(c.key); let d = await p.load(); if (!d) { const tmp = createStore({ key: 'tmp', tables: op.TABLES, seed: seedFor(c) }).init(null); op.migrateErp(tmp); d = tmp.db; await p.save(d); } out.push({ name: c.name, db: d }); } return out; },
};
window.pentarchDemo = { store, op };

const TOUR = [
  { sel: '.launcher', title: 'One database, every app', body: 'Pentarch One runs CRM, sales, accounting, stock, purchasing, projects, HR, payroll, expenses and helpdesk on the same records. An order you confirm here becomes a delivery, an invoice and a ledger entry on its own.', before: () => go('') },
  { sel: '[data-app="accounting"]', title: 'Accounting that balances', body: 'Every document posts double-entry lines. The trial balance, P&L, balance sheet and VAT return read those lines directly.', before: () => go('') },
  { sel: '.navmenu', title: 'Menus for each app', body: 'Each app has its own menu. Here in Sales you go from quotation to order to invoice, with deliveries created for stocked items.', before: () => go('sales/quotations') },
  { sel: '.ph-actions', title: 'Create, export, print', body: 'Lists export to Excel with live formulas and to CSV. Documents print or save as PDF, with an eTIMS QR on posted invoices (simulated).', before: () => go('accounting/invoices') },
  { sel: '.recon-list, .page', title: 'M-Pesa and bank reconciliation', body: 'Paybill receipts that quote an invoice number are matched for you. Bank charges are cleared to the right expense in one click.', before: () => go('accounting/reconcile') },
  { sel: '.page, .launcher', title: 'Part of one suite', body: 'The same company is the sample in Pentarch CRM and Pentarch Books. Larger orders link to the deal won in CRM, and every invoice is reconciled in Books.', before: () => go('') },
  { sel: '.topbar-right', title: 'Help and demo data', body: 'Restart this tour from Help, switch to dark mode, or reset the sample company at any time. Your changes are kept in this browser only.', before: () => go('') },
];

function Launcher() {
  const c = company();
  const counts = {
    crm: store.where('leads', (l) => !['won', 'lost'].includes(l.stage)).length,
    sales: store.where('saleOrders', (s) => ['draft', 'sent'].includes(s.state)).length,
    accounting: store.where('statementLines', (l) => l.state === 'open').length,
    inventory: store.where('pickings', (p) => p.state === 'ready').length,
    purchase: store.where('purchaseOrders', (p) => p.state === 'rfq').length,
    projects: store.where('projects', (p) => p.state === 'active').length,
    employees: store.where('leaves', (l) => l.state === 'submitted').length,
    expenses: store.where('expenses', (x) => x.state === 'submitted').length,
    helpdesk: store.where('tickets', (t) => t.stage !== 'Solved').length,
    pos: store.where('posSessions', (s) => s.state === 'open').length,
  };
  const hint = { pos: 'till open', crm: 'open opportunities', sales: 'quotations', accounting: 'to reconcile', inventory: 'transfers ready', purchase: 'RFQs', projects: 'active jobs', employees: 'leave to approve', expenses: 'claims to approve', helpdesk: 'open tickets' };
  return html`<div class="launch-wrap"><div class="launch-head"><div><span class="eyebrow">${c.name}</span><h1>Good ${new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 17 ? 'afternoon' : 'evening'}</h1></div><p class="muted">Signed in as ${currentUser()?.name} (${currentUser()?.roleLabel}). Sample data stays in this browser.</p></div>
    <div class="launcher">${APPS.filter((a) => level(currentUser()?.access, a.k)).map((a) => html`<a class="app-tile" data-app=${a.k} href=${'#/' + a.k + '/' + a.menus[0][0]}><span class="app-ic" style=${`--c:${a.c}`}><${Icon} n=${a.icon} size=${26} /></span><span class="app-n">${a.name}</span>${counts[a.k] ? html`<span class="app-c">${counts[a.k]} ${hint[a.k]}</span>` : html`<span class="app-c"> </span>`}</a>`)}</div></div>`;
}

function Shell() {
  useStore(store);
  useEffect(() => { if (currentId === 'main') syncStatus(store); }, [store.version]);
  const route = useRoute();
  const mobile = useMobile();
  const [menuOpen, setMenuOpen] = useState(false);
  const [tour, setTour] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const MAXNAV = window.innerWidth < 1280 ? 5 : 7;
  useEffect(() => { if (!localStorage.getItem(KEY + '-tour')) setTimeout(() => setTour(true), 600); }, []);
  useEffect(() => { setMenuOpen(false); setMoreOpen(false); window.scrollTo(0, 0); }, [route.parts.join('/')]);
  const [appK, screen, id] = route.parts;
  const app = APPS.find((a) => a.k === appK);
  routeApp = app ? app.k : '';
  const me = currentUser(); const lvl = app ? level(me?.access, app.k) : 'w';
  const [userOpen, setUserOpen] = useState(false);
  const signIn = (u) => { store.quiet(() => store.setting('currentUser', u.id)); store.log('signin', { role: ONE_ROLES[u.access]?.label }); setUserOpen(false); toast(`Signed in as ${u.name}, ${ONE_ROLES[u.access]?.label}`); };
  let View = null;
  if (app) { if (id && app.detail && app.detail[screen]) View = app.detail[screen]; else View = (app.menus.find((m) => m[0] === screen) || app.menus[0])[2]; }
  const resetDemo = async () => { if (await confirmBox('Reset demo data?', 'This removes your changes and reloads the sample company.', 'Reset data', true)) { await persist.clear(); store.reset(); op.migrateErp(store); toast('Sample data restored'); go(''); } };
  return html`<div class="shell">
    <header class="topbar">
      <a class="home-btn" href="#/" aria-label="All apps"><${Icon} n="i-grid-3x3" size=${18} /></a>
      <a class="wordmark" href="#/"><b>Pentarch</b><span>One</span></a>
      ${app && html`<span class="app-name">${app.name}</span>`}
      ${app && !mobile && html`<nav class="navmenu">${app.menus.slice(0, MAXNAV).map(([k, label]) => html`<a class=${screen === k || (!screen && k === app.menus[0][0]) ? 'on' : ''} href=${`#/${app.k}/${k}`}>${label}</a>`)}
        ${app.menus.length > MAXNAV && html`<div class="help-wrap"><button class=${'navmore' + (app.menus.slice(MAXNAV).some(([k]) => k === screen) ? ' on' : '')} onClick=${() => setMoreOpen(!moreOpen)}>${app.menus.slice(MAXNAV).find(([k]) => k === screen)?.[1] || 'More'} <${Icon} n="i-chevron-down" size=${14} /></button>
          ${moreOpen && html`<div class="dropdown left" onClick=${() => setMoreOpen(false)}>${app.menus.slice(MAXNAV).map(([k, label]) => html`<a href=${`#/${app.k}/${k}`}>${label}</a>`)}</div>`}</div>`}</nav>`}
      <span class="grow"></span>
      <div class="topbar-right">
        ${app && mobile && html`<button class="icon-btn" aria-label="Menu" onClick=${() => setMenuOpen(!menuOpen)}><${Icon} n="i-menu" size=${18} /></button>`}
        <div class="help-wrap"><button class="icon-btn" aria-label="Help" onClick=${() => setHelpOpen(!helpOpen)}><${Icon} n="i-circle-help" size=${18} /></button>
          ${helpOpen && html`<div class="dropdown" onClick=${() => setHelpOpen(false)}><button onClick=${() => setTour(true)}><${Icon} n="i-route" /> Restart the tour</button><button onClick=${() => { const t = toggleTheme(KEY + '-theme'); toast(t === 'dark' ? 'Dark mode on' : 'Light mode on'); }}><${Icon} n="i-moon" /> Light / dark mode</button><button onClick=${resetDemo}><${Icon} n="i-rotate-ccw" /> Reset demo data</button><a href="#/settings/data"><${Icon} n="i-shield-check" /> Accounting checks</a></div>`}</div>
        <div class="help-wrap"><button class="user-chip" aria-label="Account" onClick=${() => setUserOpen(!userOpen)}><span class="uc-av">${(me?.name || '?').split(' ').map((w) => w[0]).slice(0, 2).join('')}</span>${!mobile && html`<span class="uc-t"><b>${company().short}</b><span>${me?.name}</span></span>`}<${Icon} n="i-chevron-down" size=${14} /></button>
          ${userOpen && html`<div class="dropdown user-menu"><div class="um-h">Company</div>${reg.map((c) => html`<button onClick=${() => { setUserOpen(false); if (c.id !== currentId) S.companies.switchTo(c.id); }}><${Icon} n=${c.id === currentId ? 'i-circle-check' : 'i-building-2'} /> ${c.name}</button>`)}<a href="#/settings/companies" onClick=${() => setUserOpen(false)}><${Icon} n="i-plus" /> Manage companies</a>
            <div class="um-h">Sign in as (sample users)</div>${store.where('users', (u) => u.active !== false).map((u) => html`<button onClick=${() => signIn(u)}><${Icon} n=${u.id === me?.id ? 'i-circle-check' : 'i-user'} /> <span><b>${u.name}</b><br /><span class="small muted">${ONE_ROLES[u.access]?.label}</span></span></button>`)}</div>`}</div>
      </div>
    </header>
    ${app && mobile && menuOpen && html`<nav class="mnav">${app.menus.map(([k, label]) => html`<a class=${screen === k ? 'on' : ''} href=${`#/${app.k}/${k}`}>${label}</a>`)}<a href="#/"><${Icon} n="i-grid-3x3" /> All apps</a></nav>`}
    <main>${app ? html`<div class="page">${!lvl ? html`<div class="empty"><${Icon} n="i-lock" size=${30} /><h2>No access to ${app.name}</h2><p>${me?.name} is signed in as ${me?.roleLabel}, which does not include ${app.name}. Sign in as another user from the account menu.</p><a class="btn" href="#/">Back to apps</a></div>`
      : html`${lvl === 'r' && html`<div class="note warn ro-note"><${Icon} n="i-eye" /><span>View only: ${me?.roleLabel} can see ${app.name} but not change it. Changes are refused and nothing is saved.</span></div>`}<${View} key=${route.parts.join('/')} store=${store} route=${route} id=${id} app=${app.k} screen=${screen || app.menus[0][0]} />${id && id !== 'new' && HIST[`${app.k}/${screen}`] && html`<${r2.History} key=${'h' + route.parts.join('/')} table=${HIST[`${app.k}/${screen}`]} id=${id} />`}`}</div>` : html`<${Launcher} />`}</main>
    <footer class="foot"><span><b>Pentarch One</b> by Pentarch Systems</span><span class="muted">Demo build · sample data only · integrations marked “demo” are simulated</span></footer>
    <${Toasts} /><${ModalHost} /><${Tour} steps=${TOUR} storageKey=${KEY + '-tour'} open=${tour} onClose=${() => setTour(false)} />
  </div>`;
}

async function boot() {
  initTheme(KEY + '-theme');
  await openCompany(curCo());
  const root = document.getElementById('app'); root.textContent = ''; // drop the 'Loading' placeholder
  render(html`<${Shell} />`, root);
}
boot();
