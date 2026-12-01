# AgroERP & POS — Meva-sabzavot savdo, kassa va ombor boshqaruvi

> **233-guruh talabasi Sobirova Munisaning tayyorlagan BIZNES LOYIHASI**

Zamonaviy Fintech/SaaS uslubida, binafsha (Royal Purple) ranglar palitrasida yaratilgan, to‘liq **O‘zbek tilidagi** meva-sabzavot savdo nuqtalari, ulgurji omborlar va do‘konlar uchun mo‘ljallangan **ERP & POS** boshqaruv tizimi.

---

## Tizimga kirish (Login va Parol)

Loyihada himoyalangan kirish oynasi mavjud. Quyidagi tayyor hisoblardan foydalanishingiz mumkin:

| Rol | Login | Parol |
| :--- | :--- | :--- |
| **Rahbar / Muallif (Sobirova Munisa)** | `munisa` | `233233` |
| **Kassir** | `kassir` | `12345` |

---

## GitHub Pages va Brauzerda ishlash

Loyiha ikki xil rejimda ham to‘liq ishlaydi:
1. **GitHub Pages / Yakka fayl rejimi (`index.html`):** Ildiz papkadagi yagona [`index.html`](./index.html) fayli barcha CSS va JavaScript kodlarni o‘zida jamlagan. GitHub’ga yuklab **GitHub Pages** yoqilganda ham, yoki faylning o‘zini brauzerda ochganda ham `localStorage` bazasi orqali to‘liq ishlaydi.
2. **To‘liq Full-Stack rejim (`backend/` + `frontend/`):** Node.js + Express + SQLite (`better-sqlite3`) serveri bilan lokal kompyuterda ishlaydi.

Yagona `index.html` faylni qayta yig‘ish uchun:
```bash
npm run build:pages
```

---

## Asosiy imkoniyatlar

### 1. Boshqaruv paneli (Dashboard)
- **4 ta asosiy KPI ko‘rsatkich:** Bugungi tushum, Bugungi sof foyda (marja va spisanie zarari bilan), Ombordagi jami tovar qiymati (tannarx va kg hajmi), Kam qolgan mahsulotlar soni.
- **Interaktiv grafiklar (`Recharts`):**
  - **AreaChart:** So‘nggi 7 kunlik savdo tushumi va sof foyda dinamikasi.
  - **PieChart (Donut):** Kategoriyalar (`Meva`, `Sabzavot`, `Ko‘katlar`, `Poliz ekinlari`) bo‘yicha savdo ulushi.
- **Tezkor tahlillar:** Eng ko‘p sotilgan Top-5 mahsulotlar, 5 kg dan kam qolgan tovarlar ogohlantirishi va so‘nggi cheklar ro‘yxati.

### 2. Aqlli Kassa (POS Terminal)
- Mahsulotlarni kategoriya (`Meva`, `Sabzavot`, `Ko‘katlar`, `Poliz ekinlari`) va tezkor qidiruv orqali filtrlash.
- Kilogramm kiritish uchun tezkor tugmalar (`+0.5 kg`, `+1 kg`, `+2 kg`, `+5 kg`) va aniq gramm kiritish oynasi (masalan, `1.350 kg`).
- Chegirma (`%`) berish va to‘lov turini tanlash: **Naqd pul**, **Plastik karta (Uzcard/Humo)**, **Nasiya (Qarzga)**.
- Sotuv yakunlanganda **Elektron Chek (Receipt Modal)** ochiladi va termal printer / A4 formatda **chop etish (`Print`)** imkoniyati mavjud.

### 3. Ombor va Partiyalar Nazorati (Warehouse & Inventory)
- **Kirim (Yuk qabul qilish):** Yangi partiya kelish narxi o‘zgarganda **o‘rtacha vaznli tannarxni (Weighted Average Cost)** avtomatik qayta hisoblash va modal ichida jonli oldindan ko‘rish (live preview).
- **Chiqim / Spisanie:** Buzilgan, chirigan, qurigan yoki shikastlangan mahsulotlarni aniq sababi va tannarx zarari bilan hisobdan chiqarish.
- **Kam qoldiq nazorati:** Qoldiq `5 kg` dan kamayganda avtomatik **«Kam qoldi»** ogohlantirish belgisi va sidebar indikator.

### 4. Mijozlar va Nasiya Daftari (CRM & Debt Management)
- Doimiy mijozlar bazasi (F.I.Sh, telefon raqami, izoh).
- Kassada **Nasiya** tanlanganda qarz avtomatik mijoz hisobiga yoziladi.
- Mijoz qarzini to‘liq yoki qisman to‘laganda (`Naqd` / `Karta`) hisobdan ayriladi va to‘liq **Nasiya daftarchasi**da saqlanadi.

### 5. To‘liq Tarix va Excel (.csv) Eksport
- Barcha **Kirim**, **Chiqim (Spisanie)** va **Sotuv** amaliyotlarining yagona jurnali.
- Sana oralig‘i, amaliyot turi, mahsulot va kalit so‘z bo‘yicha filtrlash.
- Natijalarni Microsoft Excel bilan to‘liq mos keladigan UTF-8 BOM formatidagi **`.csv`** fayl sifatida yuklab olish.

### 6. UI/UX va Dizayn
- **Fintech/SaaS estetika:** Chuqur zumrad yashil (`#059669`), toza `Slate-50` fonlar, yumshoq soyalar va silliq `Framer Motion` animatsiyalari.
- **Dark / Light Mode:** Kunduzgi va tungi rejim o‘rtasida bir tugma bilan almashish (holat `localStorage` da saqlanadi).
- **Yig‘iladigan Sidebar:** Chap boshqaruv menyusini kengaytirish/yig‘ish va mobil qurilmalar uchun moslashuvchan menyu.

---

## Texnologiyalar steki

| Qatlam | Texnologiyalar |
| :--- | :--- |
| **Frontend** | React 18, Vite, Tailwind CSS, Lucide-React, Recharts, Framer Motion |
| **Backend** | Node.js, Express.js, REST API |
| **Ma’lumotlar bazasi** | SQLite (`better-sqlite3`, WAL rejimi, tranzaksion yaxlitlik) |

---

## Loyiha tuzilmasi

```text
├── backend/
│   ├── package.json
│   ├── .env.example
│   └── src/
│       ├── index.js                 # Express server va API nuqtalari
│       ├── db/
│       │   ├── database.js          # SQLite ulanishi va jadvallar sxemasi
│       │   └── seed.js              # 17 ta mahsulot va 7 kunlik test savdo tarixi
│       ├── middleware/
│       │   └── errorHandler.js      # Markazlashtirilgan xatolarni qayta ishlash
│       ├── routes/
│       │   ├── dashboard.js         # KPI va grafiklar API
│       │   ├── products.js          # Mahsulotlar CRUD API
│       │   ├── pos.js               # Kassa sotuv tranzaksiyasi va cheklar API
│       │   ├── warehouse.js         # Kirim (o‘rtacha tannarx) va Spisanie API
│       │   ├── customers.js         # Mijozlar va Nasiya daftari API
│       │   └── history.js           # Amaliyotlar tarixi va CSV eksport API
│       └── utils/
│           └── formatters.js        # Sana, vazn, hujjat raqami va CSV yordamchilari
├── frontend/
│   ├── package.json
│   ├── tailwind.config.js
│   ├── vite.config.js
│   └── src/
│       ├── App.jsx
│       ├── components/              # Layout, UI komponentlar va Elektron Chek modali
│       ├── pages/                   # Dashboard, POS, Ombor, Mijozlar, Tarix sahifalari
│       ├── services/api.js          # Backend API bilan ishlovchi mijoz
│       └── utils/format.js          # So‘m, kg va sana formatlash
├── .gitignore
├── package.json
└── README.md
```

---

## O‘rnatish va ishga tushirish

### Talablar
- **Node.js** (v18, v20 yoki v22 LTS tavsiya etiladi) va **npm**

### 1. Bog‘liqliklarni o‘rnatish
Loyiha ildiz papkasida quyidagi buyruqni bajaring:

```bash
npm run install:all
```

*(Yoki alohida: `cd backend && npm install` hamda `cd frontend && npm install`)*

### 2. Ma’lumotlar bazasini test ma’lumotlari bilan to‘ldirish (ixtiyoriy)
Backend ilk bor ishga tushganda baza bo‘sh bo‘lsa avtomatik ravishda **17 xil meva-sabzavot** va **so‘nggi 7 kunlik savdo tarixi**ni yuklaydi. Bazani istalgan vaqtda qayta tiklash uchun:

```bash
npm run seed
```

### 3. Loyihani ishga tushirish (Development)

**Ikkala serverni birgalikda ishga tushirish:**
```bash
npm run dev
```

Yoki ikkita alohida terminalda:
- **1-terminal (Backend API — `http://localhost:5000`):**
  ```bash
  cd backend
  npm run dev
  ```
- **2-terminal (Frontend Web — `http://localhost:5173`):**
  ```bash
  cd frontend
  npm run dev
  ```

Brauzerda **`http://localhost:5173`** manzilini oching.

---

## API Endpoinlar qisqacha ro‘yxati

- `GET /api/dashboard` — KPI kartochkalar, 7 kunlik grafik, kategoriya ulushi, Top-5 va kam qolganlar
- `GET /api/products` / `POST /api/products` / `PUT /api/products/:id` — Mahsulotlar katalogi
- `POST /api/pos/checkout` — Sotuvni atomar tranzaksiya bilan yakunlash va chek yaratish
- `GET /api/pos/receipts/:receiptNo` — Chek tafsilotlarini olish
- `POST /api/warehouse/intake` — Ombor kirimi va o‘rtacha tannarxni qayta hisoblash
- `POST /api/warehouse/write-off` — Chiqim / Spisanie (sababi bilan hisobdan chiqarish)
- `GET /api/customers` / `POST /api/customers` / `POST /api/customers/:id/pay-debt` — Mijozlar va nasiya to‘lovlari
- `GET /api/history` / `GET /api/history/export` — To‘liq tarix va Excel (`.csv`) eksport

---

## Litsenziya
MIT License — Portfolio va tijoriy o‘rganish maqsadlarida erkin foydalanish mumkin.
