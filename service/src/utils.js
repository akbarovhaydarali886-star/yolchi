// Umumiy yordamchi funksiyalar: vaqt, masofa, deterministik tasodif.

const TZ = 'Asia/Tashkent';
const fmt = new Intl.DateTimeFormat('sv-SE', {
  timeZone: TZ,
  year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

/** Toshkent vaqti bo'yicha hozir: "YYYY-MM-DD HH:MM" */
export function nowLocal() {
  return fmt.format(new Date()).replace(',', '').slice(0, 16);
}

export function todayLocal() {
  return nowLocal().slice(0, 10);
}

// Mahalliy vaqt satrlarini UTC Date sifatida hisoblaymiz (TZ siljishisiz arifmetika).
const toDate = (s) => new Date(s.replace(' ', 'T') + (s.length === 10 ? 'T00:00Z' : 'Z'));
const fromDate = (d) => d.toISOString().slice(0, 16).replace('T', ' ');

export function addMinutes(local, minutes) {
  return fromDate(new Date(toDate(local).getTime() + minutes * 60000));
}

export function addDays(dateStr, days) {
  return fromDate(new Date(toDate(dateStr).getTime() + days * 86400000)).slice(0, 10);
}

export function weekday(dateStr) {
  return toDate(dateStr.slice(0, 10)).getUTCDay();
}

export function diffMinutes(a, b) {
  return Math.round((toDate(b) - toDate(a)) / 60000);
}

export const isDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(toDate(s));

/** Ikki nuqta orasidagi masofa (km), haversine formulasi */
export function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const rad = (x) => (x * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLng = rad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

/** Satrdan deterministik tasodifiy generator (har safar bir xil seed natija beradi) */
export function seededRandom(key) {
  let h = 1779033703 ^ key.length;
  for (let i = 0; i < key.length; i++) {
    h = Math.imul(h ^ key.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const roundTo = (n, step = 1000) => Math.round(n / step) * step;

export class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}
