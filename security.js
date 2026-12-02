// حساباتي — الرمز السري و Face ID وتشفير النسخة الاحتياطية

const enc = new TextEncoder();
const dec = new TextDecoder();
const PIN_ITERATIONS = 150000;
const BACKUP_ITERATIONS = 250000;

export function randomBytes(n) {
  const a = new Uint8Array(n);
  crypto.getRandomValues(a);
  return a;
}

export function b64(bytes) {
  let s = '';
  const u = new Uint8Array(bytes);
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
  return btoa(s);
}

export function unb64(str) {
  const s = atob(str);
  const u = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
  return u;
}

async function pbkdf2Bits(pin, salt, iterations) {
  const key = await crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveBits']);
  return crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256);
}

// ---------- الرمز السري ----------
export async function makePinRecord(pin) {
  const salt = randomBytes(16);
  const hash = await pbkdf2Bits(pin, salt, PIN_ITERATIONS);
  return { pinSalt: b64(salt), pinHash: b64(hash), pinLength: pin.length, pinIterations: PIN_ITERATIONS };
}

export async function verifyPin(pin, sec) {
  if (!sec || !sec.pinHash) return false;
  const hash = await pbkdf2Bits(pin, unb64(sec.pinSalt), sec.pinIterations || PIN_ITERATIONS);
  const a = new Uint8Array(hash), b = unb64(sec.pinHash);
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

// ---------- Face ID (WebAuthn) ----------
export async function faceIdAvailable() {
  try {
    return !!(window.PublicKeyCredential &&
      await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable());
  } catch (e) { return false; }
}

export async function registerFaceId() {
  const cred = await navigator.credentials.create({
    publicKey: {
      challenge: randomBytes(32),
      rp: { name: 'حساباتي' },
      user: { id: randomBytes(16), name: 'hesabati', displayName: 'حساباتي' },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' },
      timeout: 60000,
      attestation: 'none',
    },
  });
  if (!cred) throw new Error('no credential');
  return b64(cred.rawId);
}

export async function checkFaceId(credentialId) {
  const assertion = await navigator.credentials.get({
    publicKey: {
      challenge: randomBytes(32),
      allowCredentials: [{ type: 'public-key', id: unb64(credentialId), transports: ['internal'] }],
      userVerification: 'required',
      timeout: 60000,
    },
  });
  if (!assertion) return false;
  const authData = new Uint8Array(assertion.response.authenticatorData);
  // البت الثالث في بايت الأعلام يعني أن الهوية تحققت (Face ID أو رمز الجهاز)
  return authData.length > 32 && (authData[32] & 0x04) === 0x04;
}

// ---------- النسخة الاحتياطية المشفّرة ----------
async function backupKey(pin, salt, iterations) {
  const bits = await pbkdf2Bits(pin, salt, iterations);
  return crypto.subtle.importKey('raw', bits, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

export async function encryptBackup(data, pin) {
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const key = await backupKey(pin, salt, BACKUP_ITERATIONS);
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(data)));
  return {
    format: 'hesabati-backup',
    version: 1,
    createdAt: new Date().toISOString(),
    kdf: { name: 'PBKDF2', hash: 'SHA-256', iterations: BACKUP_ITERATIONS, salt: b64(salt) },
    cipher: { name: 'AES-GCM', iv: b64(iv) },
    data: b64(cipher),
  };
}

export async function decryptBackup(file, pin) {
  if (!file || file.format !== 'hesabati-backup') throw new Error('format');
  const key = await backupKey(pin, unb64(file.kdf.salt), file.kdf.iterations);
  let plain;
  try {
    plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(file.cipher.iv) }, key, unb64(file.data));
  } catch (e) {
    throw new Error('pin');
  }
  return JSON.parse(dec.decode(plain));
}
