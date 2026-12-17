// Geografik ma'lumotlar: viloyatlar, tumanlar, vokzallar, aeroportlar.
// Koordinatalar taxminiy (shahar / bino markazi atrofida).

export const regions = [
  { code: 'TSH', name: 'Toshkent shahri', city: 'Toshkent', lat: 41.2995, lng: 69.2401 },
  { code: 'TOV', name: 'Toshkent viloyati', city: 'Nurafshon', lat: 41.0444, lng: 69.3578 },
  { code: 'AND', name: 'Andijon viloyati', city: 'Andijon', lat: 40.7821, lng: 72.3442 },
  { code: 'NAM', name: 'Namangan viloyati', city: 'Namangan', lat: 40.9983, lng: 71.6726 },
  { code: 'FAR', name: "Farg'ona viloyati", city: "Farg'ona", lat: 40.3864, lng: 71.7864 },
  { code: 'SIR', name: 'Sirdaryo viloyati', city: 'Guliston', lat: 40.4897, lng: 68.7842 },
  { code: 'JIZ', name: 'Jizzax viloyati', city: 'Jizzax', lat: 40.1158, lng: 67.8422 },
  { code: 'SAM', name: 'Samarqand viloyati', city: 'Samarqand', lat: 39.6542, lng: 66.9597 },
  { code: 'QAS', name: 'Qashqadaryo viloyati', city: 'Qarshi', lat: 38.8606, lng: 65.7891 },
  { code: 'SUR', name: 'Surxondaryo viloyati', city: 'Termiz', lat: 37.2242, lng: 67.2783 },
  { code: 'NAV', name: 'Navoiy viloyati', city: 'Navoiy', lat: 40.1039, lng: 65.3739 },
  { code: 'BUX', name: 'Buxoro viloyati', city: 'Buxoro', lat: 39.7747, lng: 64.4286 },
  { code: 'XOR', name: 'Xorazm viloyati', city: 'Urganch', lat: 41.55, lng: 60.6333 },
  { code: 'QQR', name: "Qoraqalpog'iston Respublikasi", city: 'Nukus', lat: 42.46, lng: 59.61 },
];

export const districts = [
  { code: 'TOV-BOS', name: "Bo'stonliq tumani", center: "G'azalkent", region: 'TOV', lat: 41.5586, lng: 69.77 },
  { code: 'TOV-PAR', name: 'Parkent tumani', center: 'Parkent', region: 'TOV', lat: 41.2944, lng: 69.6764 },
  { code: 'TOV-OHA', name: 'Ohangaron tumani', center: 'Ohangaron', region: 'TOV', lat: 40.9064, lng: 69.6383 },
  { code: 'JIZ-ZOM', name: 'Zomin tumani', center: 'Zomin', region: 'JIZ', lat: 39.9606, lng: 68.3958 },
  { code: 'SAM-URG', name: 'Urgut tumani', center: 'Urgut', region: 'SAM', lat: 39.4022, lng: 67.2431 },
  { code: 'QAS-SHA', name: 'Shahrisabz tumani', center: 'Shahrisabz', region: 'QAS', lat: 39.0578, lng: 66.8342 },
  { code: 'QAS-KIT', name: 'Kitob tumani', center: 'Kitob', region: 'QAS', lat: 39.1189, lng: 66.8847 },
  { code: 'BUX-GIJ', name: "G'ijduvon tumani", center: "G'ijduvon", region: 'BUX', lat: 40.1, lng: 64.6833 },
  { code: 'XOR-XIV', name: 'Xiva tumani', center: 'Xiva', region: 'XOR', lat: 41.3783, lng: 60.3639 },
  { code: 'SUR-BOY', name: 'Boysun tumani', center: 'Boysun', region: 'SUR', lat: 38.2069, lng: 67.2053 },
  { code: 'SUR-DEN', name: 'Denov tumani', center: 'Denov', region: 'SUR', lat: 38.2672, lng: 67.8986 },
  { code: 'FAR-RIS', name: 'Rishton tumani', center: 'Rishton', region: 'FAR', lat: 40.3567, lng: 71.2847 },
  { code: 'NAM-CHU', name: 'Chust tumani', center: 'Chust', region: 'NAM', lat: 41.0033, lng: 71.2378 },
  { code: 'AND-ASA', name: 'Asaka tumani', center: 'Asaka', region: 'AND', lat: 40.6417, lng: 72.2387 },
  { code: 'NAV-NUR', name: 'Nurota tumani', center: 'Nurota', region: 'NAV', lat: 40.5614, lng: 65.6886 },
  { code: 'QQR-MOY', name: "Mo'ynoq tumani", center: "Mo'ynoq", region: 'QQR', lat: 43.7686, lng: 59.0217 },
  { code: 'SIR-YAN', name: 'Yangiyer tumani', center: 'Yangiyer', region: 'SIR', lat: 40.275, lng: 68.8225 },
];

export const countries = {
  UZ: { name: "O'zbekiston", flag: '🇺🇿' },
  KZ: { name: "Qozog'iston", flag: '🇰🇿' },
  KG: { name: "Qirg'iziston", flag: '🇰🇬' },
  TJ: { name: 'Tojikiston', flag: '🇹🇯' },
  TM: { name: 'Turkmaniston', flag: '🇹🇲' },
  RU: { name: 'Rossiya', flag: '🇷🇺' },
  TR: { name: 'Turkiya', flag: '🇹🇷' },
  AF: { name: "Afg'oniston", flag: '🇦🇫' },
  IR: { name: 'Eron', flag: '🇮🇷' },
  AZ: { name: 'Ozarbayjon', flag: '🇦🇿' },
  GE: { name: 'Gruziya', flag: '🇬🇪' },
  AE: { name: 'BAA', flag: '🇦🇪' },
  DE: { name: 'Germaniya', flag: '🇩🇪' },
  KR: { name: 'Janubiy Koreya', flag: '🇰🇷' },
  CN: { name: 'Xitoy', flag: '🇨🇳' },
  IN: { name: 'Hindiston', flag: '🇮🇳' },
  SA: { name: 'Saudiya Arabistoni', flag: '🇸🇦' },
  GB: { name: 'Buyuk Britaniya', flag: '🇬🇧' },
  FR: { name: 'Fransiya', flag: '🇫🇷' },
  IT: { name: 'Italiya', flag: '🇮🇹' },
  TH: { name: 'Tailand', flag: '🇹🇭' },
  MY: { name: 'Malayziya', flag: '🇲🇾' },
  JP: { name: 'Yaponiya', flag: '🇯🇵' },
};

// type: bus | train | airport
const S = (code, name, type, city, lat, lng, extra = {}) => ({
  code, name, type, city, lat, lng, country: 'UZ', region: null, district: null, ...extra,
});

export const stations = [
  // --- Avtovokzallar (O'zbekiston) ---
  S('AV-TAS', 'Toshkent markaziy avtovokzali', 'bus', 'Toshkent', 41.293, 69.201, { region: 'TSH' }),
  S('AV-NUR', 'Nurafshon avtovokzali', 'bus', 'Nurafshon', 41.045, 69.355, { region: 'TOV' }),
  S('AV-SKD', 'Samarqand avtovokzali', 'bus', 'Samarqand', 39.646, 66.905, { region: 'SAM' }),
  S('AV-BHK', 'Buxoro avtovokzali', 'bus', 'Buxoro', 39.79, 64.45, { region: 'BUX' }),
  S('AV-AZN', 'Andijon avtovokzali', 'bus', 'Andijon', 40.79, 72.33, { region: 'AND' }),
  S('AV-NMA', 'Namangan avtovokzali', 'bus', 'Namangan', 41.0, 71.65, { region: 'NAM' }),
  S('AV-FEG', "Farg'ona avtovokzali", 'bus', "Farg'ona", 40.38, 71.77, { region: 'FAR' }),
  S('AV-KSQ', 'Qarshi avtovokzali', 'bus', 'Qarshi', 38.87, 65.8, { region: 'QAS' }),
  S('AV-TMJ', 'Termiz avtovokzali', 'bus', 'Termiz', 37.23, 67.29, { region: 'SUR' }),
  S('AV-JZX', 'Jizzax avtovokzali', 'bus', 'Jizzax', 40.12, 67.85, { region: 'JIZ' }),
  S('AV-NVI', 'Navoiy avtovokzali', 'bus', 'Navoiy', 40.095, 65.38, { region: 'NAV' }),
  S('AV-UGC', 'Urganch avtovokzali', 'bus', 'Urganch', 41.555, 60.62, { region: 'XOR' }),
  S('AV-NCU', 'Nukus avtovokzali', 'bus', 'Nukus', 42.47, 59.6, { region: 'QQR' }),
  S('AV-GUL', 'Guliston avtovokzali', 'bus', 'Guliston', 40.49, 68.79, { region: 'SIR' }),

  // --- Tuman avtobekatlari ---
  ...districts.map((d) =>
    S(`AB-${d.code}`, `${d.center} avtobekati`, 'bus', d.center, d.lat + 0.002, d.lng + 0.002, {
      region: d.region,
      district: d.code,
    })
  ),

  // --- Xorijiy avtovokzallar ---
  S('AV-ALA', 'Olmaota "Sayran" avtovokzali', 'bus', 'Olmaota', 43.241, 76.843, { country: 'KZ' }),
  S('AV-FRU', "Bishkek G'arbiy avtovokzali", 'bus', 'Bishkek', 42.877, 74.56, { country: 'KG' }),
  S('AV-DYU', 'Dushanbe avtovokzali', 'bus', 'Dushanbe', 38.55, 68.75, { country: 'TJ' }),
  S('AV-ASB', 'Ashxobod avtovokzali', 'bus', 'Ashxobod', 37.95, 58.38, { country: 'TM' }),
  S('AV-MOW', 'Moskva avtovokzali', 'bus', 'Moskva', 55.79, 37.75, { country: 'RU' }),
  S('AV-IST', 'Istanbul Esenler avtovokzali', 'bus', 'Istanbul', 41.039, 28.894, { country: 'TR' }),
  S('AV-MZR', 'Mozori Sharif avtovokzali', 'bus', 'Mozori Sharif', 36.709, 67.11, { country: 'AF' }),
  S('AV-MHD', 'Mashhad avtovokzali', 'bus', 'Mashhad', 36.29, 59.56, { country: 'IR' }),
  S('AV-GYD', 'Boku avtovokzali', 'bus', 'Boku', 40.41, 49.8, { country: 'AZ' }),
  S('AV-TBS', 'Tbilisi avtovokzali', 'bus', 'Tbilisi', 41.73, 44.77, { country: 'GE' }),

  // --- Temir yo'l vokzallari ---
  S('TY-TAS', 'Toshkent shimoliy vokzali', 'train', 'Toshkent', 41.2925, 69.2866, { region: 'TSH' }),
  S('TY-TASJ', 'Toshkent janubiy vokzali', 'train', 'Toshkent', 41.261, 69.22, { region: 'TSH' }),
  S('TY-ANG', 'Angren vokzali', 'train', 'Angren', 41.017, 70.143, { region: 'TOV' }),
  S('TY-POP', 'Pop vokzali', 'train', 'Pop', 40.874, 71.109, { region: 'NAM' }),
  S('TY-NMA', 'Namangan vokzali', 'train', 'Namangan', 41.008, 71.656, { region: 'NAM' }),
  S('TY-AZN', 'Andijon vokzali', 'train', 'Andijon', 40.771, 72.355, { region: 'AND' }),
  S('TY-QOQ', "Qo'qon vokzali", 'train', "Qo'qon", 40.53, 70.94, { region: 'FAR' }),
  S('TY-MAR', "Marg'ilon vokzali", 'train', "Marg'ilon", 40.475, 71.717, { region: 'FAR' }),
  S('TY-GUL', 'Guliston vokzali', 'train', 'Guliston', 40.495, 68.775, { region: 'SIR' }),
  S('TY-JZX', 'Jizzax vokzali', 'train', 'Jizzax', 40.108, 67.838, { region: 'JIZ' }),
  S('TY-SKD', 'Samarqand vokzali', 'train', 'Samarqand', 39.6766, 66.9208, { region: 'SAM' }),
  S('TY-NVI', 'Navoiy vokzali', 'train', 'Navoiy', 40.095, 65.36, { region: 'NAV' }),
  S('TY-BHK', 'Buxoro (Kogon) vokzali', 'train', 'Buxoro', 39.7228, 64.5508, { region: 'BUX' }),
  S('TY-KSQ', 'Qarshi vokzali', 'train', 'Qarshi', 38.864, 65.8, { region: 'QAS' }),
  S('TY-TMJ', 'Termiz vokzali', 'train', 'Termiz', 37.23, 67.283, { region: 'SUR' }),
  S('TY-UGC', 'Urganch vokzali', 'train', 'Urganch', 41.548, 60.64, { region: 'XOR' }),
  S('TY-XIV', 'Xiva vokzali', 'train', 'Xiva', 41.38, 60.355, { region: 'XOR' }),
  S('TY-NCU', 'Nukus vokzali', 'train', 'Nukus', 42.46, 59.6, { region: 'QQR' }),

  // --- Aeroportlar (O'zbekiston) ---
  S('TAS', 'Toshkent xalqaro aeroporti', 'airport', 'Toshkent', 41.2579, 69.2812, { region: 'TSH' }),
  S('SKD', 'Samarqand xalqaro aeroporti', 'airport', 'Samarqand', 39.7005, 66.9838, { region: 'SAM' }),
  S('BHK', 'Buxoro xalqaro aeroporti', 'airport', 'Buxoro', 39.775, 64.4833, { region: 'BUX' }),
  S('UGC', 'Urganch xalqaro aeroporti', 'airport', 'Urganch', 41.5843, 60.6417, { region: 'XOR' }),
  S('NVI', 'Navoiy xalqaro aeroporti', 'airport', 'Navoiy', 40.1172, 65.1708, { region: 'NAV' }),
  S('KSQ', 'Qarshi aeroporti', 'airport', 'Qarshi', 38.8336, 65.9215, { region: 'QAS' }),
  S('TMJ', 'Termiz aeroporti', 'airport', 'Termiz', 37.2867, 67.31, { region: 'SUR' }),
  S('FEG', "Farg'ona xalqaro aeroporti", 'airport', "Farg'ona", 40.3588, 71.745, { region: 'FAR' }),
  S('NMA', 'Namangan aeroporti', 'airport', 'Namangan', 40.9846, 71.5567, { region: 'NAM' }),
  S('AZN', 'Andijon aeroporti', 'airport', 'Andijon', 40.7277, 72.294, { region: 'AND' }),
  S('NCU', 'Nukus aeroporti', 'airport', 'Nukus', 42.4884, 59.6233, { region: 'QQR' }),

  // --- Xorijiy aeroportlar ---
  S('IST', 'Istanbul aeroporti', 'airport', 'Istanbul', 41.2753, 28.7519, { country: 'TR' }),
  S('SVO', 'Moskva Sheremetyevo', 'airport', 'Moskva', 55.9726, 37.4146, { country: 'RU' }),
  S('DXB', 'Dubay xalqaro aeroporti', 'airport', 'Dubay', 25.2532, 55.3657, { country: 'AE' }),
  S('ALA', 'Olmaota xalqaro aeroporti', 'airport', 'Olmaota', 43.3521, 77.0405, { country: 'KZ' }),
  S('FRA', 'Frankfurt aeroporti', 'airport', 'Frankfurt', 50.0379, 8.5622, { country: 'DE' }),
  S('ICN', 'Seul Incheon aeroporti', 'airport', 'Seul', 37.4602, 126.4407, { country: 'KR' }),
  S('PEK', 'Pekin poytaxt aeroporti', 'airport', 'Pekin', 40.0799, 116.6031, { country: 'CN' }),
  S('DEL', 'Dehli Indira Gandi aeroporti', 'airport', 'Dehli', 28.5562, 77.1, { country: 'IN' }),
  S('JED', 'Jidda Qirol Abdulaziz aeroporti', 'airport', 'Jidda', 21.6796, 39.1565, { country: 'SA' }),
  S('LHR', 'London Hitrou aeroporti', 'airport', 'London', 51.47, -0.4543, { country: 'GB' }),
  S('CDG', 'Parij Sharl de Goll aeroporti', 'airport', 'Parij', 49.0097, 2.5479, { country: 'FR' }),
  S('MXP', 'Milan Malpensa aeroporti', 'airport', 'Milan', 45.6301, 8.7255, { country: 'IT' }),
  S('BKK', 'Bangkok Suvarnabhumi aeroporti', 'airport', 'Bangkok', 13.69, 100.7501, { country: 'TH' }),
  S('KUL', 'Kuala-Lumpur xalqaro aeroporti', 'airport', 'Kuala-Lumpur', 2.7456, 101.7099, { country: 'MY' }),
  S('NRT', 'Tokio Narita aeroporti', 'airport', 'Tokio', 35.772, 140.3929, { country: 'JP' }),
];
