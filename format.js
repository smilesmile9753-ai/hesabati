// تنسيق الأرقام والتواريخ — أرقام لاتينية دائماً
export const SYMBOL = { USD: '$', ILS: '₪' };
export const CUR_NAME = { USD: 'دولار', ILS: 'شيكل' };
export const PLACE_NAME = { bank: 'البنك', jawwal: 'جوال باي' };
const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

const nf2 = new Intl.NumberFormat('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 });

// minor → "1,250.5 $"  (sign: 'auto' | 'always' | 'never')
export function money(minor, cur, sign = 'auto') {
  if (!Number.isFinite(minor)) return '—';
  const abs = Math.abs(minor) / 100;
  let s = nf2.format(abs) + ' ' + SYMBOL[cur];
  if (minor < 0 && sign !== 'never') s = '−' + s;
  else if (minor > 0 && sign === 'always') s = '+' + s;
  return s;
}

export function plainNumber(minor) {
  return nf2.format(minor / 100).replace(/,/g, '');
}

// "١٬٢٥٠٫٥" أو "1,250.5" → 125050 ؛ غير صالح → NaN
export function parseAmount(input) {
  if (input == null) return NaN;
  let s = String(input).trim()
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06F0))
    .replace(/[٬،,\s]/g, '')
    .replace(/٫/g, '.');
  if (!/^\d+(\.\d{0,2})?$/.test(s) && !/^\.\d{1,2}$/.test(s)) return NaN;
  const [i, f = ''] = s.split('.');
  return Number(i || '0') * 100 + Number((f + '00').slice(0, 2));
}

export function parseRate(input) {
  if (input == null) return NaN;
  const s = String(input).trim()
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/٫/g, '.').replace(/,/g, '.');
  if (!/^\d+(\.\d{1,4})?$/.test(s)) return NaN;
  const r = Number(s);
  return r > 0 ? r : NaN;
}

export function dateKey(d) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

export function today() {
  return dateKey(new Date());
}

export function addDays(iso, n) {
  const d = new Date(iso + 'T12:00:00');
  d.setDate(d.getDate() + n);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

export function dateLabel(iso, withYear = false) {
  const [y, m, d] = iso.split('-').map(Number);
  return d + ' ' + MONTHS[m - 1] + (withYear ? ' ' + y : '');
}

export function relativeDay(iso) {
  const t = today();
  if (iso === t) return 'اليوم';
  if (iso === addDays(t, -1)) return 'أمس';
  return dateLabel(iso, iso.slice(0, 4) !== t.slice(0, 4));
}

export function monthLabel(ym) {
  const [y, m] = ym.split('-').map(Number);
  return MONTHS[m - 1] + ' ' + y;
}

export function shiftMonth(ym, n) {
  let [y, m] = ym.split('-').map(Number);
  m += n;
  while (m < 1) { m += 12; y--; }
  while (m > 12) { m -= 12; y++; }
  return y + '-' + String(m).padStart(2, '0');
}

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// الوزن: "25.5" → 25500 مليغرام
export function parseWeight(input) {
  if (input == null) return NaN;
  const s = String(input).trim()
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/٫/g, '.').replace(/[,٬\s]/g, '');
  if (!/^\d+(\.\d{0,3})?$/.test(s) && !/^\.\d{1,3}$/.test(s)) return NaN;
  const [i, f = ''] = s.split('.');
  return Number(i || '0') * 1000 + Number((f + '000').slice(0, 3));
}

const nf3 = new Intl.NumberFormat('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 3 });
export function grams(mg) { return nf3.format(mg / 1000) + ' غ'; }
export function plainWeight(mg) { return nf3.format(mg / 1000).replace(/,/g, ''); }
export function num(v, digits = 2) { return new Intl.NumberFormat('en-US', { maximumFractionDigits: digits }).format(v); }
export function aed(minor) { return nf2.format(minor / 100) + ' د.إ'; }
