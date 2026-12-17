import { useEffect, useState } from 'react';

export const TRANSPORTS = {
  bus: {
    key: 'bus',
    title: 'Avtobus',
    plural: 'Avtobus reyslari',
    lead: "Viloyatlarga, tumanlarga va qo'shni davlatlarga avtobus reyslari.",
    color: 'var(--accent-bus)',
    categories: [
      { key: 'region', label: 'Viloyatlarga' },
      { key: 'district', label: 'Tumanlarga' },
      { key: 'country', label: 'Xorijga' },
    ],
  },
  train: {
    key: 'train',
    title: 'Poyezd',
    plural: 'Poyezd reyslari',
    lead: "Viloyatlar bo'ylab poyezdlar. Istalgan oraliq bekatdan chiqib, istalganida tushishingiz mumkin.",
    color: 'var(--accent-train)',
    categories: [{ key: 'rail', label: "Barcha yo'nalishlar" }],
  },
  plane: {
    key: 'plane',
    title: 'Samolyot',
    plural: 'Aviareyslar',
    lead: "Toshkentdan 15 ta davlatga va viloyatlarga aviareyslar.",
    color: 'var(--accent-plane)',
    categories: [
      { key: 'country', label: 'Xalqaro' },
      { key: 'domestic', label: 'Ichki reyslar' },
    ],
  },
};

const money = new Intl.NumberFormat('uz-UZ', { maximumFractionDigits: 0 });
export const formatPrice = (n) => `${money.format(n).replace(/,/g, ' ')} so'm`;

export const formatDuration = (min) => {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h ? `${h} soat${m ? ` ${m} daq` : ''}` : `${m} daq`;
};

export const timeOf = (local) => local.slice(11, 16);

const MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
const WEEKDAYS = ['Yakshanba', 'Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba'];
const WEEKDAYS_SHORT = ['Ya', 'Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh'];

const parse = (ymd) => new Date(`${ymd.slice(0, 10)}T00:00:00Z`);
export const formatDate = (ymd) => {
  const d = parse(ymd);
  return `${d.getUTCDate()}-${MONTHS[d.getUTCMonth()]}`;
};
export const weekdayOf = (ymd) => WEEKDAYS[parse(ymd).getUTCDay()];
export const weekdayShort = (i) => WEEKDAYS_SHORT[i];
export const daysLabel = (days) =>
  !days ? 'Har kuni' : [...days].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map(weekdayShort).join(', ');

/** Toshkent vaqti bo'yicha bugungi sana */
export const todayTashkent = () =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Tashkent' }).format(new Date());

export const addDays = (ymd, n) => {
  const d = parse(ymd);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/** Oddiy ma'lumot yuklash hook'i */
export function useApi(fn, deps) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  useEffect(() => {
    let alive = true;
    setState((s) => ({ ...s, loading: true, error: null }));
    fn()
      .then((data) => alive && setState({ data, error: null, loading: false }))
      .catch((error) => alive && setState({ data: null, error, loading: false }));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return state;
}

export function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const on = () => setReduced(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return reduced;
}

export const PLACE_TYPES = {
  airport: { label: 'Aeroport', color: '#3D1C12' },
  avia: { label: 'Aviakassa', color: '#6B6460' },
  train: { label: "Temir yo'l vokzali", color: '#5A2A1B' },
  rail: { label: "Temir yo'l kassasi", color: '#B07A57' },
  bus: { label: 'Avtovokzal', color: '#C9A06A' },
  busOffice: { label: 'Avtovokzal kassasi', color: '#D4B07C' },
};

/** Stansiya va kassalarni bitta "joy" ro'yxatiga keltiradi */
export const toPlaces = (stations = [], offices = []) => [
  ...stations.map((s) => ({ id: `s-${s.code}`, kind: s.type, name: s.name, city: s.city, lat: s.lat, lng: s.lng, distanceKm: s.distanceKm, region: s.region, district: s.district, label: s.district ? 'Tuman avtobekati' : PLACE_TYPES[s.type].label, meta: s.district ? 'Tuman avtobekati' : PLACE_TYPES[s.type].label })),
  ...offices.map((o) => {
    const kind = o.type === 'bus' ? 'busOffice' : o.type;
    return { id: `o-${o.id}`, kind, name: o.name, city: o.city, lat: o.lat, lng: o.lng, distanceKm: o.distanceKm, region: o.region, district: o.district, meta: `${o.address}. Ish vaqti: ${o.hours}` };
  }),
];

export const mapsLinks = {
  googlePlace: (lat, lng) => `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`,
  yandexPlace: (lat, lng) => `https://yandex.uz/maps/?pt=${lng},${lat}&z=16&l=map`,
  googleRoute: (a, b, mode = 'driving') =>
    `https://www.google.com/maps/dir/?api=1&origin=${a.lat},${a.lng}&destination=${b.lat},${b.lng}&travelmode=${mode}`,
  yandexRoute: (a, b, mode = 'auto') => `https://yandex.uz/maps/?rtext=${a.lat},${a.lng}~${b.lat},${b.lng}&rtt=${mode}`,
  googleEmbed: (lat, lng, z = 15) => `https://maps.google.com/maps?q=${lat},${lng}&z=${z}&hl=uz&output=embed`,
  yandexEmbed: (lat, lng, z = 15) =>
    `https://yandex.uz/map-widget/v1/?ll=${lng},${lat}&z=${z}&pt=${lng},${lat},pm2rdm&lang=uz_UZ`,
};
