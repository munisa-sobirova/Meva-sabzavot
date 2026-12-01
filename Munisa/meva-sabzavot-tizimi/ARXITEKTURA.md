# 🏗️ Texnik Arxitektura va API Hujjati (AgroBaza)

## 1. Client–Server Arxitekturasi

Tizim **Frontend (SPA)** va **Backend (REST API)** qismlariga ajratilgan:
- **Backend (`server/*.cs`)**: C# (.NET) da yozilgan ko‘p oqimli `HttpListener` REST API server. Har bir moliyaviy va ombor operatsiyasi `lock (SyncRoot)` ichida atomar tarzda bajariladi (qisman yozilib qolish yoki manfiy qoldiqqa tushib ketishning oldi olinadi).
- **Frontend (`frontend/`)**: Tashqi kutubxonalarga bog‘liq bo‘lmagan (100% oflayn ishlaydigan) modulli Single Page Application (SPA). Barcha grafiklar toza SVG formatida chiziladi.
- **Ma’lumotlar bazasi**:
  - `database/schema.sql`: Ishlab chiqarish (production) muhiti uchun **PostgreSQL** ning barcha 22 ta jadvaliga mo‘ljallangan to‘liq SQL sxemasi.
  - `data/db.json`: Lokal ishga tushirish uchun hech qanday DB server o‘rnatmasdan ishlaydigan atomar JSON ombori.

---

## 2. FIFO Partiyalar Mexanizmi (`ConsumeFifoUnsafe`)

Meva-sabzavot mahsulotlari turli kunlarda turli narxlarda xarid qilinadi:
1. Har bir tasdiqlangan xarid `stock_batches` jadvalida alohida partiya yaratadi (masalan: `P-001: 500 kg @ 8 000 so‘m`, `P-006: 300 kg @ 9 000 so‘m`).
2. Sotuv yoki yo‘qotish sodir bo‘lganda `ConsumeFifoUnsafe` partiyalarni **eng eski sanadan boshlab (`ORDER BY received_at, id`)** kamaytiradi.
3. Agar bitta partiyada miqdor yetmasa, qolgan qismi navbatdagi partiyadan olinadi va ikkala partiya narxidan aniq **FIFO tannarx (`cogs_amount`)** hisoblab chiqariladi.
4. Har bir qadam `stock_movements` jadvalida partiya kodi bilan qayd etiladi.

---

## 3. Asosiy REST API Endpointlari

| Metod | Manzil | Vazifasi |
| :--- | :--- | :--- |
| `POST` | `/api/auth/login` | Tizimga kirish va Bearer token olish |
| `GET` | `/api/bootstrap` | Foydalanuvchi, ruxsatlar, kategoriyalar, omborlar, kassalar |
| `GET` | `/api/dashboard` | 10 ta KPI va 6 ta grafik ma’lumotlari |
| `GET/POST/PUT` | `/api/products` | Mahsulotlarni ko‘rish, qo‘shish, tahrirlash |
| `GET` | `/api/products/{id}/history` | Mahsulot partiyalari va harakatlar tarixi |
| `GET/POST` | `/api/warehouses/overview`, `/api/warehouses` | Omborlar, partiyalar, harakatlar, yangi ombor |
| `POST` | `/api/warehouses/transfer` | Omborlararo mahsulot ko‘chirish |
| `POST` | `/api/inventory` | Inventarizatsiya o‘tkazish va farqni tuzatish |
| `GET/POST` | `/api/purchases` | Xaridlar ro‘yxati va yangi xarid tasdiqlash |
| `POST` | `/api/purchases/{id}/cancel` | Xaridni xavfsiz bekor qilish |
| `GET/POST` | `/api/sales` | Sotuvlar tarixi va yangi POS sotuv (FIFO bilan) |
| `POST` | `/api/returns` | Mijozdan yoki yetkazib beruvchiga qaytarish |
| `GET/POST/PUT` | `/api/customers`, `/api/suppliers` | Mijozlar va yetkazib beruvchilar boshqaruvi |
| `POST` | `/api/customers/{id}/pay`, `/api/suppliers/{id}/pay` | Qarzdorlik to‘lovlari |
| `GET/POST` | `/api/finance`, `/api/expenses`, `/api/finance/transfer` | Kassalar, xarajatlar, kassa o‘tkazmalari |
| `GET/POST` | `/api/write-offs` | Buzilish va yo‘qotishlarni hisobdan chiqarish |
| `GET` | `/api/reports?type=...&from=...&to=...` | 12 turdagi hisobotlar |
| `GET/POST/PUT` | `/api/users`, `/api/roles/permissions`, `/api/audit-logs` | Xodimlar, RBAC ruxsatlar va audit jurnali |
| `GET/POST` | `/api/backup/list`, `create`, `download`, `restore` | Ma’lumotlar bazasini zaxiralash va tiklash |
