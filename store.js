// حساباتي — الحفظ على الهاتف (IndexedDB)
// كل تغيير يُكتب في معاملة واحدة: إما أن يُحفظ كله أو لا يُحفظ شيء منه.

const DB_NAME = 'hesabati';
// الإصدار 2 يضيف مخزن الذهب، والإصدار 3 يضيف «صندوق الإرسال» للمزامنة. لا يُلمس أي شيء موجود.
const DB_VERSION = 3;
const STORES = ['transactions', 'accounts', 'categories', 'meta', 'gold'];
const ALL = [...STORES, 'outbox'];
const KIND = { transactions: 'tx', accounts: 'acc', categories: 'cat', gold: 'gold' };
const STORE_OF = { tx: 'transactions', acc: 'accounts', cat: 'categories', gold: 'gold' };
const SYNCED_META = { settings: 'meta:settings', goldPlaces: 'meta:goldPlaces', subscriptions: 'meta:subscriptions', security: 'meta:pin' };
let db = null;
let outboxOn = false;
let afterCommit = null;
let seq = 0;

// عندما تكون المزامنة مفعّلة: كل تغيير يُسجَّل اسمه في «صندوق الإرسال» داخل نفس المعاملة، فلا يضيع شيء.
export function setOutbox(on) { outboxOn = !!on; }
export function setAfterCommit(fn) { afterCommit = fn; }
const stamp = () => Date.now() * 1000 + (seq++ % 1000);
function enqueue(t, keys, force = false) {
  if (!outboxOn && !force) return;
  const o = t.objectStore('outbox');
  for (const k of keys) o.put({ k, n: stamp() });
}
function keysOfBatch(batch) {
  const keys = [];
  for (const part of [batch.put || {}, batch.del || {}]) {
    for (const name of Object.keys(KIND)) {
      for (const x of part[name] || []) keys.push(KIND[name] + ':' + (typeof x === 'string' ? x : x.id));
    }
  }
  for (const k of Object.keys(batch.meta || {})) if (SYNCED_META[k]) keys.push(SYNCED_META[k]);
  return keys;
}

function req(r) {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

export async function openDB() {
  if (db) return db;
  db = await new Promise((resolve, reject) => {
    const r = indexedDB.open(DB_NAME, DB_VERSION);
    r.onupgradeneeded = () => {
      const d = r.result;
      if (!d.objectStoreNames.contains('transactions')) d.createObjectStore('transactions', { keyPath: 'id' });
      if (!d.objectStoreNames.contains('accounts')) d.createObjectStore('accounts', { keyPath: 'id' });
      if (!d.objectStoreNames.contains('categories')) d.createObjectStore('categories', { keyPath: 'id' });
      if (!d.objectStoreNames.contains('meta')) d.createObjectStore('meta');
      if (!d.objectStoreNames.contains('gold')) d.createObjectStore('gold', { keyPath: 'id' });
      if (!d.objectStoreNames.contains('outbox')) d.createObjectStore('outbox', { keyPath: 'k' });
    };
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    r.onblocked = () => reject(new Error('blocked'));
  });
  return db;
}

export async function loadAll() {
  const d = await openDB();
  const t = d.transaction(STORES, 'readonly');
  const [transactions, accounts, categories, settings, security, gold, goldPlaces, subscriptions] = await Promise.all([
    req(t.objectStore('transactions').getAll()),
    req(t.objectStore('accounts').getAll()),
    req(t.objectStore('categories').getAll()),
    req(t.objectStore('meta').get('settings')),
    req(t.objectStore('meta').get('security')),
    req(t.objectStore('gold').getAll()),
    req(t.objectStore('meta').get('goldPlaces')),
    req(t.objectStore('meta').get('subscriptions')),
  ]);
  categories.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  accounts.sort((a, b) => (a.createdAt ?? 0) - (b.createdAt ?? 0));
  return { transactions, accounts, categories, settings: settings || null, security: security || null, gold, goldPlaces: goldPlaces || [], subs: subscriptions || [] };
}

// batch = { put: {transactions:[], accounts:[], categories:[], gold:[]}, del: {transactions:[], accounts:[], categories:[], gold:[]}, meta: {settings, security, goldPlaces} }
export async function commit(batch) {
  const d = await openDB();
  await new Promise((resolve, reject) => {
    const t = d.transaction(ALL, 'readwrite');
    t.oncomplete = () => resolve();
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error || new Error('aborted'));
    const put = batch.put || {};
    for (const name of ['transactions', 'accounts', 'categories', 'gold']) {
      for (const rec of put[name] || []) t.objectStore(name).put(rec);
    }
    const del = batch.del || {};
    for (const name of ['transactions', 'accounts', 'categories', 'gold']) {
      for (const id of del[name] || []) t.objectStore(name).delete(id);
    }
    const meta = batch.meta || {};
    for (const k of Object.keys(meta)) t.objectStore('meta').put(meta[k], k);
    enqueue(t, keysOfBatch(batch));
  });
  if (afterCommit) afterCommit();
}

// استبدال كل البيانات دفعة واحدة (للاستيراد). إن فشل أي جزء تبقى البيانات القديمة كما هي.
export async function replaceAll(data, security) {
  const d = await openDB();
  await new Promise((resolve, reject) => {
    const t = d.transaction(ALL, 'readwrite');
    t.oncomplete = () => resolve();
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error || new Error('aborted'));
    for (const name of ['transactions', 'accounts', 'categories', 'gold']) {
      const s = t.objectStore(name);
      // الأسماء القديمة تُرسل أيضاً، فما لم يعد موجوداً يُحذف من الأجهزة الأخرى
      s.getAllKeys().onsuccess = (e) => enqueue(t, e.target.result.map((id) => KIND[name] + ':' + id));
      s.clear();
      for (const rec of data[name] || []) s.put(rec);
      enqueue(t, (data[name] || []).map((r) => KIND[name] + ':' + r.id));
    }
    const m = t.objectStore('meta');
    m.put(data.settings, 'settings');
    m.put(data.goldPlaces || [], 'goldPlaces');
    m.put(data.subscriptions || [], 'subscriptions');
    if (security) m.put(security, 'security');
    enqueue(t, ['meta:settings', 'meta:goldPlaces', 'meta:subscriptions', 'meta:pin']);
  });
  if (afterCommit) afterCommit();
}

// ---------- للمزامنة ----------
function tx(stores, mode, body) {
  return openDB().then((d) => new Promise((resolve, reject) => {
    const t = d.transaction(stores, mode);
    let out;
    t.oncomplete = () => resolve(out);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error || new Error('aborted'));
    body(t, (v) => { out = v; });
  }));
}

export async function getMeta(key) {
  return tx(['meta'], 'readonly', (t, set) => { t.objectStore('meta').get(key).onsuccess = (e) => set(e.target.result); });
}
export async function setMeta(key, value) {
  return tx(['meta'], 'readwrite', (t) => { if (value === undefined) t.objectStore('meta').delete(key); else t.objectStore('meta').put(value, key); });
}

// يقرأ القيمة الحالية لاسم من صندوق الإرسال (undefined = محذوف)
export async function readKeys(keys) {
  return tx(STORES, 'readonly', (t, set) => {
    const out = new Map();
    for (const k of keys) {
      const i = k.indexOf(':');
      const kind = k.slice(0, i), id = k.slice(i + 1);
      const r = kind === 'meta'
        ? t.objectStore('meta').get(id === 'pin' ? 'security' : id)
        : t.objectStore(STORE_OF[kind]).get(id);
      r.onsuccess = (e) => out.set(k, e.target.result);
    }
    set(out);
  });
}

export async function getOutbox() {
  return tx(['outbox'], 'readonly', (t, set) => { t.objectStore('outbox').getAll().onsuccess = (e) => set(e.target.result); });
}
export async function outboxCount() {
  return tx(['outbox'], 'readonly', (t, set) => { t.objectStore('outbox').count().onsuccess = (e) => set(e.target.result); });
}
// يحذف من الصندوق ما أُرسل فقط، إلا إذا تغيّر بعد الإرسال
export async function ackOutbox(entries) {
  return tx(['outbox'], 'readwrite', (t) => {
    const o = t.objectStore('outbox');
    for (const en of entries) o.get(en.k).onsuccess = (e) => { const cur = e.target.result; if (cur && cur.n === en.n) o.delete(en.k); };
  });
}
// يضع كل البيانات الحالية في صندوق الإرسال (عند إنشاء الحساب)
export async function enqueueAll() {
  return tx(ALL, 'readwrite', (t) => {
    for (const name of Object.keys(KIND)) t.objectStore(name).getAllKeys().onsuccess = (e) => enqueue(t, e.target.result.map((id) => KIND[name] + ':' + id), true);
    enqueue(t, ['meta:settings', 'meta:goldPlaces', 'meta:subscriptions', 'meta:pin'], true);
  });
}

// يكتب ما وصل من الأجهزة الأخرى، دون أن يعيد إرساله
// ops: [{ key, value }] و value = undefined يعني حذف
export async function applyRemote(ops) {
  return tx(STORES, 'readwrite', (t) => {
    const m = t.objectStore('meta');
    for (const { key, value } of ops) {
      const i = key.indexOf(':');
      const kind = key.slice(0, i), id = key.slice(i + 1);
      if (kind === 'meta') {
        if (id === 'pin') {
          if (!value) continue;
          m.get('security').onsuccess = (e) => {
            const cur = e.target.result || { faceIdCred: null, failCount: 0, lockUntil: 0 };
            m.put({ ...cur, pinSalt: value.pinSalt, pinHash: value.pinHash, pinLength: value.pinLength, pinIterations: value.pinIterations }, 'security');
          };
        } else if (value === undefined) m.delete(id);
        else m.put(value, id);
      } else if (STORE_OF[kind]) {
        if (value === undefined) t.objectStore(STORE_OF[kind]).delete(id);
        else t.objectStore(STORE_OF[kind]).put(value);
      }
    }
  });
}

// تسجيل الخروج: مسح كل شيء من هذا الجهاز فقط
export async function wipeAll() {
  return tx(ALL, 'readwrite', (t) => { for (const n of ALL) t.objectStore(n).clear(); });
}
// قبل استرجاع بيانات الحساب: مسح البيانات دون الرمز السري و Face ID
export async function wipeData() {
  return tx(ALL, 'readwrite', (t) => {
    for (const n of ['transactions', 'accounts', 'categories', 'gold', 'outbox']) t.objectStore(n).clear();
    const m = t.objectStore('meta');
    for (const k of ['settings', 'goldPlaces', 'subscriptions']) m.delete(k);
  });
}

export async function requestPersistence() {
  try {
    if (navigator.storage && navigator.storage.persist) {
      if (await navigator.storage.persisted()) return true;
      return await navigator.storage.persist();
    }
  } catch (e) { /* غير مدعوم */ }
  return false;
}
