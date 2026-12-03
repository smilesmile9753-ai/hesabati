// حساباتي — منطق الحسابات
// كل الأرصدة تُحسب من قائمة العمليات في كل مرة، ولا تُخزَّن أبداً كأرقام ثابتة.
// المبالغ أعداد صحيحة بالوحدة الصغرى (سنت / أغورة) لتجنّب أخطاء الكسور.

export const CURRENCIES = ['USD', 'ILS'];
export const PLACES = ['bank', 'jawwal'];
export const PLACE_CURRENCIES = { bank: ['USD', 'ILS'], jawwal: ['ILS'] };
export const ME = 'me';

export const TYPE_LABELS = {
  expense: 'مصروف',
  income: 'دخل',
  transfer: 'نقل',
  exchange: 'صرف عملة',
  deposit: 'إيداع في حساب',
  withdraw: 'سحب من حساب',
  borrow: 'استلاف من حساب',
  repay: 'إعادة إلى حساب',
  lend: 'إقراض',
  collect: 'دفعة من مدين',
  opening: 'رصيد افتتاحي',
  debt_open: 'دَين قائم',
};

// الأنواع التي تظهر في زر + (الرصيد الافتتاحي والدَّين القائم لهما مداخل خاصة)
export const MAIN_TYPES = ['expense', 'income', 'transfer', 'exchange', 'deposit', 'withdraw', 'borrow', 'repay', 'lend', 'collect'];
export const DEBT_CREATING = ['borrow', 'lend', 'debt_open'];
export const DEBT_PAYING = ['repay', 'collect'];

const zero = () => ({ USD: 0, ILS: 0 });

export function convert(amount, from, to, rate) {
  if (from === to) return amount;
  if (!(rate > 0)) return NaN;
  if (from === 'USD' && to === 'ILS') return Math.round(amount * rate);
  if (from === 'ILS' && to === 'USD') return Math.round(amount / rate);
  return NaN;
}

export function activeTx(state) {
  return state.transactions.filter((t) => !t.deleted);
}

// نوع الدَّين الذي تُنشئه العملية: لي (receivable) أو عليّ (payable)
export function debtKindOf(tx) {
  if (tx.type === 'borrow') return 'payable';
  if (tx.type === 'lend') return 'receivable';
  if (tx.type === 'debt_open') return tx.debtKind;
  return null;
}

export function compute(state) {
  const txs = activeTx(state);
  const holdings = new Map();
  const add = (owner, place, cur, v) => {
    const k = owner + '|' + place + '|' + cur;
    holdings.set(k, (holdings.get(k) || 0) + v);
  };

  // 1) الديون
  const debts = new Map();
  for (const t of txs) {
    if (!DEBT_CREATING.includes(t.type)) continue;
    const kind = debtKindOf(t);
    debts.set(t.id, {
      id: t.id,
      kind,
      currency: t.currency,
      principal: t.amount,
      paid: 0,
      remaining: t.amount,
      person: kind === 'receivable' ? t.person : null,
      owner: kind === 'receivable' ? (t.owner || ME) : ME,
      accountId: kind === 'payable' ? t.accountId : null,
      date: t.date,
      createdAt: t.createdAt,
      note: t.note || '',
      payments: [],
      source: t,
    });
  }

  // 2) الأرصدة والدفعات
  for (const t of txs) {
    const a = t.amount;
    switch (t.type) {
      case 'expense': add(ME, t.place, t.currency, -a); break;
      case 'income': add(ME, t.place, t.currency, a); break;
      case 'transfer':
        add(t.owner || ME, t.place, t.currency, -a);
        add(t.owner || ME, t.placeTo, t.currency, a);
        break;
      case 'exchange':
        // صرف: ينقص من عملة ويُضاف إلى الأخرى عند صاحب المال نفسه
        add(t.owner || ME, t.place, t.currency, -a);
        add(t.owner || ME, t.placeTo, t.currencyTo, t.amountTo);
        break;
      case 'deposit': add(t.accountId, t.place, t.currency, a); break;
      case 'withdraw': add(t.accountId, t.place, t.currency, -a); break;
      case 'borrow':
        add(t.accountId, t.place, t.currency, -a);
        add(ME, t.place, t.currency, a);
        break;
      case 'repay':
        add(ME, t.place, t.currency, -a);
        add(t.accountId, t.place, t.currency, a);
        break;
      case 'lend': add(t.owner || ME, t.place, t.currency, -a); break;
      case 'collect': add(t.owner || ME, t.place, t.currency, a); break;
      case 'opening': add(t.owner || ME, t.place, t.currency, a); break;
      case 'debt_open': break;
    }
    if (DEBT_PAYING.includes(t.type)) {
      const d = debts.get(t.debtId);
      if (d) {
        const reduce = convert(a, t.currency, d.currency, t.rate);
        d.paid += reduce;
        d.remaining -= reduce;
        d.payments.push({ tx: t, reduce });
      }
    }
  }

  for (const d of debts.values()) {
    d.closed = d.remaining <= 0;
    d.payments.sort(byDateDesc((p) => p.tx));
  }

  // 3) الملخصات
  const personal = zero();
  const heldForOthers = zero();
  const places = { bank: zero(), jawwal: zero() };
  const accounts = {};
  for (const acc of state.accounts) {
    accounts[acc.id] = { held: zero(), owedByMe: zero(), lentFromHer: zero(), fullRight: zero() };
  }
  for (const [k, v] of holdings) {
    const [owner, place, cur] = k.split('|');
    if (places[place]) places[place][cur] += v;
    if (owner === ME) personal[cur] += v;
    else {
      heldForOthers[cur] += v;
      if (accounts[owner]) accounts[owner].held[cur] += v;
    }
  }

  const receivableMine = zero();
  const payable = zero();
  for (const d of debts.values()) {
    if (d.closed) continue;
    if (d.kind === 'payable') {
      payable[d.currency] += d.remaining;
      if (accounts[d.accountId]) accounts[d.accountId].owedByMe[d.currency] += d.remaining;
    } else if (d.owner === ME) {
      receivableMine[d.currency] += d.remaining;
    } else if (accounts[d.owner]) {
      accounts[d.owner].lentFromHer[d.currency] += d.remaining;
    }
  }

  const fullRightTotal = zero();
  for (const id of Object.keys(accounts)) {
    const x = accounts[id];
    for (const c of CURRENCIES) {
      x.fullRight[c] = x.held[c] + x.owedByMe[c] + x.lentFromHer[c];
      fullRightTotal[c] += x.fullRight[c];
    }
  }

  const net = zero();
  for (const c of CURRENCIES) net[c] = personal[c] + receivableMine[c] - payable[c];

  return {
    holdings, personal, heldForOthers, places, accounts, fullRightTotal,
    debts: [...debts.values()], debtMap: debts, receivableMine, payable, net,
  };
}

// المجموع التقريبي للعرض فقط
export function approxTotal(net, rate, cur) {
  if (!(rate > 0)) return NaN;
  return cur === 'USD'
    ? net.USD + Math.round(net.ILS / rate)
    : net.ILS + Math.round(net.USD * rate);
}

export function byDateDesc(get = (x) => x) {
  return (a, b) => {
    const A = get(a), B = get(b);
    if (A.date !== B.date) return A.date < B.date ? 1 : -1;
    return (B.createdAt || 0) - (A.createdAt || 0);
  };
}

function isValidDate(s) {
  return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s + 'T00:00:00Z'));
}

// التحقق من عملية قبل حفظها. يعيد رسالة خطأ بالعربية أو null
export function validateTx(tx, state) {
  const others = { ...state, transactions: state.transactions.filter((t) => t.id !== tx.id) };
  const accIds = new Set(state.accounts.map((a) => a.id));
  const validOwner = (o) => o === ME || accIds.has(o);

  if (!TYPE_LABELS[tx.type]) return 'نوع العملية غير معروف.';
  if (!Number.isInteger(tx.amount) || tx.amount <= 0) return 'اكتبي مبلغاً أكبر من صفر.';
  if (!CURRENCIES.includes(tx.currency)) return 'اختاري العملة.';
  if (!isValidDate(tx.date)) return 'التاريخ غير صحيح.';

  const needsPlace = tx.type !== 'debt_open';
  if (needsPlace) {
    if (!PLACES.includes(tx.place)) return 'اختاري المكان.';
    if (!PLACE_CURRENCIES[tx.place].includes(tx.currency)) return 'جوال باي بالشيكل فقط.';
  }

  switch (tx.type) {
    case 'expense':
    case 'income': {
      const kind = tx.type;
      const cat = state.categories.find((c) => c.id === tx.categoryId);
      if (!cat || cat.kind !== kind) return 'اختاري التصنيف.';
      break;
    }
    case 'transfer':
      if (!PLACES.includes(tx.placeTo) || tx.placeTo === tx.place) return 'اختاري مكانين مختلفين للنقل.';
      if (!PLACE_CURRENCIES[tx.placeTo].includes(tx.currency)) return 'النقل إلى جوال باي أو منه بالشيكل فقط.';
      if (!validOwner(tx.owner || ME)) return 'صاحب المال غير معروف.';
      break;
    case 'exchange':
      if (!CURRENCIES.includes(tx.currencyTo) || tx.currencyTo === tx.currency) return 'اختاري اتجاه الصرف.';
      if (!Number.isInteger(tx.amountTo) || tx.amountTo <= 0) return 'اكتبي المبلغ الذي أخذتِه، أكبر من صفر.';
      if (!PLACES.includes(tx.placeTo) || !PLACE_CURRENCIES[tx.placeTo].includes(tx.currencyTo)) return 'الدولار يكون في البنك فقط.';
      if (!validOwner(tx.owner || ME)) return 'صاحب المال غير معروف.';
      break;
    case 'deposit':
    case 'withdraw':
    case 'borrow':
      if (!accIds.has(tx.accountId)) return 'اختاري الحساب.';
      break;
    case 'opening':
      if (!validOwner(tx.owner || ME)) return 'صاحب المال غير معروف.';
      break;
    case 'lend':
      if (!tx.person || !String(tx.person).trim()) return 'اكتبي اسم الشخص.';
      if (!validOwner(tx.owner || ME)) return 'اختاري صاحب المال.';
      break;
    case 'debt_open':
      if (tx.debtKind === 'receivable') {
        if (!tx.person || !String(tx.person).trim()) return 'اكتبي اسم الشخص.';
        if (!validOwner(tx.owner || ME)) return 'اختاري صاحب المال.';
      } else if (tx.debtKind === 'payable') {
        if (!accIds.has(tx.accountId)) return 'اختاري الحساب.';
      } else return 'اختاري نوع الدَّين.';
      break;
    case 'repay':
    case 'collect': {
      const c = compute(others);
      const d = c.debtMap.get(tx.debtId);
      if (!d) return 'اختاري الدَّين.';
      if (tx.type === 'repay' && d.kind !== 'payable') return 'اختاري دَيناً عليكِ.';
      if (tx.type === 'collect' && d.kind !== 'receivable') return 'اختاري دَيناً لكِ أو لأحد الحسابات.';
      if (tx.currency !== d.currency && !(tx.rate > 0)) return 'اكتبي سعر الصرف لهذه الدفعة.';
      const reduce = convert(tx.amount, tx.currency, d.currency, tx.rate);
      if (!(reduce > 0)) return 'المبلغ بعد التحويل صغير جداً.';
      if (reduce > d.remaining + 1) return 'الدفعة أكبر من المتبقي من الدَّين.';
      if (tx.type === 'repay' && tx.accountId !== d.accountId) return 'الحساب لا يطابق الدَّين.';
      if (tx.type === 'collect' && (tx.owner || ME) !== d.owner) return 'صاحب المال لا يطابق الدَّين.';
      break;
    }
  }

  // تعديل عملية أنشأت دَيناً عليه دفعات
  if (DEBT_CREATING.includes(tx.type)) {
    const old = state.transactions.find((t) => t.id === tx.id);
    if (old && !old.deleted) {
      const d = compute(state).debtMap.get(tx.id);
      if (d && d.payments.length) {
        if (tx.currency !== old.currency) return 'لا يمكن تغيير عملة دَين عليه دفعات.';
        if (tx.amount < d.paid) return 'المبلغ أقل مما سُدِّد من هذا الدَّين.';
        if (debtKindOf(tx) !== debtKindOf(old)) return 'لا يمكن تغيير نوع دَين عليه دفعات.';
        if (debtKindOf(tx) === 'payable' && tx.accountId !== old.accountId) return 'لا يمكن تغيير حساب دَين عليه دفعات.';
        if (debtKindOf(tx) === 'receivable' && (tx.owner || ME) !== (old.owner || ME)) return 'لا يمكن تغيير صاحب مال دَين عليه دفعات.';
      }
    }
  }
  return null;
}

// هل يمكن نقل العملية إلى المحذوفات؟
export function canDelete(txId, state) {
  const tx = state.transactions.find((t) => t.id === txId);
  if (!tx || tx.deleted) return 'العملية غير موجودة.';
  if (DEBT_CREATING.includes(tx.type)) {
    const has = state.transactions.some((t) => !t.deleted && t.debtId === txId);
    if (has) return 'على هذا الدَّين دفعات. احذفي الدفعات أولاً، ثم احذفي الدَّين.';
  }
  return null;
}

// هل يمكن استرجاع العملية من المحذوفات؟
export function canRestore(txId, state) {
  const tx = state.transactions.find((t) => t.id === txId);
  if (!tx || !tx.deleted) return 'العملية غير موجودة في المحذوفات.';
  if (DEBT_PAYING.includes(tx.type)) {
    const debt = state.transactions.find((t) => t.id === tx.debtId);
    if (!debt || debt.deleted) return 'هذه دفعة لدَين محذوف. استرجعي الدَّين أولاً.';
  }
  const restored = { ...tx, deleted: false };
  const err = validateTx(restored, state);
  if (err) return 'لا يمكن الاسترجاع: ' + err;
  return null;
}

// الحذف النهائي من المحذوفات: يُرجع كل العمليات التي ستُحذف.
// حذف دَين نهائياً يحذف معه دفعاته المحذوفة أيضاً، حتى لا تبقى دفعات بلا دَين.
export function purgeSet(ids, state) {
  const out = new Set();
  for (const id of ids) {
    const tx = state.transactions.find((t) => t.id === id);
    if (!tx || !tx.deleted) continue;
    out.add(id);
    if (DEBT_CREATING.includes(tx.type)) {
      for (const p of state.transactions) if (p.deleted && p.debtId === id) out.add(p.id);
    }
  }
  return [...out];
}

// هل يمكن حذف الحساب؟ فقط إن لم تكن له أي عملية (حتى في المحذوفات)
export function canDeleteAccount(accountId, state) {
  const used = state.transactions.some((t) => t.accountId === accountId || t.owner === accountId);
  if (used) return 'لهذا الحساب عمليات مسجّلة، لذلك لا يمكن حذفه. يمكنك تعديل اسمه.';
  return null;
}

// تقرير شهري لعملة واحدة. month = 'YYYY-MM'
export function monthReport(state, month, cur) {
  let income = 0, expense = 0;
  const byCat = new Map();
  for (const t of activeTx(state)) {
    if (t.currency !== cur || !t.date.startsWith(month)) continue;
    if (t.type === 'income') income += t.amount;
    if (t.type === 'expense') {
      expense += t.amount;
      byCat.set(t.categoryId, (byCat.get(t.categoryId) || 0) + t.amount);
    }
  }
  const catName = (id) => (state.categories.find((c) => c.id === id) || {}).name || 'أخرى';
  const byCategory = [...byCat.entries()]
    .map(([categoryId, amount]) => ({ categoryId, name: catName(categoryId), amount }))
    .sort((a, b) => b.amount - a.amount);
  return { income, expense, diff: income - expense, byCategory, exchanges: monthExchanges(state, month) };
}

// عمليات صرف مالي الشخصي في الشهر، حسب الاتجاه
export function monthExchanges(state, month) {
  const out = { USD: { given: 0, received: 0, count: 0 }, ILS: { given: 0, received: 0, count: 0 } };
  for (const t of activeTx(state)) {
    if (t.type !== 'exchange' || (t.owner || ME) !== ME || !t.date.startsWith(month)) continue;
    const x = out[t.currency];
    x.given += t.amount; x.received += t.amountTo; x.count += 1;
  }
  return out;
}

// سعر الصرف من عملية صرف: كم شيكلاً للدولار الواحد
export function exchangeRate(t) {
  if (!t.amount || !t.amountTo) return NaN;
  return t.currency === 'USD' ? t.amountTo / t.amount : t.amount / t.amountTo;
}

export const DEFAULT_CATEGORIES = [
  { id: 'c_food', name: 'طعام وبقالة', kind: 'expense' },
  { id: 'c_transport', name: 'مواصلات', kind: 'expense' },
  { id: 'c_bills', name: 'فواتير', kind: 'expense' },
  { id: 'c_home', name: 'بيت', kind: 'expense' },
  { id: 'c_health', name: 'صحة', kind: 'expense' },
  { id: 'c_clothes', name: 'ملابس', kind: 'expense' },
  { id: 'c_subs', name: 'اشتراكات وبرامج عمل', kind: 'expense' },
  { id: 'c_gifts', name: 'هدايا ومناسبات', kind: 'expense' },
  { id: 'c_other_exp', name: 'أخرى', kind: 'expense', fixed: true },
  { id: 'c_design', name: 'عمل التصميم (عملاء)', kind: 'income' },
  { id: 'c_gift_in', name: 'هدية', kind: 'income' },
  { id: 'c_other_inc', name: 'أخرى', kind: 'income', fixed: true },
];

export const OTHER_CATEGORY = { expense: 'c_other_exp', income: 'c_other_inc' };

// حذف تصنيف: تنتقل عملياته (حتى المحذوفة) إلى «أخرى» من النوع نفسه
export function deleteCategory(state, categoryId) {
  const cat = state.categories.find((c) => c.id === categoryId);
  if (!cat) return { error: 'التصنيف غير موجود.' };
  if (cat.fixed) return { error: 'لا يمكن حذف «أخرى».' };
  const target = OTHER_CATEGORY[cat.kind];
  const moved = [];
  const transactions = state.transactions.map((t) => {
    if (t.categoryId !== categoryId) return t;
    const nt = { ...t, categoryId: target };
    moved.push(nt);
    return nt;
  });
  return { categories: state.categories.filter((c) => c.id !== categoryId), transactions, moved };
}

// ---------------------------------------------------------------- الديون حسب الشخص
export const normName = (s) => String(s || '').trim().replace(/\s+/g, ' ');

// يجمع الديون المفتوحة من نوع واحد حسب الشخص (لي) أو الحساب (عليّ)
// ترتيب أجزاء كل شخص: أمانات الآخرين أولاً، ثم الأقدم فالأحدث
export function groupDebts(debts, kind) {
  const groups = new Map();
  for (const d of debts) {
    if (d.closed || d.kind !== kind) continue;
    const key = kind === 'receivable' ? 'p:' + normName(d.person) : 'a:' + d.accountId;
    if (!groups.has(key)) {
      groups.set(key, {
        key, kind, person: kind === 'receivable' ? normName(d.person) : null,
        accountId: kind === 'payable' ? d.accountId : null,
        debts: [], total: { USD: 0, ILS: 0 }, byOwner: new Map(), lastDate: d.date,
      });
    }
    const g = groups.get(key);
    g.debts.push(d);
    g.total[d.currency] += d.remaining;
    if (d.date > g.lastDate) g.lastDate = d.date;
    const owner = kind === 'receivable' ? d.owner : ME;
    if (!g.byOwner.has(owner)) g.byOwner.set(owner, { USD: 0, ILS: 0 });
    g.byOwner.get(owner)[d.currency] += d.remaining;
  }
  for (const g of groups.values()) {
    g.debts.sort((a, b) => {
      const ao = a.owner !== ME ? 0 : 1, bo = b.owner !== ME ? 0 : 1;
      if (ao !== bo) return ao - bo;
      if (a.date !== b.date) return a.date < b.date ? -1 : 1;
      return (a.createdAt || 0) - (b.createdAt || 0);
    });
    // أمانات الآخرين تظهر أولاً في التفصيل أيضاً
    g.owners = [...g.byOwner.entries()].sort((a, b) => (a[0] === ME ? 1 : 0) - (b[0] === ME ? 1 : 0));
  }
  return [...groups.values()].sort((a, b) => (a.lastDate < b.lastDate ? 1 : a.lastDate > b.lastDate ? -1 : 0));
}

// ---------------------------------------------------------------- الذهب
// الوزن عدد صحيح بالمليغرام. الذهب منفصل تماماً عن المال ولا يدخل في أي مجموع.
export const KARATS = [18, 21, 22, 24];

export function goldCompute(gold) {
  const byKarat = {};
  const byPlace = {};
  for (const g of gold) {
    if (g.deleted) continue;
    const v = g.kind === 'in' ? g.mg : -g.mg;
    byKarat[g.karat] = (byKarat[g.karat] || 0) + v;
    if (!byPlace[g.placeId]) byPlace[g.placeId] = {};
    byPlace[g.placeId][g.karat] = (byPlace[g.placeId][g.karat] || 0) + v;
  }
  return { byKarat, byPlace };
}

function goldNegative(gold) {
  const { byPlace } = goldCompute(gold);
  for (const p of Object.keys(byPlace)) {
    for (const k of Object.keys(byPlace[p])) if (byPlace[p][k] < 0) return { placeId: p, karat: Number(k) };
  }
  return null;
}

export function validateGold(entry, gold, places) {
  if (entry.kind !== 'in' && entry.kind !== 'out') return 'نوع الحركة غير معروف.';
  if (!Number.isInteger(entry.mg) || entry.mg <= 0) return 'اكتبي الوزن بالغرام، أكبر من صفر.';
  if (!KARATS.includes(entry.karat)) return 'اختاري العيار.';
  if (!places.some((p) => p.id === entry.placeId)) return 'اختاري مكان الذهب.';
  if (!isValidDate(entry.date)) return 'التاريخ غير صحيح.';
  for (const k of ['costUSD', 'costAED']) {
    if (entry[k] != null && !(Number.isInteger(entry[k]) && entry[k] > 0)) return 'مبلغ التكلفة غير صحيح.';
  }
  const next = gold.filter((g) => g.id !== entry.id);
  if (!entry.deleted) next.push(entry);
  if (goldNegative(next)) return 'الذهب الخارج أكثر من الموجود في هذا المكان بهذا العيار.';
  return null;
}

export function canDeleteGold(id, gold) {
  const e = gold.find((g) => g.id === id);
  if (!e || e.deleted) return 'الحركة غير موجودة.';
  const next = gold.map((g) => (g.id === id ? { ...g, deleted: true } : g));
  if (goldNegative(next)) return 'لا يمكن حذف هذه الإضافة، لأن ذهباً منها أُخرج بعد ذلك. احذفي حركة الإخراج أولاً.';
  return null;
}

export function canRestoreGold(id, gold) {
  const e = gold.find((g) => g.id === id);
  if (!e || !e.deleted) return 'الحركة غير موجودة في المحذوفات.';
  const next = gold.map((g) => (g.id === id ? { ...g, deleted: false } : g));
  if (goldNegative(next)) return 'لا يمكن الاسترجاع: الذهب الخارج سيصبح أكثر من الموجود.';
  return null;
}

// سعر التحويل وسعر الغرام من تكلفة الشراء (للعرض فقط)
export function goldCostInfo(e) {
  const out = {};
  if (e.costUSD && e.costAED) out.rate = e.costAED / e.costUSD;
  if (e.costAED) out.aedPerGram = (e.costAED / 100) / (e.mg / 1000);
  if (e.costUSD) out.usdPerGram = (e.costUSD / 100) / (e.mg / 1000);
  return out;
}

// ---------------------------------------------------------------- الاشتراكات
// الاشتراك لا يغيّر أي رصيد بنفسه. عند «دفعتُ» يُسجَّل مصروف عادي مربوط به.
export const SUB_CATEGORY = 'c_subs';

export function addMonths(iso, n) {
  const [y, m, d] = iso.split('-').map(Number);
  const total = (y * 12 + (m - 1)) + n;
  const ny = Math.floor(total / 12), nm = total % 12 + 1;
  const last = new Date(Date.UTC(ny, nm, 0)).getUTCDate();
  return ny + '-' + String(nm).padStart(2, '0') + '-' + String(Math.min(d, last)).padStart(2, '0');
}

export function daysBetween(fromIso, toIso) {
  return Math.round((Date.parse(toIso + 'T00:00:00Z') - Date.parse(fromIso + 'T00:00:00Z')) / 86400000);
}

// الاشتراكات التي اقترب موعدها (خلال 3 أيام) أو فات، الأقرب أولاً
export function dueSubs(subs, today, days = 3) {
  return (subs || [])
    .filter((s) => s.status !== 'cancelled' && daysBetween(today, s.nextDate) <= days)
    .sort((a, b) => (a.nextDate < b.nextDate ? -1 : a.nextDate > b.nextDate ? 1 : 0));
}

// التكلفة الشهرية التقريبية لكل عملة
export function subsMonthly(subs) {
  const out = { USD: 0, ILS: 0 };
  for (const s of subs || []) if (s.status !== 'cancelled') out[s.currency] += Math.round(s.amount / s.months);
  return out;
}

export function validateSub(s) {
  if (!s.name || !String(s.name).trim()) return 'اكتبي اسم الاشتراك.';
  if (!Number.isInteger(s.amount) || s.amount <= 0) return 'اكتبي مبلغ الاشتراك، أكبر من صفر.';
  if (!CURRENCIES.includes(s.currency)) return 'اختاري العملة.';
  if (!PLACES.includes(s.place)) return 'اختاري المكان.';
  if (!PLACE_CURRENCIES[s.place].includes(s.currency)) return 'جوال باي بالشيكل فقط.';
  if (!Number.isInteger(s.months) || s.months < 1 || s.months > 60) return 'اكتبي كل كم شهراً يتجدد (من 1 إلى 60).';
  if (!isValidDate(s.nextDate)) return 'اختاري موعد التجديد القادم.';
  return null;
}

// مدفوعات الاشتراكات في شهر (كل العملات)
export function monthSubscriptions(state, month) {
  const rows = new Map();
  const total = { USD: 0, ILS: 0 };
  for (const t of activeTx(state)) {
    if (t.type !== 'expense' || !t.subscriptionId || !t.date.startsWith(month)) continue;
    const key = t.subscriptionId + '|' + t.currency;
    if (!rows.has(key)) rows.set(key, { subscriptionId: t.subscriptionId, name: t.subName || 'اشتراك', currency: t.currency, amount: 0, count: 0 });
    const r = rows.get(key);
    r.amount += t.amount; r.count += 1;
    total[t.currency] += t.amount;
  }
  return { rows: [...rows.values()].sort((a, b) => b.amount - a.amount), total };
}
