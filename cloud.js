// حساباتي — المزامنة المشفّرة مع Firebase
// كل سجل يُشفَّر على الجهاز (AES-GCM) قبل أن يُرسَل، والمفتاح مقفل بكلمة السر.
// Firebase لا يرى إلا كلاماً غير مفهوم، وقواعد الحماية تمنع أي حساب آخر من الوصول.

import * as DB from './store.js';
import { CLOUD } from './cloud-config.js';
import { b64, unb64, randomBytes } from './security.js';

const enc = new TextEncoder();
const dec = new TextDecoder();
const KEY_ITER = 310000;
const AUTH = CLOUD.authBase || 'https://identitytoolkit.googleapis.com/v1';
const TOKEN = CLOUD.tokenBase || 'https://securetoken.googleapis.com/v1';
const FSB = CLOUD.firestoreBase || 'https://firestore.googleapis.com/v1';
const DBPATH = `projects/${CLOUD.projectId}/databases/(default)/documents`;
const EPOCH = '1970-01-01T00:00:00.000000Z';
const PAGE = 300;
const CHUNK = 400;
const RELOGIN = ['TOKEN_EXPIRED', 'INVALID_REFRESH_TOKEN', 'USER_DISABLED', 'USER_NOT_FOUND', 'INVALID_ID_TOKEN', 'CREDENTIAL_TOO_OLD_LOGIN_AGAIN'];

export class CloudError extends Error {
  constructor(code, status) { super(code); this.code = code; this.status = status; }
}

// ---------------------------------------------------------------- التشفير
async function kekFrom(password, salt, iter) {
  const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
const KEY_AAD = enc.encode('hesabati-key');

export async function wrapKey(raw, password) {
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const kek = await kekFrom(password, salt, KEY_ITER);
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: KEY_AAD }, kek, raw);
  return { salt: b64(salt), iv: b64(iv), wrapped: b64(ct), iter: KEY_ITER, v: 1 };
}

async function unwrapOne(rec, password) {
  const kek = await kekFrom(password, unb64(rec.salt), rec.iter || KEY_ITER);
  return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(rec.iv), additionalData: KEY_AAD }, kek, unb64(rec.wrapped)));
}
// يجرّب كلمة السر الحالية، ثم السابقة (لو انقطع الاتصال في منتصف تغيير كلمة السر)
export async function unwrapKey(rec, password) {
  try { return await unwrapOne(rec, password); } catch (e) { /* نجرّب السابقة */ }
  if (rec.prev) { try { return await unwrapOne(JSON.parse(rec.prev), password); } catch (e) { /* لا شيء */ } }
  throw new CloudError('KEY_MISMATCH');
}

// من السر الواحد نشتق مفتاحين: واحد للتشفير، وواحد لأسماء السجلات (حتى لا يظهر حتى اسم السجل)
async function importDek(raw) {
  const base = await crypto.subtle.importKey('raw', raw, 'HKDF', false, ['deriveKey']);
  const hk = (info, alg, uses) => crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info: enc.encode(info) }, base, alg, false, uses);
  return {
    data: await hk('hesabati-data', { name: 'AES-GCM', length: 256 }, ['encrypt', 'decrypt']),
    ids: await hk('hesabati-ids', { name: 'HMAC', hash: 'SHA-256', length: 256 }, ['sign']),
  };
}
export async function docId(keys, name) {
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', keys.ids, enc.encode(name)));
  return b64(mac.subarray(0, 20)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function seal(keys, name, obj) {
  const iv = randomBytes(12);
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(name) }, keys.data, enc.encode(JSON.stringify(obj)));
  const out = new Uint8Array(12 + ct.byteLength);
  out.set(iv);
  out.set(new Uint8Array(ct), 12);
  return b64(out);
}
export async function unseal(keys, name, str) {
  const all = unb64(str);
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: all.subarray(0, 12), additionalData: enc.encode(name) }, keys.data, all.subarray(12));
  return JSON.parse(dec.decode(pt));
}
export { importDek };

// ---------------------------------------------------------------- الوقت بدقة الميكروثانية
export function micros(ts) {
  const m = /^(.*?)(?:\.(\d+))?Z$/.exec(ts || '');
  if (!m) return 0;
  return Date.parse(m[1] + 'Z') * 1000 + Number(((m[2] || '') + '000000').slice(0, 6));
}
export function isoMicros(u) {
  const secs = Math.floor(u / 1e6);
  const frac = String(u - secs * 1e6).padStart(6, '0');
  return new Date(secs * 1000).toISOString().replace(/\.\d+Z$/, '.' + frac + 'Z');
}

// ---------------------------------------------------------------- الاتصال
async function call(url, { method = 'POST', body, token, form } = {}) {
  const headers = {};
  let payload;
  if (form) { headers['Content-Type'] = 'application/x-www-form-urlencoded'; payload = new URLSearchParams(form).toString(); }
  else if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  if (token) headers.Authorization = 'Bearer ' + token;
  let res;
  try { res = await fetch(url, { method, headers, body: payload, cache: 'no-store' }); }
  catch (e) { throw new CloudError('OFFLINE'); }
  let json = null;
  try { json = await res.json(); } catch (e) { /* بلا محتوى */ }
  const err = (json && json.error) || (Array.isArray(json) && json[0] && json[0].error) || null;
  if (!res.ok || err) {
    const er = err || {};
    const m = typeof er.message === 'string' ? /^([A-Z_]{4,})\b/.exec(er.message) : null;
    throw new CloudError(m ? m[1] : (er.status || 'HTTP_' + res.status), res.status);
  }
  return json;
}

function toFields(o) {
  const f = {};
  for (const [k, v] of Object.entries(o)) {
    if (v === undefined || v === null) continue;
    if (typeof v === 'number') f[k] = { integerValue: String(v) };
    else if (typeof v === 'boolean') f[k] = { booleanValue: v };
    else f[k] = { stringValue: String(v) };
  }
  return f;
}
function fromFields(f = {}) {
  const o = {};
  for (const [k, v] of Object.entries(f)) {
    if ('stringValue' in v) o[k] = v.stringValue;
    else if ('integerValue' in v) o[k] = Number(v.integerValue);
    else if ('booleanValue' in v) o[k] = v.booleanValue;
  }
  return o;
}

const docName = (uid, id) => `${DBPATH}/users/${uid}/items/${id}`;
const keysDoc = (uid) => `${DBPATH}/users/${uid}/keys/main`;
const authUrl = (op) => `${AUTH}/accounts:${op}?key=${encodeURIComponent(CLOUD.apiKey)}`;
const sessionFrom = (r, email) => ({
  uid: r.localId, email: r.email || email, idToken: r.idToken, refreshToken: r.refreshToken,
  exp: Date.now() + Number(r.expiresIn || 3600) * 1000,
});

async function getKeys(s) {
  try {
    const d = await call(`${FSB}/${keysDoc(s.uid)}`, { method: 'GET', token: s.idToken });
    return fromFields(d.fields);
  } catch (e) {
    if (e.status === 404 || e.code === 'NOT_FOUND') return null;
    throw e;
  }
}
async function putKeys(s, rec, create) {
  const w = { update: { name: keysDoc(s.uid), fields: toFields(rec) } };
  if (create) w.currentDocument = { exists: false };
  await call(`${FSB}/${DBPATH}:commit`, { token: s.idToken, body: { writes: [w] } });
}
async function runQuery(s, after, cursor, limit, token) {
  const q = {
    from: [{ collectionId: 'items' }],
    where: { fieldFilter: { field: { fieldPath: 'ts' }, op: 'GREATER_THAN', value: { timestampValue: after } } },
    orderBy: [{ field: { fieldPath: 'ts' }, direction: 'ASCENDING' }, { field: { fieldPath: '__name__' }, direction: 'ASCENDING' }],
    limit,
  };
  if (cursor) q.startAt = { values: [{ timestampValue: cursor.ts }, { referenceValue: cursor.name }], before: false };
  const res = await call(`${FSB}/${DBPATH}/users/${s.uid}:runQuery`, { token: token || s.idToken, body: { structuredQuery: q } });
  return (Array.isArray(res) ? res : [res]).filter((x) => x && x.document).map((x) => x.document);
}

// ---------------------------------------------------------------- الحالة
let ses = null;   // { uid, email, idToken, refreshToken, exp, dek, watermark, lastAt, pinPushed, needLogin }
let dek = null;
let onRemote = null;
let listener = () => {};
export const st = { on: false, state: 'off', lastAt: null, pending: 0, email: '', error: '' };
export function onStatus(fn) { listener = fn; }
export function setOnRemote(fn) { onRemote = fn; }
const emit = () => { try { listener(st); } catch (e) { /* لا شيء */ } };
const saveSes = () => DB.setMeta('sync', ses);
export const isOn = () => st.on;

export async function init() {
  const s = await DB.getMeta('sync');
  if (s && s.dek && s.uid) {
    ses = s;
    dek = await importDek(unb64(s.dek));
    DB.setOutbox(true);
    Object.assign(st, { on: true, email: s.email, lastAt: s.lastAt || null, state: s.needLogin ? 'needLogin' : 'idle', pending: await DB.outboxCount() });
  } else {
    ses = null; dek = null;
    DB.setOutbox(false);
    Object.assign(st, { on: false, state: 'off', email: '', lastAt: null, pending: 0 });
  }
}

async function authed() {
  if (!ses) throw new CloudError('NO_SESSION');
  if (ses.idToken && Date.now() < (ses.exp || 0) - 60000) return ses.idToken;
  try {
    const r = await call(`${TOKEN}/token?key=${encodeURIComponent(CLOUD.apiKey)}`, { form: { grant_type: 'refresh_token', refresh_token: ses.refreshToken } });
    ses.idToken = r.id_token;
    ses.refreshToken = r.refresh_token;
    ses.exp = Date.now() + Number(r.expires_in || 3600) * 1000;
    await saveSes();
    return ses.idToken;
  } catch (e) {
    if (RELOGIN.includes(e.code)) { ses.needLogin = true; await saveSes(); st.state = 'needLogin'; emit(); }
    throw e;
  }
}

// إن رُفض الدخول المؤقت (انتهت صلاحيته مبكراً) نجدّده مرة واحدة ونعيد المحاولة
async function withAuth(fn) {
  try { return await fn(await authed()); }
  catch (e) {
    if (e.status !== 401 || !ses) throw e;
    ses.idToken = null;
    return fn(await authed());
  }
}

async function connect(s, raw) {
  ses = { ...s, dek: b64(raw), watermark: EPOCH, lastAt: null, pinPushed: null, needLogin: false };
  dek = await importDek(raw);
  await saveSes();
  DB.setOutbox(true);
  Object.assign(st, { on: true, email: ses.email, state: 'idle', error: '' });
  emit();
}

// ---------------------------------------------------------------- الحساب
export async function createAccount(email, password, onProgress) {
  const r = await call(authUrl('signUp'), { body: { email, password, returnSecureToken: true } });
  const s = sessionFrom(r, email);
  const raw = randomBytes(32);
  await putKeys(s, await wrapKey(raw, password), true);
  await connect(s, raw);
  await DB.enqueueAll();
  await syncNow({ onProgress });
  return st;
}

// الدخول لحساب موجود: لا يغيّر شيئاً على الجهاز قبل أن تقرري (استرجاع أو رفع)
export async function signIn(email, password) {
  const r = await call(authUrl('signInWithPassword'), { body: { email, password, returnSecureToken: true } });
  const s = sessionFrom(r, email);
  const rec = await getKeys(s);
  let raw;
  if (!rec) { raw = randomBytes(32); await putKeys(s, await wrapKey(raw, password), true); }
  else raw = await unwrapKey(rec, password);
  const empty = (await runQuery(s, EPOCH, null, 1)).length === 0;
  return { s, raw, empty };
}
// يستبدل بيانات هذا الجهاز ببيانات الحساب
export async function restoreFrom(p, onProgress) {
  await DB.wipeData();
  await connect(p.s, p.raw);
  await pull(true, onProgress);
  ses.lastAt = Date.now();
  await saveSes();
  st.lastAt = ses.lastAt;
  emit();
}
// الحساب فارغ: نرفع بيانات هذا الجهاز
export async function uploadFrom(p, onProgress) {
  await connect(p.s, p.raw);
  await DB.enqueueAll();
  await syncNow({ onProgress });
}

// كلمة السر تغيّرت من جهاز آخر: دخول من جديد بنفس الإيميل
export async function relogin(password) {
  const r = await call(authUrl('signInWithPassword'), { body: { email: ses.email, password, returnSecureToken: true } });
  const s = sessionFrom(r, ses.email);
  const rec = await getKeys(s);
  if (rec) {
    const raw = await unwrapKey(rec, password);
    if (b64(raw) !== ses.dek) throw new CloudError('KEY_MISMATCH');
  }
  Object.assign(ses, s, { needLogin: false });
  await saveSes();
  st.state = 'idle';
  emit();
  syncNow();
}

export async function changePassword(current, next) {
  const r = await call(authUrl('signInWithPassword'), { body: { email: ses.email, password: current, returnSecureToken: true } });
  let s = sessionFrom(r, ses.email);
  const old = await getKeys(s);
  const raw = unb64(ses.dek);
  // المفتاح نفسه يُقفل بكلمة السر الجديدة، وتبقى القديمة احتياطاً حتى ينجح التغيير
  const rec = await wrapKey(raw, next);
  if (old) rec.prev = JSON.stringify({ salt: old.salt, iv: old.iv, wrapped: old.wrapped, iter: old.iter });
  await putKeys(s, rec, false);
  const u = await call(authUrl('update'), { body: { idToken: s.idToken, password: next, returnSecureToken: true } });
  s = sessionFrom({ ...u, localId: u.localId || s.uid }, ses.email);
  Object.assign(ses, s, { needLogin: false });
  await saveSes();
  st.state = 'idle';
  emit();
}

export async function logout() {
  clearTimeout(kickTimer);
  ses = null; dek = null;
  DB.setOutbox(false);
  await DB.wipeAll();
  Object.assign(st, { on: false, state: 'off', email: '', lastAt: null, pending: 0, error: '' });
  emit();
}

// ---------------------------------------------------------------- السحب والرفع
const pinOf = (v) => (v && v.pinHash ? { pinSalt: v.pinSalt, pinHash: v.pinHash, pinLength: v.pinLength, pinIterations: v.pinIterations } : undefined);

async function pull(full = false, onProgress) {
  const s = { uid: ses.uid };
  const from = full ? EPOCH : isoMicros(Math.max(0, micros(ses.watermark || EPOCH) - 120e6));
  const pending = new Set((await DB.getOutbox()).map((e) => e.k));
  let cursor = null;
  let maxTs = micros(ses.watermark || EPOCH);
  let changed = 0;
  let bad = 0;
  let seen = 0;
  for (;;) {
    const docs = await withAuth((tok) => runQuery(s, from, cursor, PAGE, tok));
    const incoming = [];
    for (const d of docs) {
      const id = d.name.slice(d.name.lastIndexOf('/') + 1);
      const f = d.fields || {};
      const ts = f.ts && f.ts.timestampValue;
      if (ts) maxTs = Math.max(maxTs, micros(ts));
      if (!f.d || !f.d.stringValue) continue;
      let box;
      try { box = await unseal(dek, id, f.d.stringValue); } catch (e) { bad++; continue; }
      if (!box || typeof box.k !== 'string' || pending.has(box.k)) continue;
      incoming.push({ key: box.k, value: f.del && f.del.booleanValue ? undefined : box.v });
    }
    // لا نكتب إلا ما تغيّر فعلاً
    const local = await DB.readKeys(incoming.map((x) => x.key));
    const ops = incoming.filter((x) => {
      const cur = x.key === 'meta:pin' ? pinOf(local.get(x.key)) : local.get(x.key);
      return JSON.stringify(cur) !== JSON.stringify(x.value);
    });
    if (ops.length) { await DB.applyRemote(ops); changed += ops.length; }
    seen += docs.length;
    if (onProgress) onProgress(seen, 0);
    if (docs.length < PAGE) break;
    const last = docs[docs.length - 1];
    cursor = { ts: last.fields.ts.timestampValue, name: last.name };
  }
  ses.watermark = isoMicros(maxTs);
  await saveSes();
  if (bad && !changed) throw new CloudError('KEY_MISMATCH');
  return changed;
}

async function push(onProgress) {
  let entries = await DB.getOutbox();
  const total = entries.length;
  let done = 0;
  while (entries.length) {
    const chunk = entries.slice(0, CHUNK);
    entries = entries.slice(CHUNK);
    const vals = await DB.readKeys(chunk.map((e) => e.k));
    const writes = [];
    let pinJson = null;
    for (const e of chunk) {
      let v = vals.get(e.k);
      if (e.k === 'meta:pin') {
        v = pinOf(v);
        const j = JSON.stringify(v || null);
        if (j === ses.pinPushed) continue;
        pinJson = j;
      }
      const id = await docId(dek, e.k);
      const box = v === undefined ? { k: e.k } : { k: e.k, v };
      const fields = { d: { stringValue: await seal(dek, id, box) }, del: { booleanValue: v === undefined } };
      writes.push({ update: { name: docName(ses.uid, id), fields }, updateTransforms: [{ fieldPath: 'ts', setToServerValue: 'REQUEST_TIME' }] });
    }
    if (writes.length) await withAuth((tok) => call(`${FSB}/${DBPATH}:commit`, { token: tok, body: { writes } }));
    if (pinJson !== null) { ses.pinPushed = pinJson; await saveSes(); }
    await DB.ackOutbox(chunk);
    done += chunk.length;
    if (onProgress) onProgress(done, total);
  }
}

let running = null;
let again = false;
export function syncNow(opts = {}) {
  if (!st.on) return Promise.resolve();
  if (running) { again = true; return running; }
  running = (async () => {
    try {
      do {
        again = false;
        if (typeof navigator !== 'undefined' && navigator.onLine === false) { st.state = 'offline'; break; }
        if (ses.needLogin) { st.state = 'needLogin'; break; }
        st.state = 'syncing';
        emit();
        const changed = await pull(false);
        await push(opts.onProgress);
        ses.lastAt = Date.now();
        await saveSes();
        st.lastAt = ses.lastAt;
        st.state = 'idle';
        st.error = '';
        if (changed && onRemote) await onRemote();
      } while (again);
    } catch (e) {
      st.error = e.code || String(e);
      st.state = e.code === 'OFFLINE' ? 'offline' : (ses && ses.needLogin ? 'needLogin' : 'error');
    } finally {
      try { st.pending = await DB.outboxCount(); } catch (e) { /* لا شيء */ }
      running = null;
      emit();
    }
  })();
  return running;
}

let kickTimer = null;
export function kick(delay = 1500) {
  if (!st.on) return;
  DB.outboxCount().then((n) => { st.pending = n; emit(); }).catch(() => {});
  clearTimeout(kickTimer);
  kickTimer = setTimeout(() => syncNow(), delay);
}
