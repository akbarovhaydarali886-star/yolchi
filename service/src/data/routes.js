// Yo'nalishlar ta'rifi. Jadval va narxlar — portfolio uchun namuna ma'lumot.
// days: hafta kunlari (0 = yakshanba ... 6 = shanba). null => har kuni.

const DAILY = null;

// ---------------- AVTOBUS ----------------
// 10 ta viloyatga
const busRegion = [
  ['AV-SKD', ['07:00', '10:30', '15:00', '22:00']],
  ['AV-BHK', ['06:30', '20:00']],
  ['AV-AZN', ['07:30', '13:00', '21:30']],
  ['AV-NMA', ['08:00', '14:00', '21:00']],
  ['AV-FEG', ['07:15', '12:30', '20:30']],
  ['AV-KSQ', ['08:30', '21:00']],
  ['AV-TMJ', ['18:00']],
  ['AV-JZX', ['07:00', '09:00', '13:30', '17:00']],
  ['AV-NVI', ['08:00', '19:30']],
  ['AV-UGC', ['17:30']],
].map(([to, deps], i) => ({
  code: `B-R${String(i + 1).padStart(2, '0')}`,
  transport: 'bus',
  category: 'region',
  carrier: i % 2 ? 'Karvon Trans' : "Yo'lchi Bus",
  stops: ['AV-TAS', to],
  departures: deps,
  days: DAILY,
}));

// 10 ta tumanga
const busDistrict = [
  ['AV-TAS', 'AB-TOV-BOS', ['07:00', '09:00', '11:00', '14:00', '17:00']],
  ['AV-TAS', 'AB-TOV-PAR', ['07:30', '10:00', '13:00', '16:30']],
  ['AV-TAS', 'AB-JIZ-ZOM', ['08:00', '15:00']],
  ['AV-SKD', 'AB-SAM-URG', ['07:00', '09:30', '12:00', '15:30', '18:00']],
  ['AV-SKD', 'AB-QAS-SHA', ['08:00', '11:00', '16:00']],
  ['AV-BHK', 'AB-BUX-GIJ', ['07:30', '10:30', '13:30', '17:30']],
  ['AV-UGC', 'AB-XOR-XIV', ['07:00', '09:00', '11:00', '13:00', '15:00', '17:00']],
  ['AV-TMJ', 'AB-SUR-BOY', ['08:00', '14:00']],
  ['AV-FEG', 'AB-FAR-RIS', ['07:30', '10:00', '13:00', '16:00']],
  ['AV-NMA', 'AB-NAM-CHU', ['07:00', '10:00', '13:00', '16:00', '19:00']],
].map(([from, to, deps], i) => ({
  code: `B-D${String(i + 1).padStart(2, '0')}`,
  transport: 'bus',
  category: 'district',
  carrier: 'Mahalliy Ekspress',
  stops: [from, to],
  departures: deps,
  days: DAILY,
}));

// 10 ta davlatga
const busCountry = [
  ['AV-TAS', 'AV-ALA', ['09:00'], DAILY],
  ['AV-TAS', 'AV-FRU', ['08:00'], DAILY],
  ['AV-TAS', 'AV-DYU', ['07:00'], [1, 3, 5]],
  ['AV-BHK', 'AV-ASB', ['06:00'], [2, 5]],
  ['AV-TAS', 'AV-MOW', ['10:00'], [1, 4]],
  ['AV-TAS', 'AV-IST', ['12:00'], [3]],
  ['AV-TMJ', 'AV-MZR', ['08:00'], [0, 2, 4, 6]],
  ['AV-BHK', 'AV-MHD', ['07:00'], [1, 5]],
  ['AV-TAS', 'AV-GYD', ['11:00'], [2]],
  ['AV-TAS', 'AV-TBS', ['11:00'], [6]],
].map(([from, to, deps, days], i) => ({
  code: `B-X${String(i + 1).padStart(2, '0')}`,
  transport: 'bus',
  category: 'country',
  carrier: 'Ipak Yo\'li Lines',
  stops: [from, to],
  departures: deps,
  days,
}));

// ---------------- POYEZD ----------------
// Viloyatlar orqali ketma-ket bekatlar bilan
const trains = [
  {
    code: 'T-761', name: 'Tezyurar 761', service: 'highspeed',
    stops: ['TY-TAS', 'TY-SKD', 'TY-NVI', 'TY-BHK'], departures: ['07:00', '18:00'], days: DAILY,
  },
  {
    code: 'T-009', name: 'Sharq ekspressi 9', service: 'express',
    stops: ['TY-TAS', 'TY-GUL', 'TY-JZX', 'TY-SKD', 'TY-NVI', 'TY-BHK'], departures: ['08:10'], days: DAILY,
  },
  {
    code: 'T-079', name: 'Surxon 79', service: 'regular',
    stops: ['TY-TAS', 'TY-GUL', 'TY-JZX', 'TY-SKD', 'TY-KSQ', 'TY-TMJ'], departures: ['19:30'], days: DAILY,
  },
  {
    code: 'T-055', name: 'Vodiy 55', service: 'express',
    stops: ['TY-TAS', 'TY-ANG', 'TY-POP', 'TY-NMA', 'TY-AZN'], departures: ['07:30', '16:40'], days: DAILY,
  },
  {
    code: 'T-057', name: "Qo'qon 57", service: 'regular',
    stops: ['TY-TAS', 'TY-ANG', 'TY-POP', 'TY-QOQ', 'TY-MAR'], departures: ['09:00'], days: DAILY,
  },
  {
    code: 'T-711', name: 'Tezyurar 711 Xiva', service: 'highspeed',
    stops: ['TY-TAS', 'TY-SKD', 'TY-NVI', 'TY-BHK', 'TY-UGC', 'TY-XIV'], departures: ['06:20'], days: [1, 3, 5, 0],
  },
  {
    code: 'T-091', name: 'Orol 91', service: 'regular',
    stops: ['TY-TAS', 'TY-JZX', 'TY-NVI', 'TY-BHK', 'TY-UGC', 'TY-NCU'], departures: ['21:00'], days: [1, 3, 5],
  },
  {
    code: 'T-765', name: 'Tezyurar 765 Qarshi', service: 'highspeed',
    stops: ['TY-TAS', 'TY-SKD', 'TY-KSQ'], departures: ['06:50'], days: DAILY,
  },
  {
    code: 'T-121', name: 'Janubiy 121', service: 'express',
    stops: ['TY-TASJ', 'TY-GUL', 'TY-JZX', 'TY-SKD'], departures: ['14:20'], days: DAILY,
  },
].map((t) => ({ ...t, transport: 'train', category: 'rail', carrier: "Temiryo'l Yo'lovchi" }));

// ---------------- SAMOLYOT ----------------
// 15 ta davlatga
const flightsIntl = [
  ['IST', ['08:40', '17:10'], DAILY],
  ['SVO', ['07:30', '14:00', '23:15'], DAILY],
  ['DXB', ['04:50', '19:20'], DAILY],
  ['ALA', ['12:30'], DAILY],
  ['FRA', ['09:30'], [1, 4, 6]],
  ['ICN', ['22:40'], [2, 4, 0]],
  ['PEK', ['23:50'], [1, 5]],
  ['DEL', ['05:30'], [2, 6]],
  ['JED', ['03:20'], [1, 3, 5, 0]],
  ['LHR', ['09:00'], [2, 5]],
  ['CDG', ['10:10'], [3, 6]],
  ['MXP', ['08:00'], [4]],
  ['BKK', ['21:30'], [1, 3, 6]],
  ['KUL', ['22:10'], [2, 5]],
  ['NRT', ['21:00'], [0]],
].map(([to, deps, days], i) => ({
  code: `A-X${String(i + 1).padStart(2, '0')}`,
  flightNo: `LJ ${101 + i * 2}`,
  transport: 'plane',
  category: 'country',
  carrier: i % 3 === 0 ? 'Feruza Air' : 'Lojuvard Avia',
  stops: ['TAS', to],
  departures: deps,
  days,
}));

// Ichki reyslar
const flightsDomestic = [
  ['NCU', ['07:10', '18:40'], DAILY],
  ['UGC', ['07:50', '16:30'], DAILY],
  ['TMJ', ['08:20'], DAILY],
  ['BHK', ['09:00'], [1, 3, 5, 0]],
  ['KSQ', ['10:30'], [2, 4, 6]],
  ['FEG', ['11:15'], [1, 4]],
].map(([to, deps, days], i) => ({
  code: `A-D${String(i + 1).padStart(2, '0')}`,
  flightNo: `LJ ${11 + i * 2}`,
  transport: 'plane',
  category: 'domestic',
  carrier: 'Lojuvard Avia',
  stops: ['TAS', to],
  departures: deps,
  days,
}));

export const routeDefs = [
  ...busRegion,
  ...busDistrict,
  ...busCountry,
  ...trains,
  ...flightsIntl,
  ...flightsDomestic,
];

// Narx va o'rinlar sozlamalari
export const classPresets = {
  bus: [{ code: 'STD', name: 'Standart', seats: 45, mult: 1 }],
  busIntl: [
    { code: 'STD', name: 'Standart', seats: 36, mult: 1 },
    { code: 'CMF', name: 'Komfort', seats: 12, mult: 1.35 },
  ],
  highspeed: [
    { code: 'ECO', name: 'Ekonom', seats: 200, mult: 1 },
    { code: 'BIZ', name: 'Biznes', seats: 40, mult: 1.6 },
    { code: 'VIP', name: 'VIP', seats: 12, mult: 2.6 },
  ],
  rail: [
    { code: 'PLS', name: 'Platskart', seats: 300, mult: 1 },
    { code: 'KUP', name: 'Kupe', seats: 120, mult: 1.5 },
    { code: 'SV', name: 'SV (lyuks)', seats: 24, mult: 2.4 },
  ],
  plane: [
    { code: 'ECO', name: 'Ekonom', seats: 150, mult: 1 },
    { code: 'BIZ', name: 'Biznes', seats: 16, mult: 2.6 },
  ],
};
