// Pentarch Payroll & HR: app shell and routing.
import { html, render, Icon, useStore, useRoute, useState, useEffect, go, Toasts, ModalHost, Tour, initTheme, toggleTheme, confirmBox, toast, useMobile } from '../shared/ui.js';
import { createStore } from '../core/store.js';
import { S, op, me, co, initials } from './common.js';
import * as D from './dash.js';
import * as R from './runs.js';
import * as PE from './people.js';
import * as RT from './returns.js';
import * as LV from './leave.js';
import * as ES from './ess.js';

const KEY = 'pentarch-payroll-v1';
const store = createStore({ key: KEY, tables: op.TABLES, seed: (s) => op.seed(s) });
S.store = store;
window.pentarchDemo = { store, op };

const NAV = [
  { h: 'Payroll', items: [['', 'Overview', 'i-layout-dashboard', D.Overview, 'view-pay'], ['runs', 'Pay runs', 'i-banknote', R.Runs, 'view-pay'], ['returns', 'Statutory returns', 'i-landmark', RT.Returns, 'view-pay'], ['remittances', 'Remittances', 'i-calendar-check', RT.Remittances, 'view-pay'], ['p9', 'P9 cards', 'i-file-badge', RT.P9, 'view-pay']] },
  { h: 'People', items: [['employees', 'Employees', 'i-users', PE.Employees, 'people'], ['leave', 'Leave', 'i-calendar-days', LV.Leave, null], ['attendance', 'Attendance', 'i-clock', LV.Attendance, 'attendance'], ['loans', 'Loans and advances', 'i-hand-coins', PE.Loans, 'view-pay']] },
  { h: 'My pay', items: [['me', 'My payslips and leave', 'i-circle-user', ES.Me, 'self']] },
  { h: 'Set-up', items: [['rules', 'Statutory rules', 'i-scale', PE.Rules, 'view-pay'], ['settings', 'Company and users', 'i-settings-2', PE.Settings, null]] },
];
const visible = (perm) => perm === null || perm === 'self' ? (perm === 'self' ? !!me().empId : true) : op.can(store, perm);

const TOUR = [
  { sel: '.page', title: 'Payroll for Kenyan employers', body: 'PAYE, SHIF, NSSF Tier I and II, Housing Levy and NITA, worked out for every employee from the rules in force for the month.', before: () => go('') },
  { sel: '.runbar, .page', title: 'Prepare, approve, pay', body: 'The payroll officer prepares and submits; a director approves. The person who prepared a run cannot approve it, the same maker and checker split banks and M-Pesa use.', before: () => go('runs') },
  { sel: '.page', title: 'Returns in KRA’s layout', body: 'P10 in the columns of KRA’s PAYE return, SHIF and NSSF schedules, and a remittance tracker with due dates and penalties, so nothing deducted is left unpaid.', before: () => go('returns') },
  { sel: '.user-btn', title: 'See it as each person', body: 'Sign in as the director, a line manager or an employee from this menu. Employees see only their own payslips, P9 and leave.', before: () => go('') },
];

function Shell() {
  useStore(store);
  const r = useRoute(); const mobile = useMobile(1024);
  const [menu, setMenu] = useState(false); const [tour, setTour] = useState(false); const [help, setHelp] = useState(false); const [acct, setAcct] = useState(false);
  const [k, id] = r.parts; const key = k || '';
  useEffect(() => { if (!localStorage.getItem(KEY + '-tour')) setTimeout(() => setTour(true), 700); }, []);
  useEffect(() => { setMenu(false); setHelp(false); setAcct(false); window.scrollTo(0, 0); }, [r.parts.join('/')]);
  const u = me(); const c = co();
  const items = NAV.flatMap((g) => g.items);
  const found = items.find(([kk]) => kk === key);
  let View = found && visible(found[4]) ? found[3] : null;
  if (!View) View = op.can(store, 'view-pay') ? D.Overview : u.role === 'manager' ? LV.Leave : ES.Me;
  if (key === 'runs' && id) View = op.can(store, 'view-pay') ? R.RunDetail : ES.Me;
  if (key === 'employees' && id) View = op.can(store, 'people') ? PE.EmployeeDetail : ES.Me;
  const pendingLeave = store.where('leaves', (l) => l.status === 'pending' && op.canDecide(store, l)).length;
  const runWaiting = store.where('payruns', (x) => (x.status === 'submitted' && op.can(store, 'approve')) || (x.status === 'approved' && op.can(store, 'pay'))).length;
  const cnt = { leave: pendingLeave, runs: runWaiting };
  const reset = async () => { if (await confirmBox('Reset the demo?', 'This removes your changes and reloads the sample company.', 'Reset demo', true)) { localStorage.removeItem(KEY); store.reset(); toast('Sample data restored'); go(''); } };
  const signIn = (x) => { store.quiet(() => store.setting('user', x.id)); setAcct(false); toast(`Signed in as ${x.name}, ${op.ROLES[x.role].label}`); go(''); };
  const side = html`<a class="brandmark" href="#/"><span class="bm-ic">P</span><span class="bm-t"><b>Pentarch Payroll & HR</b><span>by Pentarch Systems</span></span></a>
    ${NAV.map((g) => { const its = g.items.filter(([, , , , perm]) => visible(perm)); return its.length ? html`<div class="navgroup"><h4>${g.h}</h4>${its.map(([kk, label, ic]) => html`<a href=${'#/' + kk} class=${key === kk ? 'on' : ''} onClick=${() => setMenu(false)}><${Icon} n=${ic} size=${17} />${label}${cnt[kk] ? html`<span class="cnt">${cnt[kk]}</span>` : ''}</a>`)}</div>` : ''; })}
    <div class="side-foot">${c.name}<br />${c.town} · PIN ${c.pin}</div>`;
  return html`<div class="shell">
    <div class="demo-strip"><b>Demo</b> · sample company and people are fictional · bank and M-Pesa payments are simulated · nothing is filed with KRA, SHA or NSSF</div>
    ${!mobile && html`<aside class="side" aria-label="Main menu">${side}</aside>`}
    ${mobile && menu && html`<div class="mnav-back" onClick=${() => setMenu(false)}></div><nav class="mnav" aria-label="Main menu">${side}</nav>`}
    <header class="topbar">
      ${mobile && html`<button class="icon-btn" aria-label="Open menu" onClick=${() => setMenu(true)}><${Icon} n="i-menu" size=${20} /></button>`}
      <b class="tb-co" style="font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${c.short}</b>
      <span class="grow"></span>
      <div class="help-wrap"><button class="icon-btn" aria-label="Help and settings" onClick=${() => setHelp(!help)}><${Icon} n="i-circle-help" size=${19} /></button>
        ${help && html`<div class="dropdown"><button onClick=${() => { setHelp(false); setTour(true); }}><${Icon} n="i-route" /> Restart the tour</button><button onClick=${() => { const t = toggleTheme(KEY + '-theme'); toast(t === 'dark' ? 'Dark mode on' : 'Light mode on'); }}><${Icon} n="i-moon" /> Light / dark mode</button><button onClick=${reset}><${Icon} n="i-rotate-ccw" /> Reset demo</button></div>`}</div>
      <div class="help-wrap"><button class="client-btn user-btn" aria-label="Switch user" onClick=${() => setAcct(!acct)}><span class="cb-av">${initials(u.name)}</span>${!mobile && html`<span class="cb-t"><b>${u.name}</b><span>${op.ROLES[u.role].label}</span></span>`}<${Icon} n="i-chevron-down" size=${15} /></button>
        ${acct && html`<div class="dropdown"><div class="um-h">Sign in as (sample users)</div>${store.all('users').map((x) => html`<button onClick=${() => signIn(x)}><${Icon} n=${x.id === u.id ? 'i-circle-check' : 'i-user'} /><span><b>${x.name}</b><br /><span class="small muted">${op.ROLES[x.role].label}</span></span></button>`)}</div>`}</div>
    </header>
    <main><div class="page"><${View} key=${r.parts.join('/') + JSON.stringify(r.query) + u.id} id=${id} route=${r} /></div></main>
    <footer class="foot"><span><b>Pentarch Payroll & HR</b> by Pentarch Systems</span><span>Demo build · rates checked December 2026 · see Statutory rules for sources</span></footer>
    <${Toasts} /><${ModalHost} /><${Tour} steps=${TOUR} storageKey=${KEY + '-tour'} open=${tour} onClose=${() => setTour(false)} />
  </div>`;
}

function boot() {
  initTheme(KEY + '-theme');
  let data = null; try { data = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { data = null; }
  store.init(data && data.meta && data.employees?.length ? data : null);
  let t = null; store.setPersist((db) => { clearTimeout(t); t = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { console.warn('could not save', e); } }, 200); });
  if (!data) localStorage.setItem(KEY, JSON.stringify(store.db));
  const root = document.getElementById('app'); root.textContent = '';
  render(html`<${Shell} />`, root);
}
boot();
