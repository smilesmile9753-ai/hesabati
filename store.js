// حساباتي — الحفظ على الهاتف (IndexedDB)
// كل تغيير يُكتب في معاملة واحدة: إما أن يُحفظ كله أو لا يُحفظ شيء منه.

const DB_NAME = 'hesabati';
// الإصدار 2 يضيف مخزن الذهب فقط، ولا يلمس البيانات الموجودة
const DB_VERSION = 2;
const STORES = ['transactions', 'accounts', 'categories', 'meta', 'gold'];
let db = null;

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
  return new Promise((resolve, reject) => {
    const t = d.transaction(STORES, 'readwrite');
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
  });
}

// استبدال كل البيانات دفعة واحدة (للاستيراد). إن فشل أي جزء تبقى البيانات القديمة كما هي.
export async function replaceAll(data, security) {
  const d = await openDB();
  return new Promise((resolve, reject) => {
    const t = d.transaction(STORES, 'readwrite');
    t.oncomplete = () => resolve();
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error || new Error('aborted'));
    for (const name of ['transactions', 'accounts', 'categories', 'gold']) {
      const s = t.objectStore(name);
      s.clear();
      for (const rec of data[name] || []) s.put(rec);
    }
    const m = t.objectStore('meta');
    m.put(data.settings, 'settings');
    m.put(data.goldPlaces || [], 'goldPlaces');
    m.put(data.subscriptions || [], 'subscriptions');
    if (security) m.put(security, 'security');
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
