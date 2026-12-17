# Yo'lchi — avtobus, poyezd va samolyot chiptalari

O'zbekiston bo'ylab va xorijga reyslarni qidirish, chipta bron qilish va eng yaqin vokzal, aeroport yoki aviakassani xaritadan topish uchun xizmat.

Loyiha **backend portfolio** uchun yozilgan: asosiy e'tibor servislar orasidagi aloqa, parallel bronlarda ortiqcha sotuvning oldini olish, validatsiya, keshlash va testlarga qaratilgan.

**Jonli demo:** https://yolchi-ruddy.vercel.app
(frontend Vercel'da; backend Render'ning bepul tarifida: uzoq vaqt so'rovsiz qolsa, birinchi ochilishda ma'lumotlar 1 daqiqagacha yuklanishi mumkin)

| Qism | Manzil |
|---|---|
| Sayt (React, Vercel) | https://yolchi-ruddy.vercel.app |
| Python gateway (Render) | https://yolchi-gateway.onrender.com/api/health |
| API hujjatlari (Swagger) | https://yolchi-gateway.onrender.com/docs |

![Bosh sahifa](docs/screenshots/home.jpg)

![Yo'lchi haqida](docs/screenshots/about.jpg)

## Imkoniyatlar

- **Avtobus:** 10 ta viloyatga, 10 ta tumanga va 10 ta davlatga yo'nalishlar
- **Poyezd:** viloyatlar orqali bekatma-bekat yuradigan 9 ta yo'nalish. Istalgan oraliq bekatdan chiqib, istalganida tushish mumkin, narx esa masofaga qarab hisoblanadi
- **Samolyot:** Toshkentdan 15 ta davlatga va 6 ta viloyatga reyslar
- **Har bir reys uchun:** jo'nash va yetib borish vaqti, sana, klasslar (Ekonom, Biznes, Kupe, SV va boshqalar), narx va bo'sh joylar soni
- **Vokzal va kassalar:** 14 ta hudud va tumanlar bo'yicha aeroportlar, aviakassalar, temir yo'l vokzallari va avtovokzallar. Brauzer joylashuvi bo'yicha eng yaqinlari birinchi chiqadi
- **Xaritalar:** Leaflet va OpenStreetMap; tanlangan joy uchun Google Maps va Yandex Maps oynasi hamda yo'l ko'rsatish havolalari
- **Jo'nash tablosi:** keyingi 48 soatdagi reyslar, har daqiqada yangilanadi
- **Bron qilish:** bron raqami beriladi, bronni tekshirish va bekor qilish mumkin
- **Hisob:** ro'yxatdan o'tish va kirish (telefon + parol). Birinchi kirishda foydalanuvchi o'z hududini tanlaydi (ro'yxatdan yoki joylashuv bo'yicha). Shundan keyin qidiruv shu hududdagi shahardan boshlanadi, vokzallar sahifasi shu hudud bo'yicha ochiladi, bronlar esa kabinetda saqlanadi. Mehmon sifatida bron qilish ham ishlaydi
- **3D:** three.js'da bosh sahifa dioramasi va aylanuvchi 3D chiptalar. Bosh sahifadagi transport kartochkalari va har bir transport sahifasining bannerida chipta (yo'nalish, sana, joy, narx, perforatsiya va shtrix-kod) sekin aylanadi, ustida o'z transporti turadi: turistik avtobus, relsdagi tezyurar poyezd (ikki bosh vagon) va chipta ustida uchib turgan yo'lovchi layneri. Transport modellari tayyor real 3D modellar (CC0 litsenziya, glTF, meshopt + WebP bilan siqilgan, har biri 200–330 KB); manbalar `frontend/public/models/CREDITS.md` faylida. Kompaniya logotiplari va yozuvlari ishlatilmagan. Sahnalar 60 FPS uchun sozlangan: piksel zichligi 1,5 bilan cheklangan va kadrlar sekinlashsa avtomatik pasayadi; sahna ekrandan chiqsa yoki tab yashirilsa, chizish to'xtaydi. "Harakatni kamaytirish" yoqilgan bo'lsa, chipta aylanmaydi
- **Dizayn:** jigarrang, qaymoq va oq rang, matnlar qora. Kunduzgi va tungi rejim (sarlavhadagi tugma; tanlov saqlanadi, tanlanmagan bo'lsa tizim sozlamasiga ergashadi). Milliy naqshlar: bo'limlarda girih yulduzi, sarlavha va footer chetida atlas-ikat jiyagi, 3D oynalar va transport kartochkalarida ravoq (peshtoq) shaklidagi yuqori burchaklar

| Poyezd: bekatlar ketma-ketligi | Vokzal va kassalar |
|---|---|
| ![Poyezd](docs/screenshots/train.jpg) | ![Vokzallar](docs/screenshots/stations.jpg) |

![Aviareyslar](docs/screenshots/plane.jpg)

## Arxitektura

```mermaid
flowchart LR
    B[Brauzer<br/>React + Vite] -->|/api| G[Python gateway<br/>FastAPI :8000]
    G -->|x-internal-key<br/>x-request-id| N[Node.js core<br/>Express :4000]
    N --> D[(SQLite<br/>WAL, tranzaksiyalar)]
```

So'rov yo'li: **brauzer → Python gateway → Node.js servis → baza**. Javob esa shu yo'l bilan orqaga qaytadi.

| Qatlam | Vazifasi |
|---|---|
| **Python gateway** (`gateway/`) | Tashqi API. Pydantic bilan validatsiya qiladi va telefon raqamini normallashtiradi. Har bir so'rovga `X-Request-ID` beradi, jurnal yozadi, ma'lumotnomalarni 60 soniya keshlaydi (`X-Cache: HIT/MISS`) va bronlarga rate-limit qo'yadi. Xatolarni bir xil formatga keltiradi. Node servisi ishlamasa `503` qaytaradi. Swagger: `/docs` |
| **Node.js core** (`service/`) | Biznes-logika: qidiruv (poyezd segmentlari bilan), reyslar jadvalini yaratish, bron qilish va bekor qilish. Faqat ichki kalit bilan murojaat qabul qiladi, to'g'ridan-to'g'ri so'rovga `401` qaytaradi |
| **SQLite** (`node:sqlite`) | Node 24 ichiga o'rnatilgan, qo'shimcha o'rnatish talab qilmaydi. WAL rejimi, `busy_timeout` va `CHECK (available_seats >= 0)` cheklovi bor |
| **React** (`frontend/`) | Interfeys, 3D sahnalar (lazy-load), xaritalar |

### Ortiqcha sotuvning oldini olish

Ikki yo'lovchi bir vaqtda oxirgi joyni olishga harakat qilsa, faqat bittasi oladi:

```sql
BEGIN IMMEDIATE;  -- yozish qulfini darhol oladi
UPDATE trip_classes
   SET available_seats = available_seats - ?
 WHERE trip_id = ? AND code = ? AND available_seats >= ?;  -- shartli, atomar
-- changes = 0 bo'lsa: 409 "Bo'sh joy yetarli emas"
COMMIT;
```

Bu `service/test/booking.test.js` da sinalgan: **20 ta alohida thread**, har biri o'z DB ulanishi bilan, bir vaqtda 5 ta bo'sh joyni bron qilishga urinadi. Natijada aynan 5 tasi o'tadi, 15 tasi `409` oladi va bo'sh joylar soni 0 da qoladi.

### Poyezd segmentlari

Bir poyezd reysi bir nechta bekatdan o'tadi (masalan, Toshkent → Guliston → Jizzax → Samarqand → Navoiy → Buxoro). "Samarqand → Buxoro" deb qidirilsa, servis shu ikki shahar to'g'ri tartibda kelgan barcha reyslarni topadi. Har bir segment uchun jo'nash vaqti bekat bo'yicha siljitib hisoblanadi, narx esa bosib o'tiladigan masofaga mutanosib bo'ladi.

## Ishga tushirish

Talablar: **Node.js 22.13+** (24 tavsiya etiladi) va **Python 3.11+**.

```bash
npm run setup   # bog'liqliklar: service, frontend va gateway/.venv
npm run dev     # uchala servis bitta terminalda
```

- Sayt: http://localhost:5180
- API hujjati (Swagger): http://127.0.0.1:8000/docs

Baza birinchi ishga tushishda avtomatik yaratiladi va keyingi 30 kunlik reyslar bilan to'ldiriladi. Servis har 6 soatda jadvalni oldinga surib turadi. Bazani tozalash: `npm run reset-db --prefix service`.

### Testlar

```bash
npm test
```

- `service/test`: ma'lumotlar talablarga mosligi, poyezd segmentlari bo'yicha qidiruv, masofa bo'yicha saralash, bron va bekor qilish, parallel bron
- `gateway/tests`: ichki kalit va so'rov ID'sini uzatish, kesh, validatsiya (noto'g'ri so'rov Node'ga yetib bormaydi), telefonni normallashtirish, xatolarni uzatish, Node o'chganda `503`, rate-limit, ro'yxatdan o'tish validatsiyasi, `Authorization` uzatilishi (keshlanmaydi), kirishga urinishlar cheklovi
- `service/test/auth.test.js`: parol xeshi (scrypt), token imzosi va muddati, ro'yxatdan o'tish, hudud tanlash va foydalanuvchi bronlari

## Deploy

| Qism | Hosting | Sozlama |
|---|---|---|
| React frontend | Vercel | `frontend/` papkasi, [frontend/vercel.json](frontend/vercel.json): `/api/*` so'rovlari Render'dagi gateway'ga uzatiladi, qolgan yo'llar `index.html` (SPA) |
| Python gateway | Render, `yolchi-gateway` | [render.yaml](render.yaml): `uvicorn`, `NODE_SERVICE_URL`, `INTERNAL_KEY`, `NODE_TIMEOUT_SECONDS=75` |
| Node.js core | Render, `yolchi-core` | [render.yaml](render.yaml): `HOST=0.0.0.0`, `NODE_ENV=production`, `INTERNAL_KEY` va `JWT_SECRET` tasodifiy yaratiladi |

Brauzer faqat Vercel domeni bilan gaplashadi, shuning uchun CORS kerak bo'lmaydi. Production'da `INTERNAL_KEY` yoki `JWT_SECRET` berilmasa, Node servis ishga tushmaydi: ochiq repodagi dev kalitlar ishlatilmaydi.

Bepul tarif cheklovlari:
- Render'ning bepul servislari 15 daqiqa so'rovsiz qolsa uxlaydi; birinchi so'rov 50 soniyagacha kutadi. Gateway shu sababli Node'ni 75 soniyagacha kutadi.
- SQLite fayli servis diskida turadi va bepul tarifda har deploy yoki qayta ishga tushishda o'chadi. Reyslar va vokzallar ishga tushganda qayta yaratiladi, lekin bronlar va foydalanuvchilar saqlanmaydi. Doimiy saqlash uchun keyingi qadam: PostgreSQL.

## API

Barcha endpointlar gateway orqali, `/api` prefiksi bilan:

| Metod | Yo'l | Tavsif |
|---|---|---|
| GET | `/api/health` | Gateway va Node holati |
| GET | `/api/stats` | Umumiy sonlar |
| GET | `/api/regions`, `/api/regions/{code}` | Viloyatlar, tumanlar, ulardagi joylar |
| GET | `/api/stations?type=&region=&district=&scope=&near=lat,lng` | Aeroport, temir yo'l va avtovokzallar |
| GET | `/api/offices?type=avia\|rail\|bus&region=&near=` | Kassalar |
| GET | `/api/cities?transport=` | Qidiruv uchun shaharlar |
| GET | `/api/routes?transport=&category=` | Yo'nalishlar |
| GET | `/api/routes/{code}` | Yo'nalish va bekatlari |
| GET | `/api/routes/{code}/trips?date=` | Sana bo'yicha reyslar |
| GET | `/api/search?from=&to=&date=&transport=` | Shaharlar bo'yicha qidiruv |
| GET | `/api/departures?limit=&transport=` | Jo'nash tablosi |
| GET | `/api/trips/{id}?fromSeq=&toSeq=` | Reys (yoki segment) |
| POST | `/api/bookings` | Bron qilish |
| GET | `/api/bookings/{code}` | Bronni ko'rish |
| POST | `/api/bookings/{code}/cancel` | Bronni bekor qilish |
| POST | `/api/auth/register` | Ro'yxatdan o'tish (`fullName`, `phone`, `password`), token qaytaradi |
| POST | `/api/auth/login` | Kirish, token qaytaradi |
| GET | `/api/auth/me` | Joriy foydalanuvchi va uning hududi (`Authorization: Bearer`) |
| PUT | `/api/auth/me/region` | Hududni tanlash (`{ "region": "SAM" }`) |
| GET | `/api/me/bookings` | Foydalanuvchining bronlari |

Bron so'rovi namunasi:

```json
POST /api/bookings
{
  "tripId": 42,
  "classCode": "ECO",
  "seats": 2,
  "fromSeq": 3,
  "toSeq": 5,
  "passenger": { "fullName": "Aliyev Vali", "phone": "+998901234567" }
}
```

Xato javobi har doim bir xil formatda bo'ladi:

```json
{ "error": { "message": "Bo'sh joy yetarli emas", "details": { "available": 1, "requested": 2 } } }
```

## Tuzilma

```
service/      Node.js core: src/server.js, repository.js, db.js, data/ (geografiya, yo'nalishlar)
gateway/      Python gateway: app/main.py, tests/
frontend/     React: pages/, components/ (Scene3D, Maps, TicketStub, BookingDialog ...)
scripts/      setup, dev, test
docs/         skrinshotlar
```

`frontend/public/images/{bus,train,plane}.jpg` rasmlari 3D chiptalardan olingan kadrlar: ular 3D yuklanayotganda yoki brauzerda WebGL ishlamasa ko'rinadi.

## Cheklovlar va keyingi qadamlar

- Reyslar jadvali, narxlar va kassalar **namunaviy ma'lumot**, koordinatalar taxminiy. Tashuvchilar nomi o'ylab topilgan.
- Xalqaro reyslarda barcha vaqtlar Toshkent vaqti bilan ko'rsatiladi.
- Poyezd segmentlarida bo'sh joylar butun reys uchun umumiy hisoblanadi (har bir oraliq uchun alohida emas).
- Token JWT (HS256), 7 kun amal qiladi. Ishlab chiqarishda `JWT_SECRET` muhit o'zgaruvchisini albatta o'zgartiring; standart qiymat faqat lokal ishlash uchun.
- Rejada bor: PostgreSQL (`SELECT ... FOR UPDATE`), Click yoki Payme sandbox to'lovi va idempotent webhook, to'lanmagan bronni vaqt o'tgach bekor qilish, Docker Compose, CI.
