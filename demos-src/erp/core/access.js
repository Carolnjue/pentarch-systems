// Roles, permissions and the audit trail, shared by Pentarch One, Books and CRM.
export class PermissionError extends Error { constructor(m) { super(m); this.permission = true; } }

// Pentarch One: access per app. 'w' = view and change, 'r' = view only, missing = no access.
export const ONE_ROLES = {
  admin: { label: 'Administrator', apps: { crm: 'w', sales: 'w', accounting: 'w', inventory: 'w', purchase: 'w', pos: 'w', projects: 'w', employees: 'w', payroll: 'w', expenses: 'w', helpdesk: 'w', settings: 'w' } },
  accountant: { label: 'Accountant', apps: { crm: 'r', sales: 'r', accounting: 'w', inventory: 'r', purchase: 'w', pos: 'r', projects: 'r', employees: 'r', payroll: 'w', expenses: 'w', helpdesk: 'r', settings: 'w' } },
  sales: { label: 'Sales', apps: { crm: 'w', sales: 'w', accounting: 'r', inventory: 'r', pos: 'w', projects: 'r', helpdesk: 'w' } },
  stores: { label: 'Storekeeper', apps: { sales: 'r', inventory: 'w', purchase: 'w', pos: 'w', projects: 'r' } },
  projects: { label: 'Projects lead', apps: { crm: 'r', sales: 'r', inventory: 'w', purchase: 'r', projects: 'w', expenses: 'w', helpdesk: 'w' } },
  hr: { label: 'HR and payroll', apps: { employees: 'w', payroll: 'w', expenses: 'w', projects: 'r' } },
  auditor: { label: 'External auditor (read only)', apps: { crm: 'r', sales: 'r', accounting: 'r', inventory: 'r', purchase: 'r', pos: 'r', projects: 'r', employees: 'r', payroll: 'r', expenses: 'r', helpdesk: 'r', settings: 'r' } },
};
export const BOOKS_ROLES = {
  owner: { label: 'Owner / treasurer', write: true, settings: true },
  bookkeeper: { label: 'Bookkeeper', write: true, settings: false },
  viewer: { label: 'Viewer (board member, donor, auditor)', write: false, settings: false },
};
export const CRM_ROLES = {
  manager: { label: 'Sales manager', team: true, settings: true },
  agent: { label: 'Sales agent', team: false, settings: false },
};

export const level = (role, app) => (ONE_ROLES[role]?.apps || {})[app] || null;

// Wire a store to the signed-in user: permission checks before every change and an audit entry after it.
export function attachAccess(store, { currentUser, canWrite, context }) {
  store.setGuard(() => { const why = canWrite(); if (why !== true) throw new PermissionError(why); });
  store.setAuditor((e) => {
    if (['layers', 'stockMoves', 'audit'].includes(e.table)) return;
    const u = currentUser();
    store.db.audit.push({ id: store.db.meta.nextId++, at: new Date().toISOString(), userId: u?.id ?? null, userName: u?.name || 'System', role: u?.roleLabel || '', where: context(), ...e });
    if (store.db.audit.length > 5000) store.db.audit.splice(0, store.db.audit.length - 5000);
  });
}
export const ACTION_LABEL = { create: 'Created', update: 'Changed', delete: 'Deleted', action: 'Action', signin: 'Signed in' };
export const TABLE_LABEL = { invoices: 'Invoice / bill', saleOrders: 'Sales order', purchaseOrders: 'Purchase order', payments: 'Payment', moves: 'Journal entry', partners: 'Contact', products: 'Product', pickings: 'Transfer', employees: 'Employee', payruns: 'Pay run', expenses: 'Expense', leads: 'Lead', tickets: 'Ticket', projects: 'Job', tasks: 'Task', timesheets: 'Timesheet', accounts: 'Account', settings: 'Setting', statementLines: 'Statement line', leaves: 'Leave', assets: 'Asset', users: 'User', boms: 'Bill of materials', mos: 'Manufacturing order', posSessions: 'POS session', money: 'Cashbook entry', contacts: 'Contact', recurring: 'Recurring invoice', members: 'Member', loans: 'Loan', funds: 'Fund code', budgets: 'Budget line', deals: 'Deal', quotes: 'Quote', activities: 'Activity', messages: 'Message', targets: 'Target', companies: 'Organisation', layers: 'Valuation layer', stockMoves: 'Stock move' };
