// حساباتي — الواجهات
import * as L from './ledger.js';
import * as F from './format.js';
import * as DB from './store.js';
import * as SEC from './security.js';
import * as Cloud from './cloud.js';

const APP_VERSION = '1.4.0';
const $app = document.getElementById('app');
const { money, esc, PLACE_NAME, CUR_NAME, SYMBOL } = F;

// ---------------------------------------------------------------- الحالة
const S = { settings: null, security: null, accounts: [], categories: [], transactions: [], gold: [], goldPlaces: [], subs: [], c: null, g: null };
let route = { name: 'boot', params: {} };
let stack = [];
const ui = {
  debtsTab: 'receivable', historyFilter: 'all', historyLimit: 150,
  reportMonth: F.today().slice(0, 7), reportCur: 'ILS', catKind: 'expense',
  unlocked: false, hiddenAt: 0, afterUnlock: null,
  pin: null, setup: null, draft: null, formError: '', browserOk: false,
};

const uid = (p = 'id') => p + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const recompute = () => { S.c = L.compute(S); S.g = L.goldCompute(S.gold || []); };
const accName = (id) => (id === L.ME ? 'مالي' : (S.accounts.find((a) => a.id === id) || {}).name || 'حساب محذوف');
const catName = (id) => (S.categories.find((c) => c.id === id) || {}).name || 'أخرى';
const n = (minor, cur, sign) => `<span class="num${minor < 0 ? ' neg' : ''}">${money(minor, cur, sign)}</span>`;
const nPlain = (minor, cur, sign, cls = '') => `<span class="num ${cls}">${money(minor, cur, sign)}</span>`;
const pair = (o) => `<div class="amounts">${n(o.USD, 'USD')}${n(o.ILS, 'ILS')}</div>`;
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = () => window.navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;

// ---------------------------------------------------------------- الأيقونات
const I = (d, extra = '') => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${d}</svg>`;
const APP_MARK = `<div class="app-mark" aria-hidden="true"><svg viewBox="0 0 100 100" width="84" height="84"><rect x="26" y="22" width="40" height="16" rx="4" fill="#D9A55B"/><rect x="18" y="31" width="64" height="47" rx="9" fill="#F6EBDD"/><rect x="50" y="45" width="32" height="19" rx="6" fill="#2E7A72"/><circle cx="60" cy="54.5" r="4.5" fill="#F6EBDD"/></svg></div>`;
const ICON = {
  home: I('<path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>'),
  others: I('<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.8-3 3-4.6 5.5-4.6s4.7 1.6 5.5 4.6M15.5 5.2a3 3 0 0 1 0 5.6M17 14.6c1.9.5 3.1 2 3.6 4.4"/>'),
  debts: I('<path d="M7 7h12l-3-3M17 17H5l3 3"/>'),
  reports: I('<path d="M5 20V11M12 20V5M19 20v-6"/>'),
  subs: I('<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4M16 3v4M4 10h16"/><path d="M9.5 14.5l1.8 1.8 3.4-3.4"/>'),
  plus: I('<path d="M12 6v12M6 12h12"/>', 'stroke-width="2"'),
  settings: I('<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>'),
  back: I('<path d="M10 6l6 6-6 6"/>'),
  chev: I('<path d="M14 6l-6 6 6 6"/>', 'class="chev"'),
  close: I('<path d="M6 6l12 12M18 6L6 18"/>'),
  edit: I('<path d="M5 19h4L19 9l-4-4L5 15z"/>'),
  down: I('<path d="M12 5v14M6 13l6 6 6-6"/>'),
  up: I('<path d="M12 19V5M6 11l6-6 6 6"/>'),
  swap: I('<path d="M7 7h12l-3-3M17 17H5l3 3"/>'),
  cart: I('<path d="M5 8h14l-1.5 11h-11z"/><path d="M9 8a3 3 0 0 1 6 0"/>'),
  check: I('<path d="M5 12l4 4 10-10"/>'),
  info: I('<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>'),
  cloud: I('<path d="M7 18a4.5 4.5 0 0 1-.5-8.97A6 6 0 0 1 18 8.5a4.75 4.75 0 0 1-.5 9.5z"/><path d="M9.5 13.5l2 2 3.5-3.5"/>'),
  cloudDown: I('<path d="M7 17a4.5 4.5 0 0 1-.5-8.97A6 6 0 0 1 18 7.5a4.75 4.75 0 0 1 1.6 9.2"/><path d="M12 11v9M9 17l3 3 3-3"/>'),
  key: I('<circle cx="8" cy="15" r="4"/><path d="M11 12l8-8M16 7l2 2M14 9l2 2"/>'),
  eye: I('<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
  logout: I('<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3"/><path d="M10 16l-4-4 4-4M6 12h10"/>'),
  lock: I('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
  face: I('<path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"/><path d="M9 9.5v1M15 9.5v1M12 9.5v3.5h-1M9.5 15.5c1.4 1 3.6 1 5 0"/>'),
  del: I('<path d="M9 6h11v12H9l-5-6z"/><path d="M12.5 9.5l5 5M17.5 9.5l-5 5"/>'),
  download: I('<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>'),
  upload: I('<path d="M12 15V4M7 9l5-5 5 5M5 20h14"/>'),
  trash: I('<path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/>'),
  gold: I('<path d="M3 18l2.5-6h5L13 18z"/><path d="M11 18l2.5-6h5L21 18z"/><path d="M7 11l2.5-6h5L17 11z"/>'),
};

// ---------------------------------------------------------------- التنقل
function go(name, params = {}) { stack.push(route); route = { name, params }; render(true); }
function replace(name, params = {}) { route = { name, params }; render(true); }
function back() { route = stack.pop() || { name: 'home', params: {} }; render(true); }
function tab(name) { stack = []; route = { name, params: {} }; render(true); }

const TAB_OF = {
  home: 'home', history: 'home', settings: 'home', categories: 'home', trash: 'home', rate: 'home',
  others: 'others', account: 'others', debts: 'debts', debt: 'debts', person: 'debts', reports: 'home', gold: 'home', subs: 'subs', sync: 'home',
};

function render(scrollTop = false) {
  const view = VIEWS[route.name] || VIEWS.home;
  let html;
  try { html = view(route.params || {}); } catch (e) { console.error(e); html = errorView(e); }
  const t = TAB_OF[route.name];
  $app.innerHTML = html + (t ? tabbar(t) : '');
  if (scrollTop) window.scrollTo(0, 0);
  const auto = $app.querySelector('[data-autofocus]');
  if (auto && !isIOS()) auto.focus();
}

function tabbar(active) {
  const item = (key, label, icon) => `<button type="button" data-act="tab" data-to="${key}" ${active === key ? 'aria-current="page"' : ''}>${icon}<span>${label}</span></button>`;
  return `<nav class="tabbar" aria-label="التنقل الرئيسي">
    ${item('home', 'الرئيسية', ICON.home)}
    ${item('others', 'حسابات الآخرين', ICON.others)}
    <button type="button" data-act="newOp" aria-label="إضافة عملية"><span class="fab">${ICON.plus}</span></button>
    ${item('debts', 'الديون', ICON.debts)}
    ${item('subs', 'الاشتراكات', ICON.subs)}
  </nav>`;
}

const topbar = (title, right = '<span class="spacer44"></span>', backAct = 'back') =>
  `<header class="topbar"><button type="button" class="icon-btn" data-act="${backAct}" aria-label="رجوع">${ICON.back}</button><h1>${esc(title)}</h1>${right}</header>`;

function errorView(e) {
  return `<main class="screen no-tabs"><div class="error">حدث خطأ غير متوقع في عرض هذه الصفحة. بياناتك لم تتأثر.</div><button class="btn btn-secondary" data-act="tab" data-to="home">العودة إلى الرئيسية</button></main>`;
}

// ---------------------------------------------------------------- الإشعارات والنوافذ
let toastTimer = null;
function toast(msg, action) {
  document.querySelectorAll('.toast').forEach((t) => t.remove());
  const el = document.createElement('div');
  el.className = 'toast';
  el.setAttribute('role', 'status');
  el.textContent = msg;
  if (action) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = action.label;
    b.style.cssText = 'background:none;border:0;color:#9FD8CF;font-weight:600;margin-inline-start:12px;min-height:32px;font-size:14px';
    b.onclick = () => { el.remove(); action.fn(); };
    el.appendChild(b);
  }
  document.body.appendChild(el);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.remove(), action ? 6000 : 2600);
}

// openSheet({ title, text, input: {label, type, inputmode, value, placeholder}, actions: [{label, kind, fn, keepOpen}] })
function openSheet(opt) {
  closeSheet();
  const bd = document.createElement('div');
  bd.className = 'backdrop';
  bd.id = 'sheet';
  const sh = document.createElement('div');
  sh.className = 'sheet';
  sh.setAttribute('role', 'dialog');
  sh.setAttribute('aria-modal', 'true');
  if (opt.title) { const h = document.createElement('h3'); h.textContent = opt.title; sh.appendChild(h); }
  if (opt.html) { const d = document.createElement('div'); d.innerHTML = opt.html; sh.appendChild(d); }
  if (opt.text) { const p = document.createElement('p'); p.textContent = opt.text; sh.appendChild(p); }
  let input = null, err = null;
  if (opt.input) {
    const wrap = document.createElement('div');
    wrap.className = 'field stack';
    wrap.style.borderBottom = '0';
    const lab = document.createElement('label');
    lab.textContent = opt.input.label || '';
    lab.htmlFor = 'sheet-input';
    lab.className = 'hint';
    input = document.createElement('input');
    input.id = 'sheet-input';
    input.type = opt.input.type || 'text';
    if (opt.input.inputmode) input.inputMode = opt.input.inputmode;
    if (opt.input.autocomplete) input.autocomplete = opt.input.autocomplete;
    input.value = opt.input.value || '';
    input.placeholder = opt.input.placeholder || '';
    input.style.minHeight = '48px';
    wrap.append(lab, input);
    sh.appendChild(wrap);
  }
  err = document.createElement('div');
  err.className = 'error hidden';
  sh.appendChild(err);
  const setError = (m) => { err.textContent = m || ''; err.classList.toggle('hidden', !m); };
  for (const a of opt.actions || []) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn ' + (a.kind === 'primary' ? 'btn-primary' : a.kind === 'danger' ? 'btn-danger' : 'btn-secondary');
    b.textContent = a.label;
    b.onclick = async () => {
      if (b.disabled) return;
      b.disabled = true;
      try {
        const r = a.fn ? await a.fn(input ? input.value : undefined, setError) : undefined;
        if (r === false || a.keepOpen) { b.disabled = false; return; }
        // لا نغلق نافذة جديدة فُتحت أثناء تنفيذ الإجراء
        if (document.getElementById('sheet') === bd) closeSheet();
      } catch (e) { console.error(e); setError('حدث خطأ. حاولي مرة أخرى.'); b.disabled = false; }
    };
    sh.appendChild(b);
  }
  if (opt.cancel !== false) {
    const c = document.createElement('button');
    c.type = 'button';
    c.className = 'btn btn-secondary';
    c.textContent = opt.cancelLabel || 'إلغاء';
    c.onclick = closeSheet;
    sh.appendChild(c);
  }
  bd.appendChild(sh);
  bd.addEventListener('click', (e) => { if (e.target === bd) closeSheet(); });
  document.body.appendChild(bd);
  if (input && !isIOS()) input.focus();
  return { setError, input };
}
function closeSheet() { document.getElementById('sheet')?.remove(); }

// ---------------------------------------------------------------- الحفظ
async function persistTx(tx) {
  const err = L.validateTx(tx, S);
  if (err) return err;
  tx.updatedAt = Date.now();
  await DB.commit({ put: { transactions: [tx] } });
  const i = S.transactions.findIndex((t) => t.id === tx.id);
  if (i >= 0) S.transactions[i] = tx; else S.transactions.push(tx);
  recompute();
  return null;
}

async function trashTx(id) {
  const err = L.canDelete(id, S);
  if (err) { openSheet({ title: 'لا يمكن الحذف الآن', text: err, cancelLabel: 'حسناً' }); return false; }
  const tx = { ...S.transactions.find((t) => t.id === id), deleted: true, deletedAt: Date.now() };
  await DB.commit({ put: { transactions: [tx] } });
  S.transactions = S.transactions.map((t) => (t.id === id ? tx : t));
  recompute();
  toast('نُقلت العملية إلى المحذوفات', { label: 'تراجع', fn: () => restoreTx(id) });
  return true;
}

async function restoreTx(id) {
  const err = L.canRestore(id, S);
  if (err) { openSheet({ title: 'لا يمكن الاسترجاع', text: err, cancelLabel: 'حسناً' }); return false; }
  const tx = { ...S.transactions.find((t) => t.id === id), deleted: false };
  delete tx.deletedAt;
  await DB.commit({ put: { transactions: [tx] } });
  S.transactions = S.transactions.map((t) => (t.id === id ? tx : t));
  recompute();
  toast('استُرجعت العملية وعادت الأرصدة كما كانت');
  render();
  return true;
}

// ---------- الحذف النهائي من المحذوفات
function countLabel(n) {
  if (n === 1) return 'عملية واحدة';
  if (n === 2) return 'عمليتين';
  if (n <= 10) return n + ' عمليات';
  return n + ' عملية';
}
function confirmPurge(txIds, goldIds, all = false) {
  const set = L.purgeSet(txIds, S);
  const gset = goldIds.filter((id) => S.gold.some((g) => g.id === id && g.deleted));
  const n = set.length + gset.length;
  if (!n) return;
  const extra = set.length - txIds.length;
  const safe = 'أرصدتك لن تتغير، لأن المحذوفات لا تدخل في أي رصيد.';
  const text = all
    ? `ستُحذف ${countLabel(n)} نهائياً، ولن تستطيعي استرجاعها بعد ذلك. ${safe}`
    : (extra > 0 ? `هذا دَين، وستُحذف معه دفعاته المحذوفة (${countLabel(extra)}). ` : '') + `لن تستطيعي استرجاعها بعد ذلك. ${safe}`;
  openSheet({
    title: all ? 'إفراغ المحذوفات؟' : 'حذف نهائي؟',
    text,
    actions: [{ label: all ? 'إفراغ المحذوفات' : 'حذف نهائي', kind: 'danger', fn: async () => { closeSheet(); await purgeItems(set, gset); } }],
  });
}
async function purgeItems(txIds, goldIds) {
  const txRecs = S.transactions.filter((t) => t.deleted && txIds.includes(t.id));
  const gRecs = S.gold.filter((g) => g.deleted && goldIds.includes(g.id));
  if (!txRecs.length && !gRecs.length) return;
  await DB.commit({ del: { transactions: txRecs.map((t) => t.id), gold: gRecs.map((g) => g.id) } });
  S.transactions = S.transactions.filter((t) => !txRecs.includes(t));
  S.gold = S.gold.filter((g) => !gRecs.includes(g));
  recompute();
  render();
  const n = txRecs.length + gRecs.length;
  toast(n === 1 ? 'حُذفت نهائياً' : `حُذفت ${countLabel(n)} نهائياً`, { label: 'تراجع', fn: () => unpurge(txRecs, gRecs) });
}
async function unpurge(txRecs, gRecs) {
  await DB.commit({ put: { transactions: txRecs, gold: gRecs } });
  const tx = new Set(S.transactions.map((t) => t.id));
  const gs = new Set(S.gold.map((g) => g.id));
  S.transactions.push(...txRecs.filter((t) => !tx.has(t.id)));
  S.gold.push(...gRecs.filter((g) => !gs.has(g.id)));
  recompute();
  render();
  toast('أُعيدت إلى المحذوفات');
}

async function saveSettings(patch) {
  S.settings = { ...S.settings, ...patch };
  await DB.commit({ meta: { settings: S.settings } });
}
async function saveSecurity(patch) {
  S.security = { ...S.security, ...patch };
  await DB.commit({ meta: { security: S.security } });
}

// ---------------------------------------------------------------- وصف العمليات
function describe(t) {
  const place = PLACE_NAME[t.place] || '';
  let title = L.TYPE_LABELS[t.type], sub = '', icon = ICON.swap, ico = '', sign = 'never', cls = '';
  const d = t.debtId ? S.c.debtMap.get(t.debtId) : null;
  switch (t.type) {
    case 'expense': title = t.subName || catName(t.categoryId); sub = (t.subscriptionId ? 'اشتراك · ' : 'مصروف · ') + place; icon = t.subscriptionId ? ICON.subs : ICON.cart; sign = 'neg'; break;
    case 'income': title = catName(t.categoryId); sub = 'دخل · ' + place; icon = ICON.down; ico = 'in'; sign = 'pos'; break;
    case 'transfer': title = 'نقل' + (t.owner && t.owner !== L.ME ? ' · ' + accName(t.owner) : ''); sub = 'من ' + place + ' إلى ' + PLACE_NAME[t.placeTo]; cls = 'muted'; break;
    case 'exchange': {
      const r = L.exchangeRate(t);
      title = 'صرف ' + (t.currency === 'USD' ? 'دولار إلى شيكل' : 'شيكل إلى دولار') + (t.owner && t.owner !== L.ME ? ' · ' + accName(t.owner) : '');
      sub = 'أعطيتُ ' + money(t.amount, t.currency) + ' · بسعر ' + F.num(r, 4);
      icon = ICON.swap; ico = 'in';
      break;
    }
    case 'deposit': title = 'إيداع في حساب ' + accName(t.accountId); sub = 'حسابات الآخرين · ' + place; icon = ICON.down; ico = 'in'; sign = 'pos'; break;
    case 'withdraw': title = 'سحب من حساب ' + accName(t.accountId); sub = 'حسابات الآخرين · ' + place; icon = ICON.up; sign = 'neg'; break;
    case 'borrow': title = 'استلاف من ' + accName(t.accountId); sub = 'دَين عليّ · ' + place; ico = 'debt'; cls = 'warm'; break;
    case 'repay': title = 'إعادة إلى ' + accName(t.accountId); sub = 'سداد دَين · ' + place; icon = ICON.check; ico = 'debt'; break;
    case 'lend': title = 'إقراض ' + (t.person || ''); sub = (t.owner && t.owner !== L.ME ? 'من مال ' + accName(t.owner) : 'من مالي') + ' · ' + place; icon = ICON.up; ico = 'debt'; sign = 'neg'; break;
    case 'collect': title = 'دفعة من ' + (d ? d.person : 'مدين'); sub = 'سداد دَين · ' + place; icon = ICON.down; ico = 'in'; sign = 'pos'; break;
    case 'opening': title = 'رصيد افتتاحي' + (t.owner && t.owner !== L.ME ? ' · ' + accName(t.owner) : ''); sub = place; icon = ICON.down; ico = 'in'; break;
    case 'debt_open':
      title = t.debtKind === 'receivable' ? 'دَين قائم على ' + (t.person || '') : 'دَين قائم عليّ لـ ' + accName(t.accountId);
      sub = 'لا يغيّر أرصدة الأماكن'; ico = 'debt'; break;
  }
  if (t.rate && d && t.currency !== d.currency) sub += ' · بسعر ' + t.rate;
  if (t.note) sub += ' · ' + t.note;
  let amount;
  if (t.type === 'exchange') amount = nPlain(t.amountTo, t.currencyTo, 'always', 'pos');
  else if (sign === 'neg') amount = nPlain(-t.amount, t.currency);
  else if (sign === 'pos') amount = nPlain(t.amount, t.currency, 'always', 'pos');
  else amount = nPlain(t.amount, t.currency, 'never', cls === 'muted' ? 'muted' : '');
  return { title, sub, icon, ico, amount };
}

function txRow(t, act = 'txMenu') {
  const x = describe(t);
  return `<button type="button" class="tx" data-act="${act}" data-id="${esc(t.id)}">
    <span class="tx-ico ${x.ico}">${x.icon}</span>
    <span class="tx-main"><span class="tx-title">${esc(x.title)}</span><span class="tx-sub">${esc(x.sub)}</span></span>
    <span class="tx-amt">${x.amount}</span></button>`;
}

function txList(list, empty = 'لا توجد عمليات بعد.') {
  if (!list.length) return `<div class="card"><div class="empty">${empty}</div></div>`;
  return `<div class="card rows" style="padding:2px 14px">${list.map((t) => txRow(t)).join('')}</div>`;
}

function groupedTxList(list, act = 'txMenu') {
  if (!list.length) return `<div class="card"><div class="empty">لا توجد عمليات هنا.</div></div>`;
  let out = '', cur = null, buf = [];
  const flush = () => { if (buf.length) out += `<h2 class="group-title">${esc(F.relativeDay(cur))}</h2><div class="card" style="padding:2px 14px">${buf.join('')}</div>`; buf = []; };
  for (const t of list) {
    if (t.date !== cur) { flush(); cur = t.date; }
    buf.push(txRow(t, act));
  }
  flush();
  return out;
}

const sortedActive = () => L.activeTx(S).sort(L.byDateDesc());

// ---------------------------------------------------------------- الشاشات
const VIEWS = {};

VIEWS.boot = () => `<main class="lock">${APP_MARK}</main>`;

// ---------- القفل
function pinDots(len, filled) {
  return `<div class="pin-dots" aria-hidden="true">${Array.from({ length: len }, (_, i) => `<i class="${i < filled ? 'on' : ''}"></i>`).join('')}</div>`;
}
function pinpad(left) {
  const k = (v, label = v, cls = '', aria = '') => `<button type="button" class="${cls}" data-act="pin" data-k="${v}" ${aria ? `aria-label="${aria}"` : ''}>${label}</button>`;
  const nums = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => k(d)).join('');
  return `<div class="pinpad">${nums}${left || '<span></span>'}${k(0)}${k('del', ICON.del, 'ghost', 'حذف رقم')}</div>`;
}

VIEWS.lock = () => {
  const p = ui.pin;
  const sec = S.security;
  const waiting = sec.lockUntil && Date.now() < sec.lockUntil;
  const face = sec.faceIdCred
    ? `<button type="button" class="btn btn-primary" data-act="faceUnlock">${ICON.face}<span>افتحي بـ Face ID</span></button>` : '';
  return `<main class="lock">
    ${APP_MARK}
    <h1 class="title">حساباتي</h1>
    <p class="muted" style="display:flex;align-items:center;gap:6px;font-size:14px"><span class="ico" style="width:16px;height:16px">${ICON.lock}</span>اكتبي رمزك السري</p>
    <div id="pin-area" style="display:flex;flex-direction:column;gap:16px;align-items:center;width:100%">
      ${pinDots(sec.pinLength, p.value.length)}
      <p class="error ${p.error || waiting ? '' : 'hidden'}" id="pin-err">${esc(waiting ? waitMsg() : p.error)}</p>
      ${pinpad()}
    </div>
    <div style="width:100%;margin-top:auto">${face}</div>
  </main>`;
};
function waitMsg() {
  const s = Math.ceil((S.security.lockUntil - Date.now()) / 1000);
  return 'محاولات كثيرة. انتظري ' + s + ' ثانية ثم حاولي مرة أخرى.';
}

// ---------- أول تشغيل
VIEWS.install = () => `<main class="lock" style="gap:14px">
  ${APP_MARK}
  <h1 class="title">ثبّتي «حساباتي» أولاً</h1>
  <p class="muted" style="text-align:center;line-height:1.8">حتى تُحفظ بياناتك داخل التطبيق نفسه، افتحيه من أيقونته على الشاشة الرئيسية، لا من Safari.</p>
  <div class="card pad" style="width:100%;display:flex;flex-direction:column;gap:10px;font-size:15px;line-height:1.7">
    <div>1. اضغطي زر <b>المشاركة</b> في أسفل Safari (مربع فيه سهم للأعلى).</div>
    <div>2. اختاري <b>«إضافة إلى الشاشة الرئيسية»</b>.</div>
    <div>3. اضغطي <b>«إضافة»</b>، ثم افتحي «حساباتي» من أيقونته الجديدة.</div>
  </div>
  <button type="button" class="link-btn" data-act="browserAnyway" style="margin-top:auto">المتابعة في المتصفح للتجربة فقط</button>
</main>`;

VIEWS.setup = () => {
  const st = ui.setup;
  const steps = ['pin', 'faceid', 'rate', 'balances'];
  const idx = steps.indexOf(st.step);
  const dots = idx >= 0 ? `<div class="steps" aria-hidden="true">${steps.map((s, i) => `<i class="${i <= idx ? 'on' : ''}"></i>`).join('')}</div>` : '';
  if (st.step === 'welcome') {
    return `<main class="lock" style="justify-content:center">
      ${APP_MARK}
      <h1 class="title">حساباتي</h1>
      <p class="muted" style="text-align:center;line-height:1.8;max-width:320px">مالك، وأمانات الآخرين، والديون، كلٌّ في مكانه.</p>
      <div style="width:100%;margin-top:24px;display:flex;flex-direction:column;gap:10px">
        <button type="button" class="btn btn-primary" data-act="setupNext">ابدئي من جديد</button>
        <button type="button" class="btn btn-outline" data-act="syncRestoreStart">${ICON.cloudDown}<span>لدي حساب، استرجعي بياناتي</span></button>
      </div>
    </main>`;
  }
  if (st.step === 'pin') {
    const p = ui.pin;
    const confirm = p.mode === 'confirm';
    const len = confirm ? p.first.length : 6;
    const ok = !confirm && p.value.length >= 4
      ? `<button type="button" class="ghost" data-act="pin" data-k="ok" style="font-weight:600">تم</button>` : '';
    return `<main class="lock">
      ${dots}
      <h1 class="title" style="font-size:22px">${confirm ? 'أعيدي كتابة الرمز' : 'اختاري رمزاً سرياً'}</h1>
      <p class="muted" style="text-align:center;font-size:14px">${confirm ? 'للتأكد من أنه صحيح.' : 'من 4 إلى 6 أرقام، ثم اضغطي «تم». احفظيه في مكان آمن، فلا يمكن استعادته.'}</p>
      ${pinDots(len, p.value.length)}
      <p class="error ${p.error ? '' : 'hidden'}">${esc(p.error)}</p>
      ${pinpad(ok)}
    </main>`;
  }
  if (st.step === 'faceid') {
    return `<main class="lock" style="justify-content:center">
      ${dots}
      <div class="app-mark" aria-hidden="true" style="background:var(--accent-soft);color:var(--accent)"><span class="ico" style="width:44px;height:44px">${ICON.face}</span></div>
      <h1 class="title" style="font-size:22px">فتح التطبيق بـ Face ID</h1>
      <p class="muted" style="text-align:center;line-height:1.8">أسرع من كتابة الرمز في كل مرة. يبقى الرمز السري احتياطاً.</p>
      <p class="error ${st.error ? '' : 'hidden'}">${esc(st.error || '')}</p>
      <div style="width:100%;display:flex;flex-direction:column;gap:10px;margin-top:16px">
        <button type="button" class="btn btn-primary" data-act="setupFace">تفعيل Face ID</button>
        <button type="button" class="btn btn-secondary" data-act="setupNext">لاحقاً</button>
      </div>
    </main>`;
  }
  if (st.step === 'rate') {
    return `<main class="screen no-tabs" style="padding-top:calc(var(--safe-top) + 40px)">
      ${dots}
      <h1 class="title" style="text-align:center">سعر صرف الدولار</h1>
      <p class="muted" style="text-align:center">يُستخدم فقط لحساب «المجموع التقريبي». تستطيعين تغييره من الإعدادات في أي وقت.</p>
      <div class="card fields"><div class="field"><label for="rate">1 $ =</label><input id="rate" data-bind-setup="rate" inputmode="decimal" placeholder="مثلاً 3.70" value="${esc(st.rate || '')}" data-autofocus><span class="muted">₪</span></div></div>
      <p class="error ${st.error ? '' : 'hidden'}">${esc(st.error || '')}</p>
      <button type="button" class="btn btn-primary" data-act="setupNext">التالي</button>
    </main>`;
  }
  if (st.step === 'balances') {
    const f = (key, label) => `<div class="field"><label for="${key}">${label}</label><input id="${key}" data-bind-setup="${key}" inputmode="decimal" placeholder="0" value="${esc(st[key] || '')}"></div>`;
    return `<main class="screen no-tabs" style="padding-top:calc(var(--safe-top) + 40px)">
      ${dots}
      <h1 class="title" style="text-align:center">أموالك الشخصية الآن</h1>
      <p class="muted" style="text-align:center;line-height:1.7">اكتبي ما يخصّكِ أنتِ فقط في كل مكان. أموال الآخرين والديون تضيفينها بعد قليل من صفحاتها. يمكن ترك أي خانة فارغة.</p>
      <div class="card fields">
        ${f('bankUSD', 'البنك · دولار $')}
        ${f('bankILS', 'البنك · شيكل ₪')}
        ${f('jawwalILS', 'جوال باي · شيكل ₪')}
      </div>
      <p class="error ${st.error ? '' : 'hidden'}">${esc(st.error || '')}</p>
      <button type="button" class="btn btn-primary" data-act="setupFinish">إنهاء والبدء</button>
    </main>`;
  }
  return '';
};

// ---------- الرئيسية
VIEWS.home = () => {
  const c = S.c;
  const rate = S.settings.rate;
  const tc = S.settings.totalCurrency || 'USD';
  const approx = L.approxTotal(c.net, rate, tc);
  const recent = sortedActive().slice(0, 5);
  const banner = isIOS() && !isStandalone()
    ? `<div class="error">أنتِ تستخدمين التطبيق من Safari. البيانات هنا منفصلة عن التطبيق المثبّت على الشاشة الرئيسية.</div>` : '';
  const place = (key, cur) => `<button type="button" class="mini" data-act="placeInfo" data-place="${key}" data-cur="${cur}" style="text-align:right"><span class="lbl">${PLACE_NAME[key]} · ${CUR_NAME[cur]}</span><span class="val">${n(c.places[key][cur], cur)}</span></button>`;
  return `<main class="screen">
    <header class="topbar"><h1 class="title" style="text-align:right">حساباتي</h1><button type="button" class="icon-btn" data-act="go" data-to="settings" aria-label="الإعدادات">${ICON.settings}</button></header>
    ${banner}
    ${subsBanners()}
    <section class="hero" aria-label="صافي أموالي">
      <span class="lbl">صافي أموالي</span>
      <div class="hero-pair">
        <div><span class="sub">بالدولار</span><span class="big">${n(c.net.USD, 'USD')}</span></div>
        <span class="vline"></span>
        <div><span class="sub">بالشيكل</span><span class="big">${n(c.net.ILS, 'ILS')}</span></div>
      </div>
      <div class="hero-foot">
        <div style="display:flex;flex-direction:column;gap:2px"><span class="sub">المجموع التقريبي · بسعر ${esc(String(rate))}</span><span style="font-size:18px;font-weight:500"><span class="num">≈ ${money(Number.isFinite(approx) ? Math.round(approx / 100) * 100 : approx, tc)}</span></span></div>
        <button type="button" class="hero-btn" data-act="toggleTotal" aria-label="تبديل عملة المجموع"><span class="num">${tc === 'USD' ? '$ ⇄ ₪' : '₪ ⇄ $'}</span></button>
      </div>
    </section>
    <section class="card rows">
      <div class="row"><span class="row-label"><span class="dot" style="background:var(--accent)"></span><b style="font-weight:600">أموالي الشخصية</b></span>${pair(c.personal)}</div>
      <button type="button" class="row" data-act="tab" data-to="others"><span class="row-label"><span class="dot" style="background:var(--faint)"></span>محفوظ للآخرين</span>${pair(c.heldForOthers)}</button>
      <button type="button" class="row" data-act="debtsTab" data-tab="receivable"><span class="row-label"><span class="dot" style="background:#5FA89E"></span>لي عند الناس</span>${pair(c.receivableMine)}</button>
      <button type="button" class="row" data-act="debtsTab" data-tab="payable"><span class="row-label"><span class="dot" style="background:var(--warm-dot)"></span>عليّ</span>${pair(c.payable)}</button>
    </section>
    ${goldCard()}
    <section class="section">
      <h2 class="h2">أماكن المال</h2>
      <div class="grid3">${place('bank', 'USD')}${place('bank', 'ILS')}${place('jawwal', 'ILS')}</div>
    </section>
    <section class="section">
      <div class="section-head"><h2 class="h2">آخر العمليات</h2><button type="button" class="link-btn" data-act="go" data-to="history">عرض الكل</button></div>
      ${txList(recent, 'لا توجد عمليات بعد. اضغطي زر + لإضافة أول عملية.')}
    </section>
  </main>`;
};

// ---------- حسابات الآخرين
VIEWS.others = () => {
  const c = S.c;
  const cards = S.accounts.map((a) => {
    const x = c.accounts[a.id];
    const tags = [];
    for (const cur of L.CURRENCIES) if (x.owedByMe[cur]) tags.push(`<span class="tag warm">دَين عليّ ${nPlain(x.owedByMe[cur], cur)}</span>`);
    for (const cur of L.CURRENCIES) if (x.lentFromHer[cur]) tags.push(`<span class="tag">مُقرَض من هذا الحساب ${nPlain(x.lentFromHer[cur], cur)}</span>`);
    return `<button type="button" class="acc-card" data-act="openAccount" data-id="${esc(a.id)}">
      <span class="avatar" aria-hidden="true">${esc((a.name.trim()[0] || '؟'))}</span>
      <span class="acc-main"><span class="acc-name">${esc(a.name)}</span>${pair(x.fullRight)}${tags.length ? `<span style="display:flex;gap:6px;flex-wrap:wrap">${tags.join('')}</span>` : ''}</span>
      ${ICON.chev}</button>`;
  }).join('');
  return `<main class="screen">
    <header class="topbar"><h1 class="title" style="text-align:right">حسابات الآخرين</h1><button type="button" class="pill-btn" data-act="go" data-to="accountNew">${ICON.plus}حساب جديد</button></header>
    <section class="card rows">
      <div class="row"><b style="font-weight:600">حقوقهم الكاملة</b>${pair(c.fullRightTotal)}</div>
      <div class="row" style="font-size:13px;color:var(--muted)"><span>منها محفوظ فعلياً عندي</span>${pair(c.heldForOthers)}</div>
    </section>
    <div style="display:flex;flex-direction:column;gap:10px">${cards || `<div class="card"><div class="empty">لا توجد حسابات بعد. أضيفي أول حساب من زر «حساب جديد».</div></div>`}</div>
  </main>`;
};

VIEWS.account = ({ id }) => {
  const a = S.accounts.find((x) => x.id === id);
  if (!a) return errorView();
  const x = S.c.accounts[id];
  const list = sortedActive().filter((t) => t.accountId === id || t.owner === id || (t.debtId && (S.c.debtMap.get(t.debtId) || {}).owner === id));
  const dash = '<span class="muted">—</span>';
  const pr = (o) => `<div class="amounts">${o.USD ? n(o.USD, 'USD') : dash}${o.ILS ? n(o.ILS, 'ILS') : dash}</div>`;
  const tile = (act, label, icon, color) => `<button type="button" class="action-tile" data-act="${act}" data-id="${esc(id)}"><span style="color:${color};display:inline-flex">${icon}</span>${label}</button>`;
  return `<main class="screen">
    ${topbar(a.name, `<button type="button" class="icon-btn" data-act="go" data-to="accountEdit" data-id="${esc(id)}" aria-label="تعديل الحساب">${ICON.edit}</button>`)}
    <section class="hero"><span class="lbl">الحق الكامل</span>
      <div class="hero-pair"><div><span class="big">${n(x.fullRight.USD, 'USD')}</span></div><span class="vline"></span><div><span class="big">${n(x.fullRight.ILS, 'ILS')}</span></div></div>
    </section>
    <section class="card rows">
      <div class="row"><span>محفوظ عندي</span>${pr(x.held)}</div>
      <div class="row"><span>دَين عليّ</span>${pr(x.owedByMe)}</div>
      <div class="row"><span>مُقرَض من هذا الحساب</span>${pr(x.lentFromHer)}</div>
    </section>
    <div class="grid4">
      ${tile('accDeposit', 'إيداع', ICON.down, 'var(--accent)')}
      ${tile('accWithdraw', 'سحب', ICON.up, 'var(--accent)')}
      ${tile('accBorrow', 'استلاف', ICON.swap, 'var(--warm-dot)')}
      ${tile('accRepay', 'إعادة', ICON.check, 'var(--warm-dot)')}
    </div>
    <section class="section"><h2 class="h2">عمليات الحساب</h2>${txList(list, 'لا توجد عمليات لهذا الحساب بعد.')}</section>
  </main>`;
};

VIEWS.accountNew = () => {
  const d = ui.draft;
  const f = (key, label) => `<div class="field"><label for="${key}">${label}</label><input id="${key}" data-bind="${key}" inputmode="decimal" placeholder="0" value="${esc(d[key] || '')}"></div>`;
  return `<main class="screen no-tabs">
    ${topbar('حساب جديد')}
    <div class="card fields"><div class="field stack"><label for="accName" class="flabel">اسم الحساب</label><input id="accName" data-bind="name" value="${esc(d.name || '')}" placeholder="الاسم كما تريدين أن يظهر" data-autofocus maxlength="40"></div></div>
    <h2 class="h-small">المحفوظ عندك لهذا الحساب الآن (اختياري)</h2>
    <div class="card fields">${f('bankUSD', 'البنك · دولار $')}${f('bankILS', 'البنك · شيكل ₪')}${f('jawwalILS', 'جوال باي · شيكل ₪')}</div>
    <p class="hint">إن كان عليكِ دَين قديم لهذا الحساب، أضيفيه بعد ذلك من «الديون» ثم «دَين قائم».</p>
    <p class="error ${ui.formError ? '' : 'hidden'}">${esc(ui.formError)}</p>
    <button type="button" class="btn btn-primary" data-act="saveAccount">حفظ الحساب</button>
  </main>`;
};

VIEWS.accountEdit = ({ id }) => {
  const a = S.accounts.find((x) => x.id === id);
  if (!a) return errorView();
  return `<main class="screen no-tabs">
    ${topbar('تعديل الحساب')}
    <div class="card fields"><div class="field stack"><label for="accName" class="flabel">اسم الحساب</label><input id="accName" value="${esc(a.name)}" maxlength="40"></div></div>
    <p class="error ${ui.formError ? '' : 'hidden'}">${esc(ui.formError)}</p>
    <button type="button" class="btn btn-primary" data-act="renameAccount" data-id="${esc(id)}">حفظ الاسم</button>
    <button type="button" class="btn btn-danger" data-act="deleteAccount" data-id="${esc(id)}">حذف الحساب</button>
  </main>`;
};

// ---------- الديون
function debtCard(d) {
  const who = d.kind === 'receivable' ? d.person : accName(d.accountId);
  const tags = [];
  if (d.kind === 'receivable') tags.push(d.owner === L.ME ? '<span class="tag">من مالي</span>' : `<span class="tag green">من مال ${esc(accName(d.owner))} · لا يدخل في صافيك</span>`);
  else tags.push('<span class="tag warm">عليّ</span>');
  if (d.closed) tags.push('<span class="tag green">مسدَّد</span>');
  const pct = d.principal ? Math.max(0, Math.min(100, Math.round((d.paid / d.principal) * 100))) : 0;
  const payBtn = d.closed ? '' : `<button type="button" class="icon-btn" data-act="payDebt" data-id="${esc(d.id)}" aria-label="تسجيل دفعة">${ICON.plus}</button>`;
  const count = d.payments.length;
  const meta = count ? (count === 1 ? 'دفعة واحدة' : count === 2 ? 'دفعتان' : count + ' دفعات') : 'لا دفعات بعد';
  return `<article class="card debt-card ${d.kind === 'receivable' && d.owner !== L.ME ? 'foreign' : ''}">
    <div class="debt-top"><button type="button" class="debt-who" data-act="openDebt" data-id="${esc(d.id)}" style="background:none;border:0;padding:0;min-height:44px;text-align:right"><b>${esc(who)}</b>${tags.join('')}</button>${payBtn}</div>
    <div class="debt-mid"><span>${d.closed ? 'المبلغ' : 'متبقٍ'} <span class="num big">${money(d.closed ? d.principal : d.remaining, d.currency)}</span></span><span>${d.closed ? '' : 'من أصل ' + nPlain(d.principal, d.currency) + ' · '}${meta}</span></div>
    ${d.closed ? '' : `<div class="progress" aria-label="نسبة السداد ${pct}%"><i style="width:${pct}%"></i></div>`}
  </article>`;
}

VIEWS.debts = () => {
  const c = S.c;
  const t = ui.debtsTab;
  const seg = (k, label) => `<button type="button" data-act="debtsTab" data-tab="${k}" aria-pressed="${t === k}">${label}</button>`;
  let list = c.debts.filter((d) => d.closed);
  list.sort(L.byDateDesc());
  const groups = t === 'closed' ? [] : L.groupDebts(c.debts, t);
  let summary = '';
  if (t === 'receivable') summary = `<section class="card pad" style="display:flex;justify-content:space-between;align-items:center;gap:12px"><div style="display:flex;flex-direction:column"><b style="font-weight:600;font-size:14px">المتبقي لي</b><span class="hint">من مالي فقط</span></div><div class="amounts pos" style="font-size:16px;font-weight:600">${nPlain(c.receivableMine.USD, 'USD', 'never', 'pos')}${nPlain(c.receivableMine.ILS, 'ILS', 'never', 'pos')}</div></section>`;
  if (t === 'payable') summary = `<section class="card pad" style="display:flex;justify-content:space-between;align-items:center;gap:12px"><b style="font-weight:600;font-size:14px">المتبقي عليّ</b><div class="amounts" style="font-size:16px;font-weight:600;color:var(--warm)">${nPlain(c.payable.USD, 'USD')}${nPlain(c.payable.ILS, 'ILS')}</div></section>`;
  const empty = { receivable: 'لا توجد ديون لكِ عند أحد الآن.', payable: 'لا توجد ديون عليكِ الآن.', closed: 'لا توجد ديون مسدَّدة بعد.' }[t];
  return `<main class="screen">
    <header class="topbar"><h1 class="title" style="text-align:right">الديون</h1><button type="button" class="pill-btn" data-act="newDebt">${ICON.plus}دَين جديد</button></header>
    <div class="seg" role="group" aria-label="نوع الديون">${seg('receivable', 'لي عند الناس')}${seg('payable', 'عليّ')}${seg('closed', 'مسدَّدة')}</div>
    ${summary}
    <div style="display:flex;flex-direction:column;gap:10px">${(t === 'closed' ? list.map(debtCard) : groups.map(personCard)).join('') || `<div class="card"><div class="empty">${empty}</div></div>`}</div>
  </main>`;
};

// ---------- الديون حسب الشخص
function groupName(g) { return g.kind === 'receivable' ? g.person : accName(g.accountId); }
function findGroup(key) {
  const kind = key.startsWith('p:') ? 'receivable' : 'payable';
  return L.groupDebts(S.c.debts, kind).find((g) => g.key === key) || null;
}
function nonZero(o) { return L.CURRENCIES.filter((c) => o[c]).map((c) => n(o[c], c)).join(''); }
function approxLine(total) {
  const tc = S.settings.totalCurrency || 'USD';
  const other = tc === 'USD' ? 'ILS' : 'USD';
  if (!total[other]) return '';
  const a = L.approxTotal(total, S.settings.rate, tc);
  if (!Number.isFinite(a)) return '';
  return `<span class="num muted" style="font-size:13px">≈ ${money(Math.round(a / 100) * 100, tc)}</span>`;
}
function ownerRows(g) {
  if (g.kind !== 'receivable') return '';
  return g.owners.map(([owner, amt]) => `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:13px">
    <span class="muted">${owner === L.ME ? 'من مالي' : 'من أمانة ' + esc(accName(owner)) + ' <span class="tag green" style="font-size:11px">لا يدخل في صافيك</span>'}</span>
    <span class="amounts" style="font-size:13px">${nonZero(amt)}</span></div>`).join('');
}
function personCard(g) {
  const name = groupName(g);
  const rows = ownerRows(g);
  return `<article class="card debt-card">
    <div class="debt-top">
      <button type="button" class="debt-who" data-act="openPerson" data-key="${esc(g.key)}" style="background:none;border:0;padding:0;min-height:44px;text-align:right;gap:10px"><span class="avatar" style="width:40px;height:40px;font-size:16px" aria-hidden="true">${esc(name.trim()[0] || '؟')}</span><b style="font-size:16px">${esc(name)}</b>${g.kind === 'payable' ? '<span class="tag warm">عليّ</span>' : ''}</button>
      <button type="button" class="icon-btn" data-act="payPerson" data-key="${esc(g.key)}" aria-label="تسجيل دفعة">${ICON.plus}</button>
    </div>
    <div style="display:flex;align-items:baseline;justify-content:space-between;gap:8px;flex-wrap:wrap"><span class="amounts" style="font-size:18px;font-weight:600;justify-content:flex-start">${nonZero(g.total)}</span>${approxLine(g.total)}</div>
    ${rows ? `<div style="border-top:1px solid var(--line2);padding-top:8px;display:flex;flex-direction:column;gap:6px">${rows}</div>` : ''}
  </article>`;
}

VIEWS.person = ({ key }) => {
  const g = findGroup(key);
  if (!g) {
    return `<main class="screen">${topbar('الديون')}<div class="card"><div class="empty">سُدِّدت كل الديون هنا.</div></div></main>`;
  }
  const name = groupName(g);
  const rows = ownerRows(g);
  return `<main class="screen">
    ${topbar(name)}
    <section class="hero">
      <span class="lbl">${g.kind === 'receivable' ? 'المتبقي على ' + esc(name) : 'المتبقي عليّ لـ ' + esc(name)}</span>
      <div class="amounts" style="font-size:26px;font-weight:600;justify-content:flex-start;color:#fff">${L.CURRENCIES.filter((c) => g.total[c]).map((c) => `<span class="num">${money(g.total[c], c)}</span>`).join('')}</div>
      ${approxLine(g.total).replace('muted', 'sub')}
    </section>
    ${rows ? `<section class="card pad" style="display:flex;flex-direction:column;gap:8px">${rows}</section>` : ''}
    <button type="button" class="btn btn-primary" data-act="payPerson" data-key="${esc(g.key)}">${ICON.plus}<span>تسجيل دفعة</span></button>
    <section class="section"><h2 class="h2">أجزاء الدَّين</h2><div style="display:flex;flex-direction:column;gap:10px">${g.debts.map(debtCard).join('')}</div></section>
  </main>`;
};

VIEWS.debt = ({ id }) => {
  const d = S.c.debtMap.get(id);
  if (!d) return errorView();
  const who = d.kind === 'receivable' ? d.person : accName(d.accountId);
  const pct = d.principal ? Math.max(0, Math.min(100, Math.round((d.paid / d.principal) * 100))) : 0;
  const payments = d.payments.map((p) => p.tx);
  return `<main class="screen">
    ${topbar(who)}
    <section class="hero">
      <span class="lbl">${d.closed ? 'دَين مسدَّد بالكامل' : 'المتبقي'}</span>
      <span style="font-size:30px;font-weight:600"><span class="num">${money(d.closed ? 0 : d.remaining, d.currency)}</span></span>
      <div class="progress" style="background:rgba(255,255,255,.2)"><i style="width:${pct}%;background:#fff"></i></div>
      <div class="hero-foot" style="font-size:13px"><span>الأصل <span class="num">${money(d.principal, d.currency)}</span></span><span>المدفوع <span class="num">${money(d.paid, d.currency)}</span></span></div>
    </section>
    <section class="card rows">
      <div class="row"><span class="muted">النوع</span><span>${d.kind === 'receivable' ? 'دَين لي عند ' + esc(d.person) : 'دَين عليّ لحساب ' + esc(accName(d.accountId))}</span></div>
      ${d.kind === 'receivable' ? `<div class="row"><span class="muted">صاحب المال</span><span>${d.owner === L.ME ? 'مالي' : esc(accName(d.owner))}</span></div>` : ''}
      <div class="row"><span class="muted">التاريخ</span><span>${esc(F.dateLabel(d.date, true))}</span></div>
      ${d.note ? `<div class="row"><span class="muted">ملاحظة</span><span>${esc(d.note)}</span></div>` : ''}
    </section>
    ${d.closed ? '' : `<button type="button" class="btn btn-primary" data-act="payDebt" data-id="${esc(d.id)}">${ICON.plus}<span>تسجيل دفعة</span></button>`}
    <button type="button" class="btn btn-secondary" data-act="txMenu" data-id="${esc(d.id)}">خيارات الدَّين (تعديل أو حذف)</button>
    <section class="section"><h2 class="h2">الدفعات</h2>${txList(payments, 'لا دفعات بعد.')}</section>
  </main>`;
};

// ---------- نموذج العملية
function openDebtsFor(kind, extraId) {
  return S.c.debts.filter((d) => d.kind === kind && (!d.closed || d.id === extraId));
}
function debtOptionLabel(d) {
  const rest = money(d.remaining, d.currency);
  if (d.kind === 'receivable') return `${d.person} · متبقٍ ${rest}${d.owner !== L.ME ? ' · من مال ' + accName(d.owner) : ''}`;
  return `${accName(d.accountId)} · متبقٍ ${rest} · ${F.dateLabel(d.date)}`;
}

// جملة تشرح ما سيحدث قبل الحفظ (للإقراض والاستلاف)
function effectLine(d) {
  const a = F.parseAmount(d.amountStr);
  const amt = a > 0 ? money(a, d.currency) : 'المبلغ';
  const where = PLACE_NAME[d.place] || 'البنك';
  if (d.type === 'lend') {
    const from = d.owner === L.ME ? 'مالك' : 'مال ' + accName(d.owner);
    const forWhom = d.owner === L.ME ? 'لكِ' : 'لحساب ' + accName(d.owner);
    const who = (d.person || '').trim() || 'الشخص';
    return `يُخصم ${amt} من ${from} في ${where}، ويُسجَّل دَيناً ${forWhom} على ${who} حتى يُسدَّد.`;
  }
  if (d.type === 'borrow') {
    return `ينتقل ${amt} من مال ${accName(d.accountId)} إلى مالك في ${where}، ويُسجَّل دَيناً عليكِ له حتى تعيديه. يبقى حقه كاملاً.`;
  }
  return '';
}

function newDraft(preset = {}) {
  const d = {
    mode: 'add', id: null, createdAt: null, locked: !!preset.lockType,
    type: preset.type || 'expense', amountStr: '', currency: ui.lastCurrency || 'ILS', place: ui.lastPlace || 'bank', placeTo: 'jawwal',
    categoryId: null, accountId: preset.accountId || (S.accounts[0] || {}).id || null, owner: preset.owner || L.ME,
    person: '', debtId: preset.debtId || null, rateStr: String(S.settings.rate || ''), date: F.today(), note: '', amountToStr: '',
    debtKind: preset.debtKind || 'receivable', personKey: preset.personKey || null, debtNew: !!preset.debtNew,
  };
  normalizeDraft(d, true);
  return d;
}

function draftFromTx(t) {
  const d = {
    mode: 'edit', id: t.id, createdAt: t.createdAt, locked: true, type: t.type,
    amountStr: F.plainNumber(t.amount), currency: t.currency, place: t.place || 'bank', placeTo: t.placeTo || 'jawwal',
    categoryId: t.categoryId || null, accountId: t.accountId || (S.accounts[0] || {}).id || null, owner: t.owner || L.ME,
    person: t.person || '', debtId: t.debtId || null, rateStr: t.rate ? String(t.rate) : String(S.settings.rate || ''),
    date: t.date, note: t.note || '', debtKind: t.debtKind || 'receivable',
    amountToStr: t.amountTo ? F.plainNumber(t.amountTo) : '',
  };
  normalizeDraft(d, false);
  return d;
}

function normalizeDraft(d, fresh) {
  const ty = d.type;
  if (ty === 'expense' || ty === 'income') {
    const ok = S.categories.find((c) => c.id === d.categoryId && c.kind === ty);
    if (!ok) d.categoryId = (S.categories.find((c) => c.kind === ty) || {}).id || null;
  }
  if (['deposit', 'withdraw', 'borrow'].includes(ty) || (ty === 'debt_open' && d.debtKind === 'payable')) {
    if (!S.accounts.find((a) => a.id === d.accountId)) d.accountId = (S.accounts[0] || {}).id || null;
  }
  if (ty === 'repay' || ty === 'collect') {
    const kind = ty === 'repay' ? 'payable' : 'receivable';
    let list = openDebtsFor(kind, d.mode === 'edit' ? d.debtId : null);
    if (d.personKey) { const grp = findGroup(d.personKey); list = grp ? grp.debts : []; }
    let debt = list.find((x) => x.id === d.debtId);
    if (!debt && d.mode === 'add' && d.accountId && ty === 'repay') debt = list.find((x) => x.accountId === d.accountId);
    if (!debt) debt = list[0];
    d.debtId = debt ? debt.id : null;
    if (debt) {
      if (ty === 'repay') d.accountId = debt.accountId; else d.owner = debt.owner;
      if (fresh && d.mode === 'add') d.currency = debt.currency;
    }
  }
  const ownerMatters = ['transfer', 'exchange', 'lend', 'opening', 'collect'].includes(ty) || (ty === 'debt_open' && d.debtKind === 'receivable');
  if (!ownerMatters || !S.accounts.find((a) => a.id === d.owner)) d.owner = L.ME;
  if (ty === 'transfer') {
    d.currency = 'ILS';
    d.placeTo = d.place === 'bank' ? 'jawwal' : 'bank';
  }
  if (ty === 'exchange') {
    // الدولار في البنك دائماً، والشيكل في البنك أو جوال باي
    if (d.currency === 'USD') { d.place = 'bank'; if (!L.PLACES.includes(d.placeTo)) d.placeTo = 'bank'; }
    else d.placeTo = 'bank';
  }
  if (ty !== 'debt_open' && d.place === 'jawwal') d.currency = 'ILS';
}

function buildTx(d) {
  const amount = F.parseAmount(d.amountStr);
  if (!Number.isFinite(amount)) return { error: 'اكتبي المبلغ بالأرقام (حتى رقمين بعد الفاصلة).' };
  const old = d.id ? S.transactions.find((t) => t.id === d.id) : null;
  const tx = {
    id: d.id || uid('t'), type: d.type, amount, currency: d.currency, date: d.date,
    note: (d.note || '').trim().slice(0, 120), createdAt: d.createdAt || Date.now(), deleted: false,
  };
  if (old && old.deleted) tx.deleted = true;
  if (d.type !== 'debt_open') tx.place = d.place;
  switch (d.type) {
    case 'expense': case 'income': tx.categoryId = d.categoryId; break;
    case 'transfer': tx.placeTo = d.placeTo; tx.owner = d.owner; break;
    case 'exchange': {
      const amountTo = F.parseAmount(d.amountToStr);
      if (!Number.isFinite(amountTo)) return { error: 'اكتبي المبلغ الذي أخذتِه بالأرقام.' };
      tx.owner = d.owner; tx.placeTo = d.placeTo; tx.currencyTo = d.currency === 'USD' ? 'ILS' : 'USD'; tx.amountTo = amountTo;
      break;
    }
    case 'deposit': case 'withdraw': case 'borrow': tx.accountId = d.accountId; break;
    case 'opening': tx.owner = d.owner; break;
    case 'lend': tx.owner = d.owner; tx.person = (d.person || '').trim().slice(0, 40); break;
    case 'repay': case 'collect': {
      const debt = S.c.debtMap.get(d.debtId);
      tx.debtId = d.debtId;
      if (debt) { if (d.type === 'repay') tx.accountId = debt.accountId; else tx.owner = debt.owner; }
      if (debt && debt.currency !== d.currency) {
        const r = F.parseRate(d.rateStr);
        if (!Number.isFinite(r)) return { error: 'اكتبي سعر الصرف لهذه الدفعة بالأرقام، مثلاً 3.70' };
        tx.rate = r;
      }
      break;
    }
    case 'debt_open':
      tx.debtKind = d.debtKind;
      if (d.debtKind === 'receivable') { tx.person = (d.person || '').trim().slice(0, 40); tx.owner = d.owner; }
      else tx.accountId = d.accountId;
      break;
  }
  return { tx };
}

function convHint(d) {
  if (d.type === 'exchange') {
    const a = F.parseAmount(d.amountStr), b = F.parseAmount(d.amountToStr);
    if (!(a > 0) || !(b > 0)) return 'اكتبي المبلغين ليظهر السعر.';
    const r = d.currency === 'USD' ? b / a : a / b;
    return 'السعر: 1 $ = ' + F.num(r, 4) + ' ₪';
  }
  if (!(d.type === 'repay' || d.type === 'collect')) return '';
  const debt = S.c.debtMap.get(d.debtId);
  if (!debt || debt.currency === d.currency) return '';
  const a = F.parseAmount(d.amountStr), r = F.parseRate(d.rateStr);
  if (!Number.isFinite(a) || !Number.isFinite(r)) return 'تُخصم من الدَّين بعد التحويل.';
  return 'تُخصم من الدَّين: ' + money(L.convert(a, d.currency, debt.currency, r), debt.currency);
}

VIEWS.opForm = () => {
  const d = ui.draft;
  const ty = d.type;
  const seg = (k, opts) => `<div class="seg" role="group">${opts.map(([v, label, dis]) => `<button type="button" data-act="set" data-k="${k}" data-v="${v}" aria-pressed="${d[k] === v}" ${dis ? 'disabled' : ''}>${label}</button>`).join('')}</div>`;
  const select = (k, label, options, empty) => options.length
    ? `<div class="field"><label for="f-${k}">${label}</label><select id="f-${k}" data-bind="${k}" data-rerender="1">${options.map(([v, t]) => `<option value="${esc(v)}" ${d[k] === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></div>`
    : `<div class="field"><span class="flabel">${label}</span><span class="hint">${empty}</span></div>`;
  const ownerOpts = [[L.ME, 'مالي'], ...S.accounts.map((a) => ['' + a.id, 'مال ' + a.name])];
  const accOpts = S.accounts.map((a) => [a.id, a.name]);
  let blocked = '';
  const rows = [];

  if (ty === 'debt_open') {
    rows.push(`<div class="field" style="border:0"><span class="flabel">نوع الدَّين</span></div>${seg('debtKind', [['receivable', 'لي عند شخص'], ['payable', 'عليّ لحساب']])}`);
  }
  if (['deposit', 'withdraw', 'borrow'].includes(ty) || (ty === 'debt_open' && d.debtKind === 'payable')) {
    rows.push(select('accountId', 'الحساب', accOpts, 'أضيفي حساباً أولاً من «حسابات الآخرين».'));
    if (!accOpts.length) blocked = 'لا توجد حسابات بعد.';
  }
  let partsHtml = '';
  if ((ty === 'repay' || ty === 'collect') && d.personKey) {
    const grp = findGroup(d.personKey);
    const list = grp ? grp.debts : [];
    if (!list.length) blocked = 'لا يوجد دَين مفتوح.';
    const multiCur = new Set(list.map((x) => x.currency)).size > 1;
    partsHtml = `<section class="section"><h2 class="h-small">لأي جزء من الدَّين؟</h2>${list.map((x, i) => {
      const label = x.kind === 'receivable' ? (x.owner === L.ME ? 'مالي' : 'أمانة ' + accName(x.owner)) : 'دَين ' + F.dateLabel(x.date);
      const sub = x.kind === 'receivable' ? (x.owner === L.ME ? 'يعود المبلغ إليكِ' : 'يعود المبلغ إلى حساب ' + accName(x.owner)) : 'يعود المبلغ إلى حساب ' + accName(x.accountId);
      return `<button type="button" class="part" data-act="set" data-k="debtId" data-v="${esc(x.id)}" aria-pressed="${d.debtId === x.id}">
        <span class="radio" aria-hidden="true"></span>
        <span class="tx-main"><span class="tx-title" style="font-weight:600">${esc(label)}</span><span class="tx-sub">${esc(sub)}${multiCur ? ' · ' + CUR_NAME[x.currency] : ''}</span></span>
        <span style="display:flex;flex-direction:column;align-items:flex-end;gap:2px"><span class="num" style="font-weight:600">${money(x.remaining, x.currency)}</span>${i === 0 && list.length > 1 ? '<span class="tag green" style="font-size:11px">مقترح</span>' : ''}</span>
      </button>`;
    }).join('')}</section>`;
  } else if (ty === 'repay' || ty === 'collect') {
    const list = openDebtsFor(ty === 'repay' ? 'payable' : 'receivable', d.mode === 'edit' ? d.debtId : null);
    rows.push(select('debtId', 'الدَّين', list.map((x) => [x.id, debtOptionLabel(x)]), ty === 'repay' ? 'لا توجد ديون عليكِ الآن.' : 'لا توجد ديون لكِ الآن.'));
    if (!list.length) blocked = 'لا يوجد دَين مفتوح.';
  }
  if (ty === 'lend' || (ty === 'debt_open' && d.debtKind === 'receivable')) {
    const names = [...new Set(S.transactions.filter((t) => t.person).map((t) => t.person))];
    rows.push(`<div class="field"><label for="f-person">اسم الشخص</label><input id="f-person" data-bind="person" value="${esc(d.person)}" list="people" maxlength="40" autocomplete="off" placeholder="مثلاً أحمد"><datalist id="people">${names.map((x) => `<option value="${esc(x)}"></option>`).join('')}</datalist></div>`);
    rows.push(select('owner', 'صاحب المال', ownerOpts));
  }
  if (ty === 'transfer' || ty === 'opening' || ty === 'exchange') rows.push(select('owner', 'المال لمن', ownerOpts));
  if (ty === 'exchange') rows.push(`<div class="field stack"><span class="flabel">الاتجاه</span>${seg('currency', [['USD', 'دولار ← شيكل'], ['ILS', 'شيكل ← دولار']])}</div>`);

  const usdDisabled = ty === 'transfer';
  const fromUSD = d.currency === 'USD';
  const shekelKey = fromUSD ? 'placeTo' : 'place';
  const exchangeBox = `<div class="card fields">
    <div class="field"><label for="f-amount">أعطيتُ ${fromUSD ? '(من البنك)' : ''}</label><span style="display:flex;align-items:center;gap:6px;flex:1;justify-content:flex-end"><input id="f-amount" data-bind="amountStr" inputmode="decimal" placeholder="0" value="${esc(d.amountStr)}" autocomplete="off" style="font-size:20px;font-weight:600;max-width:150px"><span class="muted">${fromUSD ? '$' : '₪'}</span></span></div>
    <div class="field"><label for="f-amountTo">أخذتُ ${fromUSD ? '' : '(إلى البنك)'}</label><span style="display:flex;align-items:center;gap:6px;flex:1;justify-content:flex-end"><input id="f-amountTo" data-bind="amountToStr" inputmode="decimal" placeholder="0" value="${esc(d.amountToStr)}" autocomplete="off" style="font-size:20px;font-weight:600;max-width:150px"><span class="muted">${fromUSD ? '₪' : '$'}</span></span></div>
    <div class="field"><span class="flabel">${fromUSD ? 'يدخل الشيكل إلى' : 'الشيكل من'}</span>${seg(shekelKey, [['bank', 'البنك'], ['jawwal', 'جوال باي']])}</div>
  </div>`;
  const amountBox = ty === 'exchange' ? exchangeBox : `<section class="amount-box">
    <label for="f-amount" class="hint">المبلغ</label>
    <input id="f-amount" data-bind="amountStr" inputmode="decimal" placeholder="0" value="${esc(d.amountStr)}" autocomplete="off">
    ${seg('currency', [['USD', '$ دولار', usdDisabled], ['ILS', '₪ شيكل']])}
  </section>`;

  const after = [];
  if (ty === 'repay' || ty === 'collect') {
    const debt = S.c.debtMap.get(d.debtId);
    if (debt && debt.currency !== d.currency) {
      after.push(`<div class="field"><label for="f-rate">سعر الصرف (1 $ =)</label><input id="f-rate" data-bind="rateStr" inputmode="decimal" value="${esc(d.rateStr)}" placeholder="3.70"></div>`);
    }
  }
  if (ty === 'expense' || ty === 'income') {
    after.push(select('categoryId', 'التصنيف', S.categories.filter((c) => c.kind === ty).map((c) => [c.id, c.name])));
  }
  if (ty === 'transfer') {
    after.push(`<div class="field"><span class="flabel">من</span>${seg('place', [['bank', 'البنك'], ['jawwal', 'جوال باي']])}</div>`);
    after.push(`<div class="field"><span class="flabel">إلى</span><span style="font-weight:500">${PLACE_NAME[d.placeTo]}</span></div>`);
  } else if (ty !== 'debt_open' && ty !== 'exchange') {
    after.push(`<div class="field"><span class="flabel">المكان</span>${seg('place', [['bank', 'البنك'], ['jawwal', 'جوال باي']])}</div>`);
  }
  after.push(`<div class="field"><label for="f-date">التاريخ</label><input id="f-date" type="date" dir="ltr" data-bind="date" value="${esc(d.date)}" max="2100-12-31"></div>`);
  after.push(`<div class="field"><label for="f-note">ملاحظة</label><input id="f-note" data-bind="note" value="${esc(d.note)}" placeholder="اختياري" maxlength="120"></div>`);

  const typeGrid = d.locked ? '' : `<section class="section"><h2 class="h-small">نوع العملية</h2><div class="type-grid">${L.MAIN_TYPES.map((k) => `<button type="button" data-act="setType" data-v="${k}" aria-pressed="${ty === k}">${L.TYPE_LABELS[k]}</button>`).join('')}</div></section>`;
  let title = d.mode === 'edit' ? 'تعديل ' + L.TYPE_LABELS[ty] : d.debtNew ? 'دَين جديد' : d.locked ? L.TYPE_LABELS[ty] : 'عملية جديدة';
  const effect = effectLine(d);
  if (d.personKey) { const grp = findGroup(d.personKey); if (grp) title = (ty === 'collect' ? 'دفعة من ' : 'إعادة إلى ') + groupName(grp); }
  const explain = {
    borrow: 'تأخذين من مال هذا الحساب المحفوظ عندك. يبقى حقه كاملاً، ويُسجَّل المبلغ دَيناً عليكِ.',
    repay: 'تعيدين جزءاً من دَينك أو كله. ينتقل المبلغ من مالك إلى مال الحساب.',
    lend: 'المبلغ يخرج من مال صاحبه، ويُسجَّل دَيناً له حتى يُسدَّد.',
    collect: 'يعود المبلغ إلى صاحب المال تلقائياً.',
    transfer: 'النقل يغيّر مكان المال فقط، ولا يغيّر أي رصيد.',
    exchange: 'الصرف يبدّل العملة عند صاحب المال نفسه، ولا يُحسب مصروفاً ولا دخلاً.',
    debt_open: 'لدَين موجود من قبل. لا يغيّر أرصدة الأماكن.',
    opening: 'الرصيد الموجود عند بدء استخدام التطبيق.',
  }[ty];

  return `<main class="screen no-tabs">
    ${topbar(title, '<span class="spacer44"></span>', 'cancelForm')}
    ${typeGrid}
    ${explain && !d.personKey && !effect ? `<p class="hint">${explain}</p>` : ''}
    ${partsHtml}
    ${rows.length ? `<div class="card fields">${rows.join('')}</div>` : ''}
    ${amountBox}
    <p class="hint" id="conv-hint" style="text-align:center">${esc(convHint(d))}</p>
    <div class="card fields">${after.join('')}</div>
    ${effect ? `<div class="effect" role="note">${ICON.info}<span id="effect-text">${esc(effect)}</span></div>` : ''}
    <p class="error ${ui.formError ? '' : 'hidden'}" id="form-err">${esc(ui.formError)}</p>
    <div class="form-actions">
      <button type="button" class="btn btn-primary" data-act="saveOp" ${blocked ? 'disabled' : ''}>${d.mode === 'edit' ? 'حفظ التعديل' : d.debtNew ? 'حفظ الدَّين' : 'حفظ العملية'}</button>
      ${d.mode === 'edit' ? `<button type="button" class="btn btn-danger" data-act="trashFromForm">${ICON.trash}<span>نقل إلى المحذوفات</span></button>` : ''}
    </div>
  </main>`;
};

// ---------- المزامنة
function changesLabel(n) {
  if (n === 1) return 'تغيير واحد';
  if (n === 2) return 'تغييران';
  if (n <= 10) return n + ' تغييرات';
  return n + ' تغييراً';
}
function agoLabel(t) {
  const s = Math.round((Date.now() - t) / 1000);
  if (s < 60) return 'الآن';
  const m = Math.round(s / 60);
  if (m < 60) return m === 1 ? 'قبل دقيقة' : m === 2 ? 'قبل دقيقتين' : m <= 10 ? `قبل ${m} دقائق` : `قبل ${m} دقيقة`;
  const d = new Date(t);
  const hm = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  return F.today() === F.dateKey(d) ? 'اليوم ' + hm : F.dateLabel(F.dateKey(d), true);
}
function syncLine(cs) {
  if (!cs.on) return 'غير مفعّلة';
  if (cs.state === 'needLogin') return 'سجّلي الدخول من جديد';
  if (cs.state === 'syncing') return 'تتم المزامنة…';
  if (cs.state === 'offline') return cs.pending ? `بدون إنترنت · ${changesLabel(cs.pending)} بانتظار الاتصال` : 'بدون إنترنت';
  if (cs.state === 'error') return 'تعذّرت المزامنة، وستُعاد المحاولة';
  if (cs.pending) return `${changesLabel(cs.pending)} بانتظار الرفع`;
  return cs.lastAt ? 'آخر مزامنة: ' + agoLabel(cs.lastAt) : 'لم تتم المزامنة بعد';
}
function syncClass(cs) {
  if (!cs.on || cs.state === 'syncing') return '';
  if (cs.state === 'needLogin' || cs.state === 'error') return 'warn';
  if (cs.state === 'offline' || cs.pending) return 'wait';
  return 'ok';
}
const CLOUD_ERR = {
  EMAIL_EXISTS: 'لهذا الإيميل حساب من قبل. ارجعي واختاري «لدي حساب».',
  INVALID_EMAIL: 'اكتبي الإيميل بشكل صحيح.',
  MISSING_EMAIL: 'اكتبي الإيميل.',
  MISSING_PASSWORD: 'اكتبي كلمة السر.',
  WEAK_PASSWORD: 'كلمة السر ضعيفة. استعملي 10 حروف وأرقام على الأقل.',
  INVALID_LOGIN_CREDENTIALS: 'الإيميل أو كلمة السر غير صحيحة.',
  INVALID_PASSWORD: 'الإيميل أو كلمة السر غير صحيحة.',
  EMAIL_NOT_FOUND: 'الإيميل أو كلمة السر غير صحيحة.',
  USER_DISABLED: 'هذا الحساب موقوف في Firebase.',
  TOO_MANY_ATTEMPTS_TRY_LATER: 'محاولات كثيرة. انتظري قليلاً ثم حاولي مرة أخرى.',
  OFFLINE: 'لا يوجد اتصال بالإنترنت. اتصلي ثم حاولي مرة أخرى.',
  KEY_MISMATCH: 'دخلتِ الحساب، لكن البيانات المحفوظة فيه مقفلة بكلمة سر أخرى.',
  PERMISSION_DENIED: 'قواعد الحماية في Firebase تمنع الوصول. راجعي قواعد Firestore.',
  OPERATION_NOT_ALLOWED: 'الدخول بالإيميل غير مفعّل في Firebase.',
  CONFIGURATION_NOT_FOUND: 'الدخول بالإيميل غير مفعّل في Firebase.',
};
const cloudErr = (e) => CLOUD_ERR[e && e.code] || ('تعذّر الاتصال بالحساب. حاولي مرة أخرى. (' + ((e && e.code) || 'خطأ') + ')');
const strongPw = (p) => p.length >= 10 && /[A-Za-z\u0600-\u06FF]/.test(p) && /\d/.test(p);
const validEmail = (m) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m);

VIEWS.sync = () => {
  const cs = Cloud.st;
  if (!cs.on) {
    return `<main class="screen">
      ${topbar('المزامنة')}
      <section class="card pad" style="display:flex;flex-direction:column;align-items:center;gap:10px;text-align:center">
        <span style="width:44px;height:44px;display:inline-flex;color:var(--accent)" class="ico">${ICON.cloud}</span>
        <h2 style="margin:0;font-size:18px;font-weight:600">احفظي بياناتك على الإنترنت</h2>
        <div style="display:flex;flex-direction:column;gap:8px;text-align:right;font-size:14px;line-height:1.7;color:var(--muted);width:100%">
          <div>• إن حذفتِ التطبيق أو غيّرتِ الهاتف، ترجع بياناتك كلها.</div>
          <div>• نفس البيانات على الآيفون والآيباد والكمبيوتر.</div>
          <div>• كل شيء يُشفَّر على جهازك قبل أن يُرسَل، فلا يقرؤه أحد غيرك.</div>
        </div>
      </section>
      <button type="button" class="btn btn-primary" data-act="go" data-to="syncSignup">إنشاء حساب</button>
      <button type="button" class="btn btn-outline" data-act="syncLoginStart">لدي حساب</button>
    </main>`;
  }
  const relog = cs.state === 'needLogin'
    ? `<div class="effect warm" role="note">${ICON.key}<span>كلمة السر تغيّرت من جهاز آخر. سجّلي الدخول من جديد ليكمل الحفظ. بياناتك على هذا الجهاز بأمان.</span></div>
       <button type="button" class="btn btn-primary" data-act="syncReloginStart">تسجيل الدخول من جديد</button>` : '';
  return `<main class="screen">
    ${topbar('المزامنة')}
    ${relog}
    <div class="card rows">
      <div class="row"><span style="display:flex;align-items:center;gap:10px"><span style="width:22px;height:22px;display:inline-flex;color:var(--accent);flex-shrink:0">${ICON.cloud}</span><span style="display:flex;flex-direction:column;align-items:flex-start;gap:2px"><span>محفوظة ومشفّرة</span><span class="sync-line ${syncClass(cs)}" id="sync-line">${esc(syncLine(cs))}</span></span></span></div>
      <div class="row"><span>الحساب</span><span class="muted" dir="ltr">${esc(cs.email)}</span></div>
      <button type="button" class="row" data-act="go" data-to="syncPassword"><span>تغيير كلمة السر</span>${ICON.chev}</button>
      <button type="button" class="row" data-act="syncLogout" style="color:var(--danger)"><span>تسجيل الخروج من هذا الجهاز</span><span style="width:20px;height:20px;display:inline-flex">${ICON.logout}</span></button>
    </div>
    <button type="button" class="btn btn-secondary" data-act="syncRetry" ${cs.state === 'syncing' || cs.state === 'needLogin' ? 'disabled' : ''}>مزامنة الآن</button>
    <p class="hint">كل عملية تُرفع وحدها خلال ثوانٍ. بدون إنترنت تُحفظ على الجهاز، وتُرفع عندما يعود الاتصال.</p>
  </main>`;
};

const pwField = (id, label, ac, extra = '') => `<div class="field stack"><label for="${id}" class="flabel">${label}</label><span class="pw"><input id="${id}" name="${id}" type="password" autocomplete="${ac}" dir="ltr" autocapitalize="off" spellcheck="false" ${extra}><button type="button" class="icon-btn" data-act="togglePw" data-for="${id}" aria-label="إظهار كلمة السر">${ICON.eye}</button></span></div>`;
const emailField = (value = '', readonly = false) => `<div class="field stack"><label for="s-email" class="flabel">الإيميل</label><input id="s-email" name="email" type="email" autocomplete="username" inputmode="email" dir="ltr" autocapitalize="off" spellcheck="false" value="${esc(value)}" ${readonly ? 'readonly' : ''}></div>`;
const formTail = (label) => `<p class="error hidden" id="sync-err"></p><p class="hint hidden" id="sync-progress" style="text-align:center"></p><button type="submit" class="btn btn-primary" id="sync-submit">${label}</button>`;

VIEWS.syncSignup = () => `<main class="screen no-tabs">
  ${topbar('إنشاء حساب')}
  <form class="stack-form" data-form="signup" novalidate>
    <div class="card fields">${emailField()}${pwField('s-pass', 'كلمة السر', 'new-password', 'data-pwcheck="1"')}${pwField('s-pass2', 'تأكيد كلمة السر', 'new-password')}</div>
    <p class="pw-strength" id="pw-strength">10 حروف وأرقام على الأقل</p>
    <div class="effect warm" role="note">${ICON.key}<span>اقبلي كلمة السر القوية التي يقترحها الآيفون. ستُحفظ في iCloud، فلا تحتاجين أن تتذكريها.</span></div>
    ${formTail('إنشاء الحساب ورفع بياناتي')}
  </form>
</main>`;

VIEWS.syncLogin = (p) => {
  const mode = p.mode || 'connect';
  const title = { restore: 'استرجاع بياناتي', connect: 'لدي حساب', relogin: 'تسجيل الدخول من جديد' }[mode];
  const btn = mode === 'restore' ? 'دخول واسترجاع بياناتي' : 'دخول';
  const note = mode === 'relogin'
    ? '<p class="hint">اكتبي كلمة السر الجديدة لهذا الحساب.</p>'
    : mode === 'restore' ? '<p class="hint">ادخلي بنفس الإيميل وكلمة السر، فترجع كل بياناتك إلى هذا الجهاز.</p>' : '';
  return `<main class="screen no-tabs">
    ${topbar(title)}
    ${note}
    <form class="stack-form" data-form="login" data-mode="${mode}" novalidate>
      <div class="card fields">${emailField(mode === 'relogin' ? Cloud.st.email : '', mode === 'relogin')}${pwField('s-pass', 'كلمة السر', 'current-password')}</div>
      ${formTail(btn)}
    </form>
  </main>`;
};

VIEWS.syncPassword = () => `<main class="screen no-tabs">
  ${topbar('تغيير كلمة السر')}
  <form class="stack-form" data-form="password" novalidate>
    <input type="email" name="email" autocomplete="username" value="${esc(Cloud.st.email)}" class="visually-hidden" tabindex="-1" aria-hidden="true" readonly>
    <div class="card fields">${pwField('s-old', 'كلمة السر الحالية', 'current-password')}${pwField('s-pass', 'كلمة السر الجديدة', 'new-password', 'data-pwcheck="1"')}${pwField('s-pass2', 'تأكيد الجديدة', 'new-password')}</div>
    <p class="pw-strength" id="pw-strength">10 حروف وأرقام على الأقل</p>
    <p class="hint">تتغيّر كلمة السر على كل أجهزتك. على الأجهزة الأخرى تكتبينها مرة واحدة عند أول فتح.</p>
    ${formTail('تغيير كلمة السر')}
  </form>
</main>`;

// ---------- كل العمليات
const FILTERS = [
  ['all', 'الكل', () => true],
  ['flow', 'مصروف ودخل', (t) => t.type === 'expense' || t.type === 'income'],
  ['debts', 'ديون', (t) => ['borrow', 'repay', 'lend', 'collect', 'debt_open'].includes(t.type)],
  ['others', 'حسابات الآخرين', (t) => ['deposit', 'withdraw', 'borrow', 'repay'].includes(t.type) || (t.owner && t.owner !== L.ME)],
  ['transfer', 'نقل وصرف', (t) => t.type === 'transfer' || t.type === 'exchange'],
  ['opening', 'أرصدة افتتاحية', (t) => t.type === 'opening'],
];
VIEWS.history = () => {
  const f = FILTERS.find((x) => x[0] === ui.historyFilter) || FILTERS[0];
  const all = sortedActive().filter(f[2]);
  const list = all.slice(0, ui.historyLimit);
  return `<main class="screen">
    ${topbar('كل العمليات')}
    <div class="chips" role="group" aria-label="تصفية العمليات">${FILTERS.map(([k, label]) => `<button type="button" class="chip" data-act="histFilter" data-v="${k}" aria-pressed="${ui.historyFilter === k}">${label}</button>`).join('')}</div>
    <p class="hint">اضغطي على أي عملية لتعديلها أو نقلها إلى المحذوفات.</p>
    ${groupedTxList(list)}
    ${all.length > list.length ? `<button type="button" class="btn btn-secondary" data-act="moreHistory">عرض المزيد</button>` : ''}
  </main>`;
};

// ---------- التقارير
function countWord(c) { return c === 1 ? 'عملية واحدة' : c === 2 ? 'عمليتان' : c <= 10 ? c + ' عمليات' : c + ' عملية'; }
function exchangeReport(ex) {
  const rows = [];
  if (ex.USD.count) rows.push(`<div class="row" style="align-items:flex-start"><span style="display:flex;flex-direction:column;gap:2px"><b style="font-weight:600">بعتُ دولاراً</b><span class="hint">متوسط السعر <span class="num">${F.num(ex.USD.received / ex.USD.given, 4)}</span> · ${countWord(ex.USD.count)}</span></span><span class="amounts" style="font-size:14px">${nPlain(ex.USD.given, 'USD')} ← ${nPlain(ex.USD.received, 'ILS')}</span></div>`);
  if (ex.ILS.count) rows.push(`<div class="row" style="align-items:flex-start"><span style="display:flex;flex-direction:column;gap:2px"><b style="font-weight:600">اشتريتُ دولاراً</b><span class="hint">متوسط السعر <span class="num">${F.num(ex.ILS.given / ex.ILS.received, 4)}</span> · ${countWord(ex.ILS.count)}</span></span><span class="amounts" style="font-size:14px">${nPlain(ex.ILS.given, 'ILS')} ← ${nPlain(ex.ILS.received, 'USD')}</span></div>`);
  if (!rows.length) return '';
  return `<section class="section"><h2 class="h2">صرف العملات</h2><div class="card rows">${rows.join('')}</div></section>`;
}

VIEWS.reports = () => {
  const r = L.monthReport(S, ui.reportMonth, ui.reportCur);
  const cur = ui.reportCur;
  const max = r.byCategory.length ? r.byCategory[0].amount : 1;
  const bars = r.byCategory.map((x) => {
    const pct = r.expense ? Math.round((x.amount / r.expense) * 100) : 0;
    return `<div style="display:flex;flex-direction:column;gap:6px">
      <div style="display:flex;justify-content:space-between;gap:8px;font-size:14px"><span>${esc(x.name)}</span><span style="display:flex;gap:8px"><span class="muted">${pct}%</span><b style="font-weight:600">${nPlain(x.amount, cur)}</b></span></div>
      <div class="bar"><i style="width:${Math.max(2, Math.round((x.amount / max) * 100))}%"></i></div></div>`;
  }).join('');
  const tile = (label, v, cls = '', sign) => `<div class="mini"><span class="lbl">${label}</span><span class="val">${nPlain(v, cur, sign, cls)}</span></div>`;
  return `<main class="screen">
    ${topbar('التقارير')}
    <div style="display:flex;align-items:center;justify-content:space-between">
      <button type="button" class="icon-btn" data-act="month" data-v="-1" aria-label="الشهر السابق">${ICON.back}</button>
      <b style="font-size:16px;font-weight:600">${esc(F.monthLabel(ui.reportMonth))}</b>
      <button type="button" class="icon-btn" data-act="month" data-v="1" aria-label="الشهر التالي"><span style="display:inline-flex;transform:scaleX(-1)">${ICON.back}</span></button>
    </div>
    <div class="seg" role="group" aria-label="العملة">
      <button type="button" data-act="reportCur" data-v="USD" aria-pressed="${cur === 'USD'}">$ دولار</button>
      <button type="button" data-act="reportCur" data-v="ILS" aria-pressed="${cur === 'ILS'}">₪ شيكل</button>
    </div>
    <div class="grid3">${tile('الدخل', r.income, 'pos')}${tile('المصروف', r.expense)}${tile('الفرق', r.diff, r.diff < 0 ? 'neg' : 'pos', 'always')}</div>
    <section class="section"><h2 class="h2">المصاريف حسب التصنيف</h2>
      <div class="card pad" style="display:flex;flex-direction:column;gap:12px">${bars || '<div class="empty" style="padding:8px">لا توجد مصاريف بهذه العملة في هذا الشهر.</div>'}</div>
    </section>
    ${subsReport(L.monthSubscriptions(S, ui.reportMonth))}
    ${exchangeReport(r.exchanges)}
    <p class="hint">التقارير تشمل مالك الشخصي فقط. الصرف يظهر وحده، ولا يُحسب دخلاً ولا مصروفاً.</p>
  </main>`;
};

// ---------- الإعدادات
VIEWS.settings = () => {
  const trashCount = S.transactions.filter((t) => t.deleted).length + S.gold.filter((g) => g.deleted).length;
  const last = S.settings.lastBackupAt ? F.dateLabel(S.settings.lastBackupAt.slice(0, 10), true) : 'لم تُحفظ نسخة بعد';
  const faceOn = !!S.security.faceIdCred;
  const catCount = S.categories.length;
  const cs = Cloud.st;
  return `<main class="screen">
    ${topbar('الإعدادات')}
    <section class="section"><h2 class="h-small">المزامنة</h2>
      <div class="card rows"><button type="button" class="row" data-act="go" data-to="sync"><span style="display:flex;align-items:center;gap:10px"><span style="width:20px;height:20px;display:inline-flex;color:${cs.on ? 'var(--accent)' : 'var(--faint)'}">${ICON.cloud}</span><span style="display:flex;flex-direction:column;align-items:flex-start"><span>${cs.on ? 'محفوظة ومشفّرة' : 'حفظ بياناتك على الإنترنت'}</span><span class="hint sync-line ${syncClass(cs)}">${esc(syncLine(cs))}</span></span></span>${ICON.chev}</button></div></section>
    <section class="section"><h2 class="h-small">التقارير</h2>
      <div class="card rows"><button type="button" class="row" data-act="go" data-to="reports"><span style="display:flex;align-items:center;gap:10px"><span style="width:20px;height:20px;display:inline-flex;color:var(--accent)">${ICON.reports}</span>التقارير الشهرية</span>${ICON.chev}</button></div></section>
    <section class="section"><h2 class="h-small">الحسابات</h2>
      <div class="card rows">
        <button type="button" class="row" data-act="go" data-to="categories"><span>التصنيفات</span><span class="muted" style="display:flex;align-items:center;gap:6px">${catCount} ${catCount >= 3 && catCount <= 10 ? 'تصنيفات' : 'تصنيفاً'}${ICON.chev}</span></button>
        <button type="button" class="row" data-act="editRate"><span>سعر الصرف</span><span class="muted" style="display:flex;align-items:center;gap:6px"><span class="num">1 $ = ${esc(String(S.settings.rate))} ₪</span>${ICON.chev}</span></button>
      </div></section>
    <section class="section"><h2 class="h-small">الأمان</h2>
      <div class="card rows">
        <div class="row"><span id="face-l">القفل بـ Face ID</span><button type="button" class="switch" role="switch" aria-checked="${faceOn}" aria-labelledby="face-l" data-act="toggleFace"><i></i></button></div>
        <button type="button" class="row" data-act="changePin"><span>تغيير الرمز السري</span>${ICON.chev}</button>
      </div></section>
    <section class="section"><h2 class="h-small">بياناتك</h2>
      <div class="card rows">
        <button type="button" class="row" data-act="exportBackup"><span style="display:flex;flex-direction:column;align-items:flex-start"><span>تصدير نسخة احتياطية</span><span class="hint">محمية برمزك السري · آخر نسخة: ${esc(last)}</span></span><span style="color:var(--accent);display:inline-flex;width:20px">${ICON.download}</span></button>
        <button type="button" class="row" data-act="importBackup"><span>استيراد نسخة احتياطية</span><span style="color:var(--accent);display:inline-flex;width:20px">${ICON.upload}</span></button>
        <button type="button" class="row" data-act="go" data-to="trash"><span>المحذوفات</span><span style="display:flex;align-items:center;gap:6px"><span class="badge">${trashCount}</span>${ICON.chev}</span></button>
      </div></section>
    <p class="hint" style="text-align:center">${Cloud.st.on ? 'بياناتك على هذا الجهاز، ونسخة مشفّرة منها في حسابك.' : 'بياناتك محفوظة على هذا الجهاز فقط. لا تحذفي أيقونة التطبيق من الشاشة الرئيسية، فقد تُحذف بياناته معها.'}<br>حساباتي · الإصدار ${APP_VERSION}</p>
    <input type="file" id="import-file" accept=".json,application/json" class="hidden">
  </main>`;
};

VIEWS.categories = () => {
  const k = ui.catKind;
  const list = S.categories.filter((c) => c.kind === k);
  return `<main class="screen">
    ${topbar('التصنيفات', `<button type="button" class="icon-btn" data-act="addCategory" aria-label="تصنيف جديد">${ICON.plus}</button>`)}
    <div class="seg" role="group"><button type="button" data-act="catKind" data-v="expense" aria-pressed="${k === 'expense'}">المصاريف</button><button type="button" data-act="catKind" data-v="income" aria-pressed="${k === 'income'}">الدخل</button></div>
    <div class="card rows">${list.map((c) => `<button type="button" class="row" data-act="catMenu" data-id="${esc(c.id)}"><span>${esc(c.name)}</span>${c.fixed ? '<span class="hint">ثابت</span>' : ICON.chev}</button>`).join('')}</div>
    <p class="hint">عند حذف تصنيف، تنتقل عملياته القديمة إلى «أخرى» ولا يُحذف شيء منها.</p>
  </main>`;
};

VIEWS.trash = () => {
  const list = S.transactions.filter((t) => t.deleted).sort((a, b) => (b.deletedAt || 0) - (a.deletedAt || 0));
  const glist = S.gold.filter((g) => g.deleted).sort((a, b) => (b.deletedAt || 0) - (a.deletedAt || 0));
  return `<main class="screen">
    ${topbar('المحذوفات')}
    <p class="hint">العمليات هنا لا تدخل في أي رصيد. اضغطي على عملية لاسترجاعها، أو لحذفها نهائياً.</p>
    ${list.length ? `<div class="card" style="padding:2px 14px">${list.map((t) => txRow(t, 'trashMenu')).join('')}</div>` : (glist.length ? '' : '<div class="card"><div class="empty">لا توجد عمليات محذوفة.</div></div>')}
    ${glist.length ? `<h2 class="h-small">حركات الذهب</h2><div class="card" style="padding:2px 14px">${glist.map((g) => goldRow(g, 'trashGoldMenu')).join('')}</div>` : ''}
    ${list.length || glist.length ? `<button type="button" class="btn btn-danger" data-act="emptyTrash" style="margin-top:8px">${ICON.trash}<span>إفراغ المحذوفات</span></button>` : ''}
  </main>`;
};

VIEWS.pinChange = () => {
  const p = ui.pin;
  const titles = { verifyOld: 'اكتبي رمزك الحالي', create: 'اختاري الرمز الجديد', confirm: 'أعيدي كتابة الرمز الجديد' };
  const len = p.mode === 'verifyOld' ? S.security.pinLength : p.mode === 'confirm' ? p.first.length : 6;
  const left = p.mode === 'create' && p.value.length >= 4 ? `<button type="button" class="ghost" data-act="pin" data-k="ok" style="font-weight:600">تم</button>`
    : p.mode === 'verifyOld' && S.security.faceIdCred ? `<button type="button" class="ghost" data-act="faceForPin" aria-label="التحقق بـ Face ID"><span class="ico" style="width:28px;height:28px">${ICON.face}</span></button>` : '';
  return `<main class="lock" style="padding-top:calc(var(--safe-top) + 14px)">
    <div style="width:100%">${topbar('تغيير الرمز السري')}</div>
    <h2 class="h2" style="margin-top:20px">${titles[p.mode]}</h2>
    ${p.mode === 'create' ? '<p class="hint" style="text-align:center">من 4 إلى 6 أرقام. النسخ الاحتياطية القديمة تبقى بالرمز القديم.</p>' : ''}
    ${pinDots(len, p.value.length)}
    <p class="error ${p.error ? '' : 'hidden'}">${esc(p.error)}</p>
    ${pinpad(left)}
  </main>`;
};

// ---------------------------------------------------------------- الذهب (منفصل تماماً عن المال)
const goldPlaceName = (id) => (S.goldPlaces.find((p) => p.id === id) || {}).name || 'مكان محذوف';
function goldCostTag(e) {
  const info = L.goldCostInfo(e);
  if (!e.costUSD && !e.costAED) return '';
  const parts = [];
  if (e.costUSD && e.costAED) parts.push(`اشتريته بـ <span class="num">${money(e.costUSD, 'USD')}</span> ← <span class="num">${F.aed(e.costAED)}</span>`);
  else if (e.costUSD) parts.push(`اشتريته بـ <span class="num">${money(e.costUSD, 'USD')}</span>`);
  else parts.push(`اشتريته بـ <span class="num">${F.aed(e.costAED)}</span>`);
  if (info.aedPerGram) parts.push(`الغرام <span class="num">${F.num(info.aedPerGram, 1)} د.إ</span>`);
  else if (info.usdPerGram) parts.push(`الغرام <span class="num">${F.num(info.usdPerGram, 2)} $</span>`);
  return `<span class="cost-tag">${parts.join(' · ')}</span>`;
}
function goldRow(e, act = 'goldMenu') {
  const title = (e.kind === 'in' ? 'إضافة ذهب' : 'إخراج ذهب') + ' · ' + goldPlaceName(e.placeId);
  const sub = 'عيار ' + e.karat + ' · ' + F.dateLabel(e.date, e.date.slice(0, 4) !== F.today().slice(0, 4)) + (e.note ? ' · ' + e.note : '');
  const amt = e.kind === 'in' ? `<span class="num pos">+${F.grams(e.mg)}</span>` : `<span class="num">−${F.grams(e.mg)}</span>`;
  return `<button type="button" class="tx" data-act="${act}" data-id="${esc(e.id)}">
    <span class="tx-ico debt">${ICON.gold}</span>
    <span class="tx-main" style="gap:3px"><span class="tx-title">${esc(title)}</span><span class="tx-sub">${esc(sub)}</span>${goldCostTag(e)}</span>
    <span class="tx-amt">${amt}</span></button>`;
}
function goldCard() {
  const ks = L.KARATS.filter((k) => (S.g.byKarat[k] || 0) > 0);
  const chips = ks.map((k) => `<span class="tag warm">عيار ${k} · ${F.grams(S.g.byKarat[k])}</span>`).join('') || '<span class="hint">لم يُسجَّل ذهب بعد</span>';
  return `<button type="button" class="card gold-card" data-act="go" data-to="gold">
    <span class="gold-ico">${ICON.gold}</span>
    <span class="acc-main"><span class="acc-name" style="font-size:15px">الذهب</span><span style="display:flex;gap:6px;flex-wrap:wrap">${chips}</span></span>
    ${ICON.chev}</button>`;
}

VIEWS.gold = () => {
  const ks = L.KARATS.filter((k) => (S.g.byKarat[k] || 0) > 0);
  const tiles = ks.map((k) => `<div class="gold-tile"><span class="k">عيار ${k}</span><span class="w">${F.grams(S.g.byKarat[k])}</span></div>`).join('');
  const places = S.goldPlaces.map((p) => {
    const at = S.g.byPlace[p.id] || {};
    const lines = L.KARATS.filter((k) => (at[k] || 0) > 0).map((k) => `<span>عيار ${k} · <b style="font-weight:600">${F.grams(at[k])}</b></span>`).join('');
    return `<button type="button" class="row" data-act="goldPlaceMenu" data-id="${esc(p.id)}"><span style="font-weight:600;font-size:15px">${esc(p.name)}</span><span style="display:flex;flex-direction:column;align-items:flex-end;gap:2px;font-size:14px">${lines || '<span class="hint">لا ذهب هنا الآن</span>'}</span></button>`;
  }).join('');
  const moves = S.gold.filter((g) => !g.deleted).sort(L.byDateDesc());
  return `<main class="screen">
    ${topbar('الذهب')}
    <section class="gold-hero"><span style="font-size:13px;color:var(--warm)">كل ذهبك</span>
      ${tiles ? `<div class="gold-tiles">${tiles}</div>` : '<span style="font-size:14px">لم يُسجَّل ذهب بعد.</span>'}
    </section>
    <div class="grid2">
      <button type="button" class="btn btn-secondary" data-act="goldAdd" style="min-height:52px;font-size:15px"><span style="color:var(--accent);display:inline-flex;width:18px">${ICON.plus}</span>إضافة ذهب</button>
      <button type="button" class="btn btn-secondary" data-act="goldOut" style="min-height:52px;font-size:15px"><span style="color:var(--warm-dot);font-weight:600">−</span>إخراج ذهب</button>
    </div>
    <section class="section">
      <div class="section-head"><h2 class="h2">الأماكن</h2><button type="button" class="link-btn" data-act="goldPlaceAdd">مكان جديد</button></div>
      ${places ? `<div class="card rows">${places}</div>` : '<div class="card"><div class="empty">أضيفي أول مكان للذهب، مثلاً «عند سماح».</div></div>'}
    </section>
    <section class="section"><h2 class="h2">حركات الذهب</h2>
      ${moves.length ? `<div class="card" style="padding:2px 14px">${moves.map((e) => goldRow(e)).join('')}</div>` : '<div class="card"><div class="empty">لا توجد حركات بعد.</div></div>'}
    </section>
    <p class="hint">الذهب وتكلفته منفصلان عن أموالك، ولا يدخلان في أي مجموع.</p>
  </main>`;
};

function goldAvailable(d) {
  const at = (S.g.byPlace[d.placeId] || {})[Number(d.karat)] || 0;
  if (d.mode === 'edit') {
    const old = S.gold.find((g) => g.id === d.id);
    if (old && !old.deleted && old.placeId === d.placeId && old.karat === Number(d.karat)) return at + (old.kind === 'out' ? old.mg : -old.mg);
  }
  return at;
}
function goldHintsHtml(d) {
  if (d.kind === 'out') return `المتاح في هذا المكان بهذا العيار: <span class="num">${F.grams(Math.max(0, goldAvailable(d)))}</span>`;
  const mg = F.parseWeight(d.weightStr), usd = F.parseAmount(d.usdStr), aedV = F.parseAmount(d.aedStr);
  const info = L.goldCostInfo({ mg: Number.isFinite(mg) && mg > 0 ? mg : 0, costUSD: Number.isFinite(usd) ? usd : 0, costAED: Number.isFinite(aedV) ? aedV : 0 });
  const lines = [];
  if (info.rate) lines.push(`سعر التحويل: <span class="num" style="font-weight:600">1 $ = ${F.num(info.rate, 4)} د.إ</span>`);
  if (Number.isFinite(mg) && mg > 0 && info.aedPerGram) lines.push(`سعر الغرام: <span class="num" style="font-weight:600">${F.num(info.aedPerGram, 1)} د.إ</span>${info.usdPerGram ? ` (≈ <span class="num">${F.num(info.usdPerGram, 2)} $</span>)` : ''}`);
  else if (Number.isFinite(mg) && mg > 0 && info.usdPerGram) lines.push(`سعر الغرام: <span class="num" style="font-weight:600">${F.num(info.usdPerGram, 2)} $</span>`);
  return lines.join('<br>');
}
function updateGoldHints() {
  const el = document.getElementById('gold-hints');
  if (!el || !ui.gdraft) return;
  const h = goldHintsHtml(ui.gdraft);
  el.innerHTML = h;
  el.classList.toggle('hidden', !h);
}

VIEWS.goldForm = () => {
  const d = ui.gdraft;
  const title = (d.mode === 'edit' ? 'تعديل ' : '') + (d.kind === 'in' ? 'إضافة ذهب' : 'إخراج ذهب');
  const karats = `<div class="seg" role="group" aria-label="العيار">${L.KARATS.map((k) => `<button type="button" data-act="gset" data-k="karat" data-v="${k}" aria-pressed="${Number(d.karat) === k}">${k}</button>`).join('')}</div>`;
  const placeOpts = S.goldPlaces.map((p) => `<option value="${esc(p.id)}" ${d.placeId === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('') + '<option value="__new">+ مكان جديد…</option>';
  const hints = goldHintsHtml(d);
  return `<main class="screen no-tabs">
    ${topbar(title, '<span class="spacer44"></span>', 'cancelGold')}
    <div class="card fields">
      <div class="field"><label for="g-w">الوزن</label><span style="display:flex;align-items:center;gap:6px;flex:1;justify-content:flex-end"><input id="g-w" data-gbind="weightStr" inputmode="decimal" placeholder="0" value="${esc(d.weightStr)}" style="font-size:20px;font-weight:600;max-width:140px" autocomplete="off"><span class="muted">غرام</span></span></div>
      <div class="field stack"><span class="flabel">العيار</span>${karats}</div>
      <div class="field"><label for="g-p">المكان</label><select id="g-p" data-gbind="placeId" data-rerender="1">${placeOpts}</select></div>
      <div class="field"><label for="g-d">التاريخ</label><input id="g-d" type="date" dir="ltr" data-gbind="date" value="${esc(d.date)}"></div>
      <div class="field"><label for="g-n">ملاحظة</label><input id="g-n" data-gbind="note" value="${esc(d.note)}" placeholder="اختياري" maxlength="120"></div>
    </div>
    ${d.kind === 'in' ? `<h2 class="h-small">تكلفة الشراء (اختياري، للتذكير فقط)</h2>
    <div class="card fields">
      <div class="field"><label for="g-usd">أرسلتُ بالدولار</label><span style="display:flex;align-items:center;gap:6px;flex:1;justify-content:flex-end"><input id="g-usd" data-gbind="usdStr" inputmode="decimal" placeholder="0" value="${esc(d.usdStr)}" style="max-width:140px" autocomplete="off"><span class="muted">$</span></span></div>
      <div class="field"><label for="g-aed">صار بالدرهم</label><span style="display:flex;align-items:center;gap:6px;flex:1;justify-content:flex-end"><input id="g-aed" data-gbind="aedStr" inputmode="decimal" placeholder="0" value="${esc(d.aedStr)}" style="max-width:140px" autocomplete="off"><span class="muted">د.إ</span></span></div>
    </div>` : ''}
    <div id="gold-hints" class="gold-info ${hints ? '' : 'hidden'}">${hints}</div>
    ${d.kind === 'in' ? '<p class="hint">التكلفة تُحفظ للتذكير، ولا ينقص بسببها شيء من أرصدتك.</p>' : ''}
    <p class="error ${ui.formError ? '' : 'hidden'}">${esc(ui.formError)}</p>
    <div class="form-actions">
      <button type="button" class="btn btn-primary" data-act="saveGold">حفظ</button>
      ${d.mode === 'edit' ? `<button type="button" class="btn btn-danger" data-act="trashGoldForm">${ICON.trash}<span>نقل إلى المحذوفات</span></button>` : ''}
    </div>
  </main>`;
};

// ---------------------------------------------------------------- الاشتراكات
function dayWord(n) { return n === 1 ? 'يوم' : n === 2 ? 'يومين' : n <= 10 ? n + ' أيام' : n + ' يوماً'; }
function periodLabel(m) { return m === 1 ? 'شهري' : m === 12 ? 'سنوي' : m <= 10 ? 'كل ' + m + ' أشهر' : 'كل ' + m + ' شهراً'; }
function dueText(s) {
  const d = L.daysBetween(F.today(), s.nextDate);
  if (d < 0) return 'فات موعده منذ ' + dayWord(-d);
  if (d === 0) return 'يتجدد اليوم';
  if (d === 1) return 'يتجدد غداً';
  return 'يتجدد بعد ' + dayWord(d);
}
function subsBanners() {
  const due = L.dueSubs(S.subs, F.today());
  if (!due.length) return '';
  const cards = due.slice(0, 3).map((s) => {
    const late = L.daysBetween(F.today(), s.nextDate) < 0;
    return `<section class="sub-banner ${late ? 'late' : ''}" aria-label="تذكير اشتراك ${esc(s.name)}">
      <div class="sub-banner-top"><span><b>${esc(s.name)}</b><span class="sub-when">${dueText(s)} · ${esc(F.dateLabel(s.nextDate))}</span></span><span class="num" style="font-weight:600;font-size:16px">${money(s.amount, s.currency)}</span></div>
      <div class="grid2"><button type="button" class="btn btn-primary sm" data-act="subPaid" data-id="${esc(s.id)}">دفعتُ</button><button type="button" class="btn btn-secondary sm" data-act="subCancel" data-id="${esc(s.id)}">ألغيتُ الاشتراك</button></div>
    </section>`;
  }).join('');
  return cards + (due.length > 3 ? `<button type="button" class="link-btn" data-act="tab" data-to="subs">وغيرها ${due.length - 3} اشتراكات قريبة</button>` : '');
}
function subRow(s) {
  const due = s.status !== 'cancelled' && L.daysBetween(F.today(), s.nextDate) <= 3;
  const late = due && L.daysBetween(F.today(), s.nextDate) < 0;
  const tag = s.status === 'cancelled' ? '<span class="tag">ملغى</span>' : due ? `<span class="tag ${late ? 'danger' : 'warm'}">${late ? 'فات موعده' : 'قريباً'}</span>` : '';
  const sub = s.status === 'cancelled' ? periodLabel(s.months) + ' · ' + PLACE_NAME[s.place] : periodLabel(s.months) + ' · التالي ' + F.dateLabel(s.nextDate) + ' · ' + PLACE_NAME[s.place];
  return `<button type="button" class="tx" data-act="subMenu" data-id="${esc(s.id)}">
    <span class="tx-ico ${s.status === 'cancelled' ? '' : 'in'}">${ICON.subs}</span>
    <span class="tx-main"><span class="tx-title">${esc(s.name)} ${tag}</span><span class="tx-sub">${esc(sub)}</span></span>
    <span class="tx-amt">${nPlain(s.amount, s.currency)}</span></button>`;
}
VIEWS.subs = () => {
  const active = S.subs.filter((s) => s.status !== 'cancelled').sort((a, b) => (a.nextDate < b.nextDate ? -1 : 1));
  const cancelled = S.subs.filter((s) => s.status === 'cancelled');
  const m = L.subsMonthly(S.subs);
  return `<main class="screen">
    <header class="topbar"><h1 class="title" style="text-align:right">الاشتراكات</h1><button type="button" class="pill-btn" data-act="subNew">${ICON.plus}اشتراك جديد</button></header>
    ${active.length ? `<section class="card pad" style="display:flex;justify-content:space-between;align-items:center;gap:12px"><span class="muted" style="font-size:13px">تكلفتها شهرياً تقريباً</span><span class="amounts" style="font-size:18px;font-weight:600">${nonZero(m)}</span></section>` : ''}
    ${active.length ? `<div class="card" style="padding:2px 14px">${active.map(subRow).join('')}</div>`
      : '<div class="card"><div class="empty">أضيفي اشتراكاتك، مثل برامج التصميم والمواقع، ليذكّرك التطبيق قبل موعد التجديد بـ 3 أيام.</div></div>'}
    ${cancelled.length ? `<h2 class="h-small">ملغاة</h2><div class="card" style="padding:2px 14px">${cancelled.map(subRow).join('')}</div>` : ''}
    <p class="hint">التذكير يظهر في الرئيسية قبل الموعد بـ 3 أيام. عند «دفعتُ» يُسجَّل المبلغ مصروفاً في «اشتراكات وبرامج عمل».</p>
  </main>`;
};
function subsReport(r) {
  if (!r.rows.length) return '';
  const rows = r.rows.map((x) => `<div class="row"><span style="display:flex;flex-direction:column;gap:2px"><b style="font-weight:500">${esc(x.name)}</b>${x.count > 1 ? `<span class="hint">${countWord(x.count)}</span>` : ''}</span>${nPlain(x.amount, x.currency)}</div>`).join('');
  return `<section class="section"><h2 class="h2">الاشتراكات</h2><div class="card rows">${rows}<div class="row"><b style="font-weight:600">المجموع</b><span class="amounts">${nonZero(r.total)}</span></div></div></section>`;
}
VIEWS.subForm = () => {
  const d = ui.sdraft;
  const seg = (k, opts) => `<div class="seg" role="group">${opts.map(([v, label]) => `<button type="button" data-act="sset" data-k="${k}" data-v="${v}" aria-pressed="${d[k] === v}">${label}</button>`).join('')}</div>`;
  return `<main class="screen no-tabs">
    ${topbar(d.mode === 'edit' ? 'تعديل الاشتراك' : 'اشتراك جديد', '<span class="spacer44"></span>', 'cancelSub')}
    <div class="card fields">
      <div class="field stack"><label for="s-name" class="flabel">الاسم</label><input id="s-name" data-sbind="name" value="${esc(d.name)}" placeholder="مثلاً Adobe Creative Cloud" maxlength="40"></div>
      <div class="field"><label for="s-amount">المبلغ</label><input id="s-amount" data-sbind="amountStr" inputmode="decimal" value="${esc(d.amountStr)}" placeholder="0" autocomplete="off" style="font-size:20px;font-weight:600"></div>
      <div class="field stack"><span class="flabel">العملة</span>${seg('currency', [['USD', '$ دولار'], ['ILS', '₪ شيكل']])}</div>
      <div class="field stack"><span class="flabel">يُدفع من</span>${seg('place', [['bank', 'البنك'], ['jawwal', 'جوال باي']])}</div>
      <div class="field stack"><span class="flabel">يتجدد</span>${seg('period', [['1', 'شهري'], ['12', 'سنوي'], ['custom', 'مدة أخرى']])}</div>
      ${d.period === 'custom' ? `<div class="field"><label for="s-months">كل كم شهراً؟</label><input id="s-months" data-sbind="monthsStr" inputmode="numeric" value="${esc(d.monthsStr)}" placeholder="مثلاً 3"></div>` : ''}
      <div class="field"><label for="s-next">موعد التجديد القادم</label><input id="s-next" type="date" dir="ltr" data-sbind="nextDate" value="${esc(d.nextDate)}"></div>
    </div>
    <p class="error ${ui.formError ? '' : 'hidden'}">${esc(ui.formError)}</p>
    <div class="form-actions">
      <button type="button" class="btn btn-primary" data-act="saveSub">حفظ الاشتراك</button>
      ${d.mode === 'edit' ? `<button type="button" class="btn btn-danger" data-act="deleteSub">${ICON.trash}<span>حذف الاشتراك</span></button>` : ''}
    </div>
  </main>`;
};

// ---------------------------------------------------------------- الرمز السري
async function pinKey(k) {
  const p = ui.pin;
  if (!p) return;
  if (k === 'del') { p.value = p.value.slice(0, -1); p.error = ''; return render(); }
  if (k === 'ok') {
    if (p.mode === 'create' && p.value.length >= 4) { p.first = p.value; p.value = ''; p.mode = 'confirm'; p.error = ''; render(); }
    return;
  }
  if (!/^\d$/.test(String(k))) return;
  if (p.busy) return;
  if (p.mode === 'unlock' || p.mode === 'verifyOld') {
    if (S.security.lockUntil && Date.now() < S.security.lockUntil) { p.error = waitMsg(); return render(); }
    if (p.value.length >= S.security.pinLength) return;
    p.value += k; p.error = '';
    render();
    if (p.value.length === S.security.pinLength) {
      p.busy = true;
      const ok = await SEC.verifyPin(p.value, S.security);
      p.busy = false;
      if (ok) {
        await saveSecurity({ failCount: 0, lockUntil: 0 });
        if (p.mode === 'unlock') return unlocked();
        p.mode = 'create'; p.value = ''; p.error = ''; return render();
      }
      const fails = (S.security.failCount || 0) + 1;
      const lockUntil = fails >= 10 ? Date.now() + 5 * 60000 : fails >= 5 ? Date.now() + 30000 : 0;
      await saveSecurity({ failCount: fails, lockUntil });
      p.value = ''; p.error = lockUntil ? waitMsg() : 'الرمز غير صحيح.';
      render();
      document.querySelector('.pin-dots')?.classList.add('shake');
    }
    return;
  }
  if (p.mode === 'create') {
    if (p.value.length >= 6) return;
    p.value += k; p.error = ''; return render();
  }
  if (p.mode === 'confirm') {
    if (p.value.length >= p.first.length) return;
    p.value += k;
    if (p.value.length < p.first.length) return render();
    if (p.value !== p.first) {
      p.mode = 'create'; p.value = ''; p.first = ''; p.error = 'الرمزان غير متطابقين. حاولي من جديد.';
      return render();
    }
    p.busy = true;
    const rec = await SEC.makePinRecord(p.value);
    p.busy = false;
    if (p.context === 'setup') { ui.setup.pinRecord = rec; ui.pin = null; ui.setup.step = (await SEC.faceIdAvailable()) ? 'faceid' : 'rate'; return render(); }
    await saveSecurity({ ...rec, failCount: 0, lockUntil: 0 });
    ui.pin = null;
    toast('تم تغيير الرمز السري');
    back();
  }
}

function showLock() {
  if (ui.updateReady) { location.reload(); return; }
  ui.unlocked = false;
  ui.afterUnlock = route.name !== 'lock' && route.name !== 'boot' ? { route, stack } : null;
  closeSheet();
  ui.pin = { mode: 'unlock', value: '', error: '' };
  route = { name: 'lock', params: {} };
  stack = [];
  render(true);
}

function unlocked() {
  ui.unlocked = true;
  ui.pin = null;
  Cloud.syncNow();
  if (ui.afterUnlock) { route = ui.afterUnlock.route; stack = ui.afterUnlock.stack; ui.afterUnlock = null; render(true); }
  else tab('home');
}

// ---------------------------------------------------------------- الأحداث
const ACT = {};
ACT.tab = (el) => tab(el.dataset.to);
ACT.back = () => back();
ACT.go = (el) => { ui.formError = ''; if (el.dataset.to === 'accountNew') ui.draft = {}; go(el.dataset.to, { id: el.dataset.id }); };
ACT.newOp = () => { ui.formError = ''; ui.draft = newDraft(); go('opForm'); };

// ---------- المزامنة: الأزرار
ACT.syncRestoreStart = () => go('syncLogin', { mode: 'restore' });
ACT.syncLoginStart = () => go('syncLogin', { mode: 'connect' });
ACT.syncReloginStart = () => go('syncLogin', { mode: 'relogin' });
ACT.syncRetry = () => { Cloud.syncNow(); render(); };
ACT.togglePw = (el) => {
  const i = document.getElementById(el.dataset.for);
  if (i) i.type = i.type === 'password' ? 'text' : 'password';
};
ACT.syncLogout = async () => {
  await Cloud.syncNow();
  const n = Cloud.st.pending;
  openSheet({
    title: 'تسجيل الخروج من هذا الجهاز؟',
    text: n
      ? `على هذا الجهاز ${changesLabel(n)} لم تُرفع بعد، وستضيع إن خرجتِ الآن. اتصلي بالإنترنت أولاً، ثم اضغطي «مزامنة الآن».`
      : 'تُمسح كل البيانات من هذا الجهاز فقط، وتبقى محفوظة في حسابك. تسترجعينها بالدخول من جديد.',
    actions: [{ label: n ? 'تسجيل الخروج رغم ذلك' : 'تسجيل الخروج', kind: 'danger', fn: async () => { closeSheet(); await Cloud.logout(); location.reload(); } }],
  });
};

function formMsg(err, progress) {
  const e = document.getElementById('sync-err');
  const p = document.getElementById('sync-progress');
  if (e) { e.textContent = err || ''; e.classList.toggle('hidden', !err); }
  if (p) { p.textContent = progress || ''; p.classList.toggle('hidden', !progress); }
}
function formBusy(on) {
  const b = document.getElementById('sync-submit');
  if (b) b.disabled = on;
  document.querySelectorAll('form[data-form] input').forEach((i) => { i.disabled = on; });
}
const progressText = (verb) => (done, total) => formMsg('', total ? `${verb}… ${done} من ${total}` : `${verb}… ${done}`);

async function afterRestore() {
  await loadState();
  if (S.settings && S.settings.setupDone && S.security && S.security.pinHash) {
    ui.unlocked = true;
    DB.requestPersistence();
    tab('home');
    toast('رجعت بياناتك كلها إلى هذا الجهاز');
    return true;
  }
  return false;
}

async function submitSync(form) {
  const kind = form.dataset.form;
  const v = (name) => ((form.elements[name] && form.elements[name].value) || '').trim();
  const email = v('email');
  const pass = (form.elements['s-pass'] || {}).value || '';
  formMsg('', '');
  if (kind !== 'password' && !validEmail(email)) return formMsg('اكتبي الإيميل بشكل صحيح.');
  if (!pass) return formMsg('اكتبي كلمة السر.');
  if (kind === 'signup' || kind === 'password') {
    if (!strongPw(pass)) return formMsg('كلمة السر ضعيفة. استعملي 10 حروف وأرقام على الأقل.');
    if (pass !== (form.elements['s-pass2'] || {}).value) return formMsg('كلمتا السر غير متطابقتين.');
  }
  formBusy(true);
  try {
    if (kind === 'signup') {
      formMsg('', 'يُنشأ الحساب…');
      await Cloud.createAccount(email, pass, progressText('يُشفَّر ويُرفع'));
      back();
      toast(Cloud.st.pending ? 'أُنشئ الحساب، ويكمل الرفع عندما يعود الاتصال.' : 'تم: بياناتك محفوظة ومشفّرة في حسابك.');
      return;
    }
    if (kind === 'password') {
      formMsg('', 'تتغيّر كلمة السر…');
      await Cloud.changePassword(form.elements['s-old'].value, pass);
      back();
      toast('تم تغيير كلمة السر.');
      return;
    }
    const mode = form.dataset.mode;
    if (mode === 'relogin') {
      formMsg('', 'جارٍ الدخول…');
      await Cloud.relogin(pass);
      back();
      toast('تم، والمزامنة تعمل من جديد.');
      return;
    }
    formMsg('', 'جارٍ الدخول…');
    const p = await Cloud.signIn(email, pass);
    if (mode === 'restore') {
      if (p.empty) {
        await Cloud.uploadFrom(p);
        toast('حسابك فارغ، فلنبدأ الإعداد. كل ما تسجّلينه يُحفظ فيه.');
        startSetup();
        ACT.setupNext();
        return;
      }
      await Cloud.restoreFrom(p, progressText('تنزل بياناتك'));
      if (!(await afterRestore())) { startSetup(); ACT.setupNext(); }
      return;
    }
    // من الإعدادات، والجهاز فيه بيانات
    if (p.empty) {
      formMsg('', 'يُرفع…');
      await Cloud.uploadFrom(p, progressText('يُشفَّر ويُرفع'));
      back();
      toast('تم: بياناتك محفوظة ومشفّرة في حسابك.');
      return;
    }
    formBusy(false);
    formMsg('', '');
    openSheet({
      title: 'في حسابك بيانات محفوظة',
      text: 'هل تستبدلين بيانات هذا الجهاز ببيانات الحساب؟ ما على هذا الجهاز ولم يُحفظ في الحساب سيُمسح. إن لم تكوني متأكدة، صدّري نسخة احتياطية أولاً.',
      actions: [{ label: 'استبدال ببيانات الحساب', kind: 'danger', fn: async () => {
        closeSheet();
        formBusy(true);
        try {
          await Cloud.restoreFrom(p, progressText('تنزل بياناتك'));
          await afterRestore();
        } catch (e) { formBusy(false); formMsg(cloudErr(e)); }
      } }],
    });
  } catch (e) {
    formBusy(false);
    formMsg(cloudErr(e));
  }
}
document.addEventListener('submit', (e) => {
  const f = e.target;
  if (!f.dataset || !f.dataset.form) return;
  e.preventDefault();
  submitSync(f);
});
ACT.cancelForm = () => { ui.draft = null; ui.formError = ''; back(); };
ACT.toggleTotal = async () => { await saveSettings({ totalCurrency: (S.settings.totalCurrency || 'USD') === 'USD' ? 'ILS' : 'USD' }); render(); };
ACT.debtsTab = (el) => { ui.debtsTab = el.dataset.tab; if (route.name !== 'debts') tab('debts'); else render(); };
ACT.openAccount = (el) => go('account', { id: el.dataset.id });
ACT.openDebt = (el) => go('debt', { id: el.dataset.id });
ACT.histFilter = (el) => { ui.historyFilter = el.dataset.v; ui.historyLimit = 150; render(); };
ACT.moreHistory = () => { ui.historyLimit += 150; render(); };
ACT.month = (el) => { ui.reportMonth = F.shiftMonth(ui.reportMonth, Number(el.dataset.v)); render(); };
ACT.reportCur = (el) => { ui.reportCur = el.dataset.v; render(); };
ACT.catKind = (el) => { ui.catKind = el.dataset.v; render(); };
ACT.pin = (el) => pinKey(el.dataset.k);
ACT.browserAnyway = () => { ui.browserOk = true; startSetup(); };

ACT.placeInfo = (el) => {
  const place = el.dataset.place, cur = el.dataset.cur;
  let mine = 0, others = 0;
  for (const [k, v] of S.c.holdings) {
    const [owner, p, c] = k.split('|');
    if (p !== place || c !== cur) continue;
    if (owner === L.ME) mine += v; else others += v;
  }
  openSheet({
    title: PLACE_NAME[place] + ' · ' + CUR_NAME[cur],
    html: `<div class="card rows" style="margin-top:4px"><div class="row"><span>لي</span>${n(mine, cur)}</div><div class="row"><span>للآخرين</span>${n(others, cur)}</div><div class="row"><b style="font-weight:600">المجموع</b>${n(mine + others, cur)}</div></div>`,
    cancelLabel: 'إغلاق',
  });
};

// عمليات الحساب
const accPreset = (type, id) => { ui.formError = ''; ui.draft = newDraft({ type, accountId: id, lockType: true }); go('opForm'); };
ACT.accDeposit = (el) => accPreset('deposit', el.dataset.id);
ACT.accWithdraw = (el) => accPreset('withdraw', el.dataset.id);
ACT.accBorrow = (el) => accPreset('borrow', el.dataset.id);
ACT.accRepay = (el) => {
  const id = el.dataset.id;
  const has = S.c.debts.some((d) => d.kind === 'payable' && !d.closed && d.accountId === id);
  if (!has) return toast('لا يوجد دَين عليكِ لهذا الحساب.');
  accPreset('repay', id);
};
ACT.openPerson = (el) => go('person', { key: el.dataset.key });
ACT.payPerson = (el) => {
  const g = findGroup(el.dataset.key);
  if (!g || !g.debts.length) return toast('لا يوجد دَين مفتوح هنا.');
  ui.formError = '';
  ui.draft = newDraft({ type: g.kind === 'payable' ? 'repay' : 'collect', debtId: g.debts[0].id, accountId: g.accountId, lockType: true, personKey: g.key });
  go('opForm');
};
ACT.payDebt = (el) => {
  const d = S.c.debtMap.get(el.dataset.id);
  if (!d) return;
  ui.formError = '';
  ui.draft = newDraft({ type: d.kind === 'payable' ? 'repay' : 'collect', debtId: d.id, accountId: d.accountId, lockType: true });
  go('opForm');
};
ACT.newDebt = () => { ui.formError = ''; ui.draft = newDraft({ type: ui.debtsTab === 'payable' ? 'borrow' : 'lend', lockType: true, debtNew: true }); go('opForm'); };
ACT.newDebtOpen = () => { ui.formError = ''; ui.draft = newDraft({ type: 'debt_open', lockType: true, debtKind: ui.debtsTab === 'payable' ? 'payable' : 'receivable' }); go('opForm'); };

// النموذج
ACT.setType = (el) => { const d = ui.draft; d.type = el.dataset.v; normalizeDraft(d, true); ui.formError = ''; render(); };
ACT.set = (el) => {
  const d = ui.draft;
  d[el.dataset.k] = el.dataset.v;
  // جوال باي بالشيكل فقط: اختيار الدولار ينقل المكان إلى البنك
  if (el.dataset.k === 'currency' && el.dataset.v === 'USD' && d.place === 'jawwal' && d.type !== 'debt_open') d.place = 'bank';
  if (el.dataset.k === 'debtId') {
    const db = S.c.debtMap.get(el.dataset.v);
    if (db) { d.currency = db.currency; if (db.currency === 'USD' && d.place === 'jawwal') d.place = 'bank'; }
  }
  normalizeDraft(d, false);
  ui.formError = '';
  render();
};
ACT.saveOp = async (el) => {
  const d = ui.draft;
  const { tx, error } = buildTx(d);
  if (error) { ui.formError = error; return render(); }
  el.disabled = true;
  const err = await persistTx(tx);
  if (err) { ui.formError = err; el.disabled = false; return render(); }
  ui.draft = null; ui.formError = '';
  if (d.mode === 'add' && tx.place) { ui.lastCurrency = tx.currency; ui.lastPlace = tx.place; }
  toast(d.mode === 'edit' ? 'تم حفظ التعديل' : 'تم حفظ العملية');
  back();
};
ACT.trashFromForm = async () => {
  const id = ui.draft.id;
  const ok = await trashTx(id);
  if (ok) { ui.draft = null; back(); }
};

ACT.txMenu = (el) => {
  const t = S.transactions.find((x) => x.id === el.dataset.id);
  if (!t) return;
  const x = describe(t);
  const actions = [];
  if (L.DEBT_CREATING.includes(t.type) && route.name !== 'debt') actions.push({ label: 'عرض الدَّين', kind: 'secondary', fn: () => go('debt', { id: t.id }) });
  actions.push({ label: 'تعديل', kind: 'primary', fn: () => { ui.formError = ''; ui.draft = draftFromTx(t); go('opForm'); } });
  actions.push({ label: 'نقل إلى المحذوفات', kind: 'danger', fn: async () => { closeSheet(); const ok = await trashTx(t.id); if (ok) { if (route.name === 'debt' && route.params.id === t.id) back(); else render(); } } });
  openSheet({
    title: x.title,
    html: `<p class="hint">${esc(L.TYPE_LABELS[t.type])} · ${esc(F.dateLabel(t.date, true))}${t.note ? ' · ' + esc(t.note) : ''}</p><p style="font-size:22px;font-weight:600;color:var(--ink)"><span class="num">${money(t.amount, t.currency)}</span></p>`,
    actions,
  });
};
ACT.trashMenu = (el) => {
  const t = S.transactions.find((x) => x.id === el.dataset.id);
  if (!t) return;
  openSheet({
    title: describe(t).title,
    html: `<p style="font-size:22px;font-weight:600;color:var(--ink)"><span class="num">${money(t.amount, t.currency)}</span></p>`,
    actions: [
      { label: 'استرجاع', kind: 'primary', fn: async () => { closeSheet(); await restoreTx(t.id); } },
      { label: 'حذف نهائي', kind: 'danger', fn: () => confirmPurge([t.id], []) },
    ],
  });
};

// الحسابات
ACT.saveAccount = async () => {
  const d = ui.draft;
  const name = (d.name || '').trim();
  if (!name) { ui.formError = 'اكتبي اسم الحساب.'; return render(); }
  if (S.accounts.some((a) => a.name.trim() === name)) { ui.formError = 'يوجد حساب بهذا الاسم.'; return render(); }
  const acc = { id: uid('a'), name: name.slice(0, 40), createdAt: Date.now() };
  const txs = [];
  for (const [key, place, cur] of [['bankUSD', 'bank', 'USD'], ['bankILS', 'bank', 'ILS'], ['jawwalILS', 'jawwal', 'ILS']]) {
    const v = (d[key] || '').trim();
    if (!v) continue;
    const amt = F.parseAmount(v);
    if (!Number.isFinite(amt)) { ui.formError = 'اكتبي المبالغ بالأرقام فقط.'; return render(); }
    if (amt > 0) txs.push({ id: uid('t'), type: 'opening', owner: acc.id, place, currency: cur, amount: amt, date: F.today(), note: '', createdAt: Date.now(), updatedAt: Date.now(), deleted: false });
  }
  await DB.commit({ put: { accounts: [acc], transactions: txs } });
  S.accounts.push(acc);
  S.transactions.push(...txs);
  recompute();
  ui.draft = null; ui.formError = '';
  toast('أُضيف الحساب');
  route = { name: 'account', params: { id: acc.id } };
  render(true);
};
ACT.renameAccount = async (el) => {
  const id = el.dataset.id;
  const name = document.getElementById('accName').value.trim();
  if (!name) { ui.formError = 'اكتبي اسم الحساب.'; return render(); }
  if (S.accounts.some((a) => a.id !== id && a.name.trim() === name)) { ui.formError = 'يوجد حساب بهذا الاسم.'; return render(); }
  const acc = { ...S.accounts.find((a) => a.id === id), name: name.slice(0, 40) };
  await DB.commit({ put: { accounts: [acc] } });
  S.accounts = S.accounts.map((a) => (a.id === id ? acc : a));
  ui.formError = '';
  toast('تم حفظ الاسم');
  back();
};
ACT.deleteAccount = (el) => {
  const id = el.dataset.id;
  const err = L.canDeleteAccount(id, S);
  if (err) return openSheet({ title: 'لا يمكن حذف الحساب', text: err, cancelLabel: 'حسناً' });
  openSheet({
    title: 'حذف الحساب؟', text: 'هذا الحساب ليس له أي عملية، وسيُحذف نهائياً.',
    actions: [{ label: 'حذف', kind: 'danger', fn: async () => {
      await DB.commit({ del: { accounts: [id] } });
      S.accounts = S.accounts.filter((a) => a.id !== id);
      recompute();
      toast('حُذف الحساب');
      tab('others');
    } }],
  });
};

// التصنيفات
ACT.addCategory = () => openSheet({
  title: ui.catKind === 'expense' ? 'تصنيف مصاريف جديد' : 'تصنيف دخل جديد',
  input: { label: 'اسم التصنيف', placeholder: 'مثلاً تعليم' },
  actions: [{ label: 'إضافة', kind: 'primary', fn: async (v, setError) => {
    const name = (v || '').trim();
    if (!name) { setError('اكتبي اسم التصنيف.'); return false; }
    if (S.categories.some((c) => c.kind === ui.catKind && c.name === name)) { setError('هذا التصنيف موجود.'); return false; }
    const others = S.categories.filter((c) => c.kind === ui.catKind);
    const fixed = others.find((c) => c.fixed);
    const cat = { id: uid('c'), name: name.slice(0, 30), kind: ui.catKind, order: (fixed ? fixed.order : 0) - 0.5 };
    await DB.commit({ put: { categories: [cat] } });
    S.categories.push(cat);
    S.categories.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    render();
  } }],
});
ACT.catMenu = (el) => {
  const cat = S.categories.find((c) => c.id === el.dataset.id);
  if (!cat || cat.fixed) return;
  openSheet({
    title: cat.name,
    input: { label: 'تعديل الاسم', value: cat.name },
    actions: [
      { label: 'حفظ الاسم', kind: 'primary', fn: async (v, setError) => {
        const name = (v || '').trim();
        if (!name) { setError('اكتبي اسم التصنيف.'); return false; }
        if (S.categories.some((c) => c.id !== cat.id && c.kind === cat.kind && c.name === name)) { setError('هذا الاسم موجود.'); return false; }
        const nc = { ...cat, name: name.slice(0, 30) };
        await DB.commit({ put: { categories: [nc] } });
        S.categories = S.categories.map((c) => (c.id === cat.id ? nc : c));
        recompute(); render();
      } },
      { label: 'حذف التصنيف', kind: 'danger', fn: async () => {
        const r = L.deleteCategory(S, cat.id);
        if (r.error) return toast(r.error);
        await DB.commit({ put: { transactions: r.moved }, del: { categories: [cat.id] } });
        S.categories = r.categories; S.transactions = r.transactions;
        recompute(); render();
        toast(r.moved.length ? `حُذف التصنيف، وانتقلت عملياته (${r.moved.length}) إلى «أخرى»` : 'حُذف التصنيف');
      } },
    ],
  });
};

// الإعدادات
ACT.editRate = () => openSheet({
  title: 'سعر صرف الدولار',
  text: 'يُستخدم لحساب المجموع التقريبي فقط، وكقيمة مقترحة في دفعات الديون بعملة أخرى. لا يغيّر أي رصيد.',
  input: { label: 'كم شيكلاً يساوي 1 دولار؟', value: String(S.settings.rate), inputmode: 'decimal' },
  actions: [{ label: 'حفظ', kind: 'primary', fn: async (v, setError) => {
    const r = F.parseRate(v);
    if (!Number.isFinite(r)) { setError('اكتبي السعر بالأرقام، مثلاً 3.70'); return false; }
    await saveSettings({ rate: r }); render();
  } }],
});
ACT.changePin = () => { ui.pin = { mode: 'verifyOld', value: '', error: '', context: 'change' }; go('pinChange'); };
ACT.faceForPin = async () => {
  try {
    if (await SEC.checkFaceId(S.security.faceIdCred)) { ui.pin.mode = 'create'; ui.pin.value = ''; ui.pin.error = ''; render(); }
  } catch (e) { ui.pin.error = 'لم يتم التحقق. اكتبي الرمز الحالي.'; render(); }
};
ACT.toggleFace = async () => {
  if (S.security.faceIdCred) {
    return openSheet({
      title: 'إيقاف Face ID؟', text: 'سيُطلب الرمز السري فقط لفتح التطبيق.',
      actions: [{ label: 'إيقاف', kind: 'danger', fn: async () => { await saveSecurity({ faceIdCred: null }); render(); } }],
    });
  }
  if (!(await SEC.faceIdAvailable())) return toast('Face ID غير متاح على هذا الجهاز أو في هذا المتصفح.');
  try {
    const cred = await SEC.registerFaceId();
    await saveSecurity({ faceIdCred: cred });
    toast('تم تفعيل Face ID');
    render();
  } catch (e) { toast('لم يتم تفعيل Face ID.'); }
};
ACT.faceUnlock = async () => {
  try {
    if (await SEC.checkFaceId(S.security.faceIdCred)) { await saveSecurity({ failCount: 0, lockUntil: 0 }); return unlocked(); }
    ui.pin.error = 'لم يتم التحقق. استخدمي الرمز السري.'; render();
  } catch (e) { ui.pin.error = 'لم يتم التحقق. استخدمي الرمز السري.'; render(); }
};

ACT.exportBackup = () => openSheet({
  title: 'تصدير نسخة احتياطية',
  text: 'ستُشفَّر النسخة برمزك السري الحالي. لفتحها لاحقاً ستحتاجين هذا الرمز نفسه.',
  input: { label: 'رمزك السري', type: 'password', inputmode: 'numeric', autocomplete: 'off' },
  actions: [{ label: 'تجهيز الملف', kind: 'primary', fn: async (v, setError) => {
    if (!(await SEC.verifyPin(v || '', S.security))) { setError('الرمز غير صحيح.'); return false; }
    const data = {
      app: 'hesabati', version: 2, exportedAt: new Date().toISOString(),
      settings: S.settings, accounts: S.accounts, categories: S.categories, transactions: S.transactions,
      gold: S.gold, goldPlaces: S.goldPlaces, subscriptions: S.subs,
    };
    const enc = await SEC.encryptBackup(data, v);
    const name = 'hesabati-backup-' + F.today() + '.json';
    const file = new File([JSON.stringify(enc)], name, { type: 'application/json' });
    closeSheet();
    openSheet({
      title: 'الملف جاهز',
      text: 'احفظيه في «الملفات» أو في iCloud Drive. يحتوي على كل بياناتك مشفّرة.',
      actions: [{ label: 'حفظ الملف', kind: 'primary', fn: async () => {
        let done = false;
        try {
          if (navigator.canShare && navigator.canShare({ files: [file] })) {
            await navigator.share({ files: [file], title: 'نسخة حساباتي' });
            done = true;
          }
        } catch (e) { if (e && e.name === 'AbortError') return false; }
        if (!done) {
          const url = URL.createObjectURL(file);
          const a = document.createElement('a');
          a.href = url; a.download = name;
          document.body.appendChild(a); a.click(); a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 10000);
        }
        await saveSettings({ lastBackupAt: new Date().toISOString() });
        toast('تم حفظ النسخة الاحتياطية');
        render();
      } }],
    });
    return false;
  } }],
});

ACT.importBackup = () => openSheet({
  title: 'استيراد نسخة احتياطية',
  text: 'سيستبدل الاستيراد كل البيانات الموجودة الآن في التطبيق ببيانات النسخة. إن كانت لديك بيانات جديدة، صدّري نسخة منها أولاً.',
  actions: [{ label: 'اختيار الملف', kind: 'primary', fn: () => { document.getElementById('import-file')?.click(); } }],
});

async function onImportFile(file) {
  let parsed;
  try { parsed = JSON.parse(await file.text()); } catch (e) { parsed = null; }
  if (!parsed || parsed.format !== 'hesabati-backup') {
    return openSheet({ title: 'ملف غير صالح', text: 'هذا الملف ليس نسخة احتياطية من «حساباتي».', cancelLabel: 'حسناً' });
  }
  openSheet({
    title: 'رمز النسخة',
    text: 'اكتبي الرمز السري الذي كان مستخدماً عند تصدير هذه النسخة.',
    input: { label: 'الرمز السري', type: 'password', inputmode: 'numeric', autocomplete: 'off' },
    actions: [{ label: 'فتح النسخة', kind: 'primary', fn: async (v, setError) => {
      let data;
      try { data = await SEC.decryptBackup(parsed, v || ''); } catch (e) { setError('الرمز غير صحيح لهذه النسخة.'); return false; }
      const valid = data && data.app === 'hesabati' && Array.isArray(data.transactions) && Array.isArray(data.accounts) && Array.isArray(data.categories) && data.settings
        && data.transactions.every((t) => t && typeof t.id === 'string' && Number.isInteger(t.amount) && L.TYPE_LABELS[t.type])
        && (data.gold == null || (Array.isArray(data.gold) && data.gold.every((g) => g && typeof g.id === 'string' && Number.isInteger(g.mg) && (g.kind === 'in' || g.kind === 'out'))))
        && (data.goldPlaces == null || Array.isArray(data.goldPlaces))
        && (data.subscriptions == null || Array.isArray(data.subscriptions));
      if (!valid) { setError('محتوى النسخة غير مكتمل، ولم يتغيّر شيء.'); return false; }
      closeSheet();
      const count = data.transactions.filter((t) => !t.deleted).length;
      openSheet({
        title: 'استبدال البيانات؟',
        text: `تاريخ النسخة: ${F.dateLabel(data.exportedAt.slice(0, 10), true)}. عدد العمليات: ${count}، وعدد الحسابات: ${data.accounts.length}. ستحلّ محل كل البيانات الحالية.`,
        actions: [{ label: 'استبدال البيانات', kind: 'danger', fn: async () => {
          await DB.replaceAll(data, S.security);
          await loadState();
          toast('تم استيراد النسخة');
          tab('home');
        } }],
      });
      return false;
    } }],
  });
}

// الذهب
function newGoldDraft(kind) {
  const last = S.gold.filter((g) => !g.deleted).sort(L.byDateDesc())[0];
  return { mode: 'add', id: null, createdAt: null, kind, weightStr: '', karat: last ? last.karat : 21,
    placeId: (last && S.goldPlaces.some((p) => p.id === last.placeId) ? last.placeId : (S.goldPlaces[0] || {}).id) || '',
    date: F.today(), note: '', usdStr: '', aedStr: '' };
}
function addGoldPlace(after) {
  openSheet({
    title: 'مكان جديد للذهب',
    input: { label: 'اسم المكان', placeholder: 'مثلاً عند سماح' },
    actions: [{ label: 'إضافة', kind: 'primary', fn: async (v, setError) => {
      const name = (v || '').trim().slice(0, 30);
      if (!name) { setError('اكتبي اسم المكان.'); return false; }
      if (S.goldPlaces.some((p) => p.name === name)) { setError('هذا المكان موجود.'); return false; }
      const place = { id: uid('gp'), name, createdAt: Date.now() };
      const list = [...S.goldPlaces, place];
      await DB.commit({ meta: { goldPlaces: list } });
      S.goldPlaces = list;
      closeSheet();
      if (after) after(place); else render();
    } }],
  });
}
function openGoldForm(kind) {
  const go2 = () => { ui.formError = ''; ui.gdraft = newGoldDraft(kind); go('goldForm'); };
  if (!S.goldPlaces.length) return addGoldPlace(() => go2());
  go2();
}
ACT.goldAdd = () => openGoldForm('in');
ACT.goldOut = () => {
  if (!L.KARATS.some((k) => (S.g.byKarat[k] || 0) > 0)) return toast('لا يوجد ذهب مسجّل لإخراجه.');
  openGoldForm('out');
};
ACT.goldPlaceAdd = () => addGoldPlace();
ACT.cancelGold = () => { ui.gdraft = null; ui.formError = ''; back(); };
ACT.gset = (el) => { ui.gdraft[el.dataset.k] = el.dataset.v; ui.formError = ''; render(); };
ACT.saveGold = async (el) => {
  const d = ui.gdraft;
  const mg = F.parseWeight(d.weightStr);
  if (!Number.isFinite(mg)) { ui.formError = 'اكتبي الوزن بالأرقام (حتى 3 أرقام بعد الفاصلة).'; return render(); }
  let costUSD = null, costAED = null;
  if (d.kind === 'in') {
    if (String(d.usdStr || '').trim()) { costUSD = F.parseAmount(d.usdStr); if (!Number.isFinite(costUSD)) { ui.formError = 'اكتبي مبلغ الدولار بالأرقام.'; return render(); } }
    if (String(d.aedStr || '').trim()) { costAED = F.parseAmount(d.aedStr); if (!Number.isFinite(costAED)) { ui.formError = 'اكتبي مبلغ الدرهم بالأرقام.'; return render(); } }
    if (costUSD === 0) costUSD = null;
    if (costAED === 0) costAED = null;
  }
  const old = d.id ? S.gold.find((g) => g.id === d.id) : null;
  const entry = {
    id: d.id || uid('g'), kind: d.kind, mg, karat: Number(d.karat), placeId: d.placeId, date: d.date,
    note: (d.note || '').trim().slice(0, 120), costUSD, costAED,
    createdAt: d.createdAt || Date.now(), updatedAt: Date.now(), deleted: !!(old && old.deleted),
  };
  const err = L.validateGold(entry, S.gold, S.goldPlaces);
  if (err) { ui.formError = err; return render(); }
  el.disabled = true;
  await DB.commit({ put: { gold: [entry] } });
  const i = S.gold.findIndex((g) => g.id === entry.id);
  if (i >= 0) S.gold[i] = entry; else S.gold.push(entry);
  recompute();
  ui.gdraft = null; ui.formError = '';
  toast(d.mode === 'edit' ? 'تم حفظ التعديل' : 'تم الحفظ');
  back();
};
async function trashGold(id) {
  const err = L.canDeleteGold(id, S.gold);
  if (err) { openSheet({ title: 'لا يمكن الحذف الآن', text: err, cancelLabel: 'حسناً' }); return false; }
  const e = { ...S.gold.find((g) => g.id === id), deleted: true, deletedAt: Date.now() };
  await DB.commit({ put: { gold: [e] } });
  S.gold = S.gold.map((g) => (g.id === id ? e : g));
  recompute();
  toast('نُقلت الحركة إلى المحذوفات', { label: 'تراجع', fn: () => restoreGold(id) });
  return true;
}
async function restoreGold(id) {
  const err = L.canRestoreGold(id, S.gold);
  if (err) { openSheet({ title: 'لا يمكن الاسترجاع', text: err, cancelLabel: 'حسناً' }); return false; }
  const e = { ...S.gold.find((g) => g.id === id), deleted: false };
  delete e.deletedAt;
  await DB.commit({ put: { gold: [e] } });
  S.gold = S.gold.map((g) => (g.id === id ? e : g));
  recompute();
  toast('استُرجعت الحركة');
  render();
  return true;
}
ACT.trashGoldForm = async () => { const ok = await trashGold(ui.gdraft.id); if (ok) { ui.gdraft = null; back(); } };
ACT.goldMenu = (el) => {
  const e = S.gold.find((g) => g.id === el.dataset.id);
  if (!e) return;
  openSheet({
    title: (e.kind === 'in' ? 'إضافة ذهب' : 'إخراج ذهب') + ' · ' + goldPlaceName(e.placeId),
    html: `<p class="hint">عيار ${e.karat} · ${esc(F.dateLabel(e.date, true))}${e.note ? ' · ' + esc(e.note) : ''}</p><p style="font-size:22px;font-weight:600;color:var(--ink)"><span class="num">${F.grams(e.mg)}</span></p>${goldCostTag(e)}`,
    actions: [
      { label: 'تعديل', kind: 'primary', fn: () => {
        ui.formError = '';
        ui.gdraft = { mode: 'edit', id: e.id, createdAt: e.createdAt, kind: e.kind, weightStr: F.plainWeight(e.mg), karat: e.karat, placeId: e.placeId,
          date: e.date, note: e.note || '', usdStr: e.costUSD ? F.plainNumber(e.costUSD) : '', aedStr: e.costAED ? F.plainNumber(e.costAED) : '' };
        go('goldForm');
      } },
      { label: 'نقل إلى المحذوفات', kind: 'danger', fn: async () => { closeSheet(); const ok = await trashGold(e.id); if (ok) render(); } },
    ],
  });
};
ACT.trashGoldMenu = (el) => {
  const e = S.gold.find((g) => g.id === el.dataset.id);
  if (!e) return;
  openSheet({
    title: (e.kind === 'in' ? 'إضافة ذهب' : 'إخراج ذهب') + ' · ' + goldPlaceName(e.placeId),
    html: `<p style="font-size:22px;font-weight:600;color:var(--ink)"><span class="num">${F.grams(e.mg)}</span> · عيار ${e.karat}</p>`,
    actions: [
      { label: 'استرجاع', kind: 'primary', fn: async () => { closeSheet(); await restoreGold(e.id); } },
      { label: 'حذف نهائي', kind: 'danger', fn: () => confirmPurge([], [e.id]) },
    ],
  });
};
ACT.emptyTrash = () => {
  confirmPurge(S.transactions.filter((t) => t.deleted).map((t) => t.id), S.gold.filter((g) => g.deleted).map((g) => g.id), true);
};
ACT.goldPlaceMenu = (el) => {
  const p = S.goldPlaces.find((x) => x.id === el.dataset.id);
  if (!p) return;
  openSheet({
    title: p.name,
    input: { label: 'تعديل الاسم', value: p.name },
    actions: [
      { label: 'حفظ الاسم', kind: 'primary', fn: async (v, setError) => {
        const name = (v || '').trim().slice(0, 30);
        if (!name) { setError('اكتبي اسم المكان.'); return false; }
        if (S.goldPlaces.some((x) => x.id !== p.id && x.name === name)) { setError('هذا الاسم موجود.'); return false; }
        const list = S.goldPlaces.map((x) => (x.id === p.id ? { ...x, name } : x));
        await DB.commit({ meta: { goldPlaces: list } });
        S.goldPlaces = list;
        render();
      } },
      { label: 'حذف المكان', kind: 'danger', fn: async () => {
        if (S.gold.some((g) => g.placeId === p.id)) {
          closeSheet();
          openSheet({ title: 'لا يمكن حذف المكان', text: 'لهذا المكان حركات ذهب مسجّلة. يمكنك تعديل اسمه.', cancelLabel: 'حسناً' });
          return;
        }
        const list = S.goldPlaces.filter((x) => x.id !== p.id);
        await DB.commit({ meta: { goldPlaces: list } });
        S.goldPlaces = list;
        toast('حُذف المكان');
        render();
      } },
    ],
  });
};

// الاشتراكات
async function saveSubs(list) { await DB.commit({ meta: { subscriptions: list } }); S.subs = list; }
ACT.subNew = () => {
  ui.formError = '';
  ui.sdraft = { mode: 'add', id: null, name: '', amountStr: '', currency: 'USD', place: 'bank', period: '1', monthsStr: '', nextDate: '', status: 'active', createdAt: null };
  go('subForm');
};
ACT.cancelSub = () => { ui.sdraft = null; ui.formError = ''; back(); };
ACT.sset = (el) => {
  const d = ui.sdraft;
  d[el.dataset.k] = el.dataset.v;
  if (el.dataset.k === 'currency' && d.currency === 'USD' && d.place === 'jawwal') d.place = 'bank';
  if (el.dataset.k === 'place' && d.place === 'jawwal') d.currency = 'ILS';
  ui.formError = '';
  render();
};
ACT.saveSub = async (el) => {
  const d = ui.sdraft;
  const amount = F.parseAmount(d.amountStr);
  if (!Number.isFinite(amount)) { ui.formError = 'اكتبي المبلغ بالأرقام.'; return render(); }
  const months = d.period === 'custom' ? Number(String(d.monthsStr).replace(/[٠-٩]/g, (x) => String(x.charCodeAt(0) - 0x0660))) : Number(d.period);
  const old = d.id ? S.subs.find((x) => x.id === d.id) : null;
  const sub = { ...(old || {}), id: d.id || uid('s'), name: (d.name || '').trim().slice(0, 40), amount, currency: d.currency, place: d.place, months,
    nextDate: d.nextDate, status: old ? old.status : 'active', createdAt: d.createdAt || Date.now(), updatedAt: Date.now() };
  const err = L.validateSub(sub);
  if (err) { ui.formError = err; return render(); }
  el.disabled = true;
  await saveSubs(old ? S.subs.map((x) => (x.id === sub.id ? sub : x)) : [...S.subs, sub]);
  ui.sdraft = null; ui.formError = '';
  toast('تم حفظ الاشتراك');
  back();
};
ACT.deleteSub = () => {
  const id = ui.sdraft.id;
  openSheet({
    title: 'حذف الاشتراك؟', text: 'يُحذف الاشتراك من القائمة. المبالغ التي دفعتِها سابقاً تبقى في مصاريفك كما هي.',
    actions: [{ label: 'حذف', kind: 'danger', fn: async () => {
      await saveSubs(S.subs.filter((x) => x.id !== id));
      ui.sdraft = null; closeSheet(); toast('حُذف الاشتراك'); back();
    } }],
  });
};
ACT.subPaid = (el) => {
  const s = S.subs.find((x) => x.id === el.dataset.id);
  if (!s) return;
  openSheet({
    title: 'دفع اشتراك ' + s.name,
    text: `من ${PLACE_NAME[s.place]} بال${CUR_NAME[s.currency]}، ويُسجَّل مصروفاً في «اشتراكات وبرامج عمل». إن تغيّر السعر، عدّلي المبلغ فيُحفظ سعراً جديداً.`,
    input: { label: 'المبلغ المدفوع', value: F.plainNumber(s.amount), inputmode: 'decimal' },
    actions: [{ label: 'تسجيل الدفع', kind: 'primary', fn: async (v, setError) => {
      const amt = F.parseAmount(v);
      if (!Number.isFinite(amt) || amt <= 0) { setError('اكتبي المبلغ بالأرقام.'); return false; }
      const cat = S.categories.some((c) => c.id === L.SUB_CATEGORY) ? L.SUB_CATEGORY : L.OTHER_CATEGORY.expense;
      const tx = { id: uid('t'), type: 'expense', amount: amt, currency: s.currency, place: s.place, categoryId: cat, date: F.today(), note: '',
        subscriptionId: s.id, subName: s.name, createdAt: Date.now(), updatedAt: Date.now(), deleted: false };
      const err = L.validateTx(tx, S);
      if (err) { setError(err); return false; }
      const ns = { ...s, amount: amt, nextDate: L.addMonths(s.nextDate, s.months), updatedAt: Date.now() };
      const list = S.subs.map((x) => (x.id === s.id ? ns : x));
      await DB.commit({ put: { transactions: [tx] }, meta: { subscriptions: list } });
      S.transactions.push(tx); S.subs = list; recompute();
      closeSheet();
      toast('سُجّل الدفع · التجديد القادم ' + F.dateLabel(ns.nextDate));
      render();
    } }],
  });
};
ACT.subCancel = (el) => {
  const s = S.subs.find((x) => x.id === el.dataset.id);
  if (!s) return;
  openSheet({
    title: 'إلغاء اشتراك ' + s.name + '؟', text: 'لن يُخصم شيء، ولن يظهر له تذكير. يبقى في قائمة «ملغاة»، وتستطيعين إعادة تفعيله لاحقاً.',
    actions: [{ label: 'نعم، ألغيتُه', kind: 'danger', fn: async () => {
      await saveSubs(S.subs.map((x) => (x.id === s.id ? { ...x, status: 'cancelled', updatedAt: Date.now() } : x)));
      closeSheet(); toast('أُلغي الاشتراك'); render();
    } }],
  });
};
ACT.subMenu = (el) => {
  const s = S.subs.find((x) => x.id === el.dataset.id);
  if (!s) return;
  const edit = { label: 'تعديل', kind: 'secondary', fn: () => {
    ui.formError = '';
    ui.sdraft = { mode: 'edit', id: s.id, name: s.name, amountStr: F.plainNumber(s.amount), currency: s.currency, place: s.place,
      period: s.months === 1 || s.months === 12 ? String(s.months) : 'custom', monthsStr: String(s.months), nextDate: s.nextDate, status: s.status, createdAt: s.createdAt };
    go('subForm');
  } };
  const actions = s.status === 'cancelled'
    ? [{ label: 'إعادة التفعيل', kind: 'primary', fn: async () => { await saveSubs(S.subs.map((x) => (x.id === s.id ? { ...x, status: 'active', updatedAt: Date.now() } : x))); toast('أُعيد تفعيل الاشتراك. راجعي موعد التجديد القادم.'); render(); } }, edit]
    : [{ label: 'دفعتُ الآن', kind: 'primary', fn: () => { closeSheet(); ACT.subPaid({ dataset: { id: s.id } }); } }, edit,
       { label: 'ألغيتُ الاشتراك', kind: 'danger', fn: () => { closeSheet(); ACT.subCancel({ dataset: { id: s.id } }); } }];
  openSheet({
    title: s.name,
    html: `<p class="hint">${esc(periodLabel(s.months))} · ${esc(PLACE_NAME[s.place])}${s.status === 'cancelled' ? ' · ملغى' : ' · التالي ' + esc(F.dateLabel(s.nextDate, true))}</p><p style="font-size:22px;font-weight:600;color:var(--ink)"><span class="num">${money(s.amount, s.currency)}</span></p>`,
    actions,
  });
};

// ---------------------------------------------------------------- أول تشغيل
function startSetup() {
  ui.setup = { step: 'welcome' };
  route = { name: 'setup', params: {} };
  render(true);
}
ACT.setupNext = () => {
  const st = ui.setup;
  st.error = '';
  if (st.step === 'welcome') { st.step = 'pin'; ui.pin = { mode: 'create', value: '', first: '', error: '', context: 'setup' }; }
  else if (st.step === 'faceid') st.step = 'rate';
  else if (st.step === 'rate') {
    const r = F.parseRate(st.rate);
    if (!Number.isFinite(r)) { st.error = 'اكتبي السعر بالأرقام، مثلاً 3.70'; return render(); }
    st.rateNum = r; st.step = 'balances';
  }
  render(true);
};
ACT.setupFace = async () => {
  const st = ui.setup;
  try { st.faceIdCred = await SEC.registerFaceId(); st.step = 'rate'; st.error = ''; }
  catch (e) { st.error = 'لم يتم تفعيل Face ID. يمكنك تفعيله لاحقاً من الإعدادات.'; }
  render(true);
};
ACT.setupFinish = async (el) => {
  const st = ui.setup;
  const txs = [];
  for (const [key, place, cur] of [['bankUSD', 'bank', 'USD'], ['bankILS', 'bank', 'ILS'], ['jawwalILS', 'jawwal', 'ILS']]) {
    const v = (st[key] || '').trim();
    if (!v) continue;
    const amt = F.parseAmount(v);
    if (!Number.isFinite(amt)) { st.error = 'اكتبي المبالغ بالأرقام فقط.'; return render(); }
    if (amt > 0) txs.push({ id: uid('t'), type: 'opening', owner: L.ME, place, currency: cur, amount: amt, date: F.today(), note: '', createdAt: Date.now(), updatedAt: Date.now(), deleted: false });
  }
  el.disabled = true;
  const settings = { rate: st.rateNum, totalCurrency: 'USD', setupDone: true, createdAt: new Date().toISOString(), lastBackupAt: null };
  const security = { ...st.pinRecord, faceIdCred: st.faceIdCred || null, failCount: 0, lockUntil: 0 };
  const categories = L.DEFAULT_CATEGORIES.map((c, i) => ({ ...c, order: i }));
  await DB.commit({ put: { categories, transactions: txs }, meta: { settings, security } });
  await loadState();
  ui.setup = null;
  ui.unlocked = true;
  tab('home');
  openSheet({
    title: 'كل شيء جاهز',
    html: `<div style="display:flex;flex-direction:column;gap:8px;font-size:14px;line-height:1.8;color:var(--muted)">
      <div>1. أضيفي حسابات الآخرين وأرصدتها من تبويب <b>«حسابات الآخرين»</b>.</div>
      <div>2. أضيفي الديون الموجودة من قبل من تبويب <b>«الديون»</b> ثم <b>«دَين قائم»</b>.</div>
      <div>3. سجّلي أي عملية جديدة من زر <b>+</b> في الأسفل.</div></div>`,
    cancelLabel: 'فهمت',
  });
  DB.requestPersistence();
};

// ---------------------------------------------------------------- ربط الأحداث
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  const fn = ACT[el.dataset.act];
  if (fn) { e.preventDefault(); fn(el, e); }
});

document.addEventListener('input', (e) => {
  const el = e.target;
  if (el.dataset.bindSetup && ui.setup) { ui.setup[el.dataset.bindSetup] = el.value; return; }
  if (el.dataset.gbind && ui.gdraft) { ui.gdraft[el.dataset.gbind] = el.value; updateGoldHints(); return; }
  if (el.dataset.sbind && ui.sdraft) { ui.sdraft[el.dataset.sbind] = el.value; return; }
  if (el.dataset.pwcheck) {
    const h = document.getElementById('pw-strength');
    if (h) { const ok = strongPw(el.value); h.textContent = ok ? 'قوية: 10 حروف وأرقام أو أكثر' : '10 حروف وأرقام على الأقل'; h.classList.toggle('ok', ok); }
    return;
  }
  if (!el.dataset.bind || !ui.draft) return;
  ui.draft[el.dataset.bind] = el.value;
  if (el.dataset.bind === 'amountStr' || el.dataset.bind === 'rateStr' || el.dataset.bind === 'amountToStr') {
    const h = document.getElementById('conv-hint');
    if (h) h.textContent = convHint(ui.draft);
  }
  if (el.dataset.bind === 'amountStr' || el.dataset.bind === 'person') {
    const e2 = document.getElementById('effect-text');
    if (e2) e2.textContent = effectLine(ui.draft);
  }
});

document.addEventListener('change', (e) => {
  const el = e.target;
  if (el.id === 'import-file') {
    const f = el.files && el.files[0];
    el.value = '';
    if (f) onImportFile(f);
    return;
  }
  if (el.dataset.sbind && ui.sdraft) { ui.sdraft[el.dataset.sbind] = el.value; return; }
  if (el.dataset.gbind && ui.gdraft) {
    if (el.dataset.gbind === 'placeId' && el.value === '__new') {
      el.value = ui.gdraft.placeId || '';
      return addGoldPlace((p) => { ui.gdraft.placeId = p.id; render(); });
    }
    ui.gdraft[el.dataset.gbind] = el.value;
    if (el.dataset.rerender) render();
    return;
  }
  if (!el.dataset.bind || !ui.draft) return;
  ui.draft[el.dataset.bind] = el.value;
  if (el.dataset.rerender) { normalizeDraft(ui.draft, el.dataset.bind === 'debtId' && ui.draft.mode === 'add'); render(); }
});

document.addEventListener('keydown', (e) => {
  if (!ui.pin || document.getElementById('sheet')) return;
  if (!['lock', 'setup', 'pinChange'].includes(route.name)) return;
  if (/^\d$/.test(e.key)) { e.preventDefault(); pinKey(e.key); }
  else if (e.key === 'Backspace') { e.preventDefault(); pinKey('del'); }
  else if (e.key === 'Enter') { e.preventDefault(); pinKey('ok'); }
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') { ui.hiddenAt = Date.now(); return; }
  if (ui.unlocked) Cloud.syncNow();
  if (S.settings && S.settings.setupDone && ui.unlocked && ui.hiddenAt && Date.now() - ui.hiddenAt > 60000) showLock();
});

// ---------------------------------------------------------------- البدء
async function loadState() {
  const data = await DB.loadAll();
  Object.assign(S, data);
  recompute();
}

const FORM_ROUTES = ['opForm', 'goldForm', 'subForm', 'accountNew', 'accountEdit', 'pinChange', 'syncSignup', 'syncLogin', 'syncPassword', 'setup', 'lock', 'install'];
DB.setAfterCommit(() => Cloud.kick());
Cloud.onStatus(() => {
  if (route.name === 'settings' || route.name === 'sync') {
    if (document.getElementById('sheet')) return;
    const y = window.scrollY; render(); window.scrollTo(0, y);
  }
});
Cloud.setOnRemote(async () => {
  await loadState();
  if (!ui.unlocked || FORM_ROUTES.includes(route.name) || document.getElementById('sheet')) return;
  const y = window.scrollY; render(); window.scrollTo(0, y);
});
window.addEventListener('online', () => { if (ui.unlocked) Cloud.syncNow(); });
setInterval(() => { if (ui.unlocked && document.visibilityState === 'visible') Cloud.syncNow(); }, 120000);

async function boot() {
  render();
  if ('serviceWorker' in navigator) {
    const hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController) return;
      // نسخة جديدة من التطبيق: نطبّقها فوراً إن لم تكوني في منتصف عملية
      if (['boot', 'lock', 'install'].includes(route.name)) location.reload();
      else { ui.updateReady = true; toast('نسخة جديدة من التطبيق جاهزة، وتُطبَّق عند الفتح القادم.'); }
    });
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
  try {
    await loadState();
    await Cloud.init();
  } catch (e) {
    $app.innerHTML = `<main class="lock"><div class="error">تعذّر فتح بيانات التطبيق على هذا الجهاز. إن كنتِ في وضع التصفح الخاص، افتحي التطبيق بشكل عادي.</div></main>`;
    return;
  }
  if (!S.settings || !S.settings.setupDone || !S.security) {
    if (isIOS() && !isStandalone() && !ui.browserOk) { route = { name: 'install', params: {} }; render(); return; }
    return startSetup();
  }
  DB.requestPersistence();
  showLock();
}

boot();
