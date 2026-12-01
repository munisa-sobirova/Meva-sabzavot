# 🍏 AgroBaza — Meva-Sabzavot Savdo va Ombor Boshqaruv Tizimi

Ushbu loyiha **`TEXNIK TOPSHIRIQQ.docx`** hujjati talablari asosida noldan ishlab chiqilgan to‘liq **Client-Server** arxitekturasidagi web-axborot tizimidir.

Tizim meva-sabzavot savdosi bilan shug‘ullanuvchi korxonalarda mahsulotlarni kilogramm va partiyalar (**FIFO**) bo‘yicha hisobga olish, xarid qilish, POS savdo, nasiya va qarzdorliklarni boshqarish, buzilish/yo‘qotishlarni qayd etish hamda moliyaviy hisobotlarni tayyorlash jarayonlarini to‘liq avtomatlashtiradi.

---

## 🌐 GitHub Pages orqali onlayn ishga tushirish

Loyiha **GitHub Pages** uchun to‘liq moslashtirilgan (`localStorage` asosidagi avtonom brauzer bazasi bilan):

1. Repozitoriy sozlamalariga kiring: **Settings → Pages**.
2. **Source** bo‘limida **GitHub Actions** (yoki **Deploy from a branch** → `main` → `/ (root)`) ni tanlang.
3. GitHub Pages manzili tayyor bo‘lgach, tizim to‘g‘ridan-to‘g‘ri brauzerda ishlaydi (barcha 7 ta rol, POS savdo, FIFO partiyalar, hisobotlar va JSON zaxira bilan).

---

## 🚀 Kompyuterda 1 klikda ishga tushirish (Lokal C# server)

Kompyuterda qo‘shimcha Node.js, Python yoki PostgreSQL o‘rnatish shart emas! Windows tarkibidagi .NET muhiti yordamida to‘g‘ridan-to‘g‘ri ishlaydi:

1. `meva-sabzavot-tizimi` papkasini oching.
2. **`start.bat`** faylini ikki marta bosing.
3. Brauzer avtomatik ravishda **`http://localhost:8080/`** manzilida ochiladi.
4. Serverni to‘xtatish uchun konsol oynasini yoping yoki **`stop.bat`** faylini bosing.

---

## 🔐 Kirish ma’lumotlari (7 ta rol)

Tizimda Texnik Topshiriqning 2-bo‘limiga muvofiq 7 ta rol va ularning huquqlari sozlangan (kirish oynasida 1 klikda tanlash tugmalari ham mavjud):

| Rol | Login | Parol | Asosiy vakolatlari |
| :--- | :--- | :--- | :--- |
| **Administrator** | `admin` | `admin123` | Tizimni to‘liq boshqarish, xodimlar, ruxsatlar, zaxiralash |
| **Direktor** | `direktor` | `123456` | Barcha bo‘limlar, KPI va hisobotlarni nazorat qilish |
| **Omborchi** | `omborchi` | `123456` | Ombor kirimi/chiqimi, ko‘chirish, inventarizatsiya, yo‘qotish |
| **Kassir** | `kassir` | `123456` | POS savdo, kassa tushumlari, mijozlardan qarz qabul qilish |
| **Sotuvchi** | `sotuvchi` | `123456` | Mahsulotlarni sotish (POS), mijozlar bilan ishlash |
| **Buxgalter** | `buxgalter` | `123456` | Kassa, xarajatlar, qarzdorliklar va barcha moliyaviy hisobotlar |
| **Menejer** | `menejer` | `123456` | Xaridlar, mahsulotlar, mijoz va yetkazib beruvchilar bazasi |

---

## 📦 Tizimning asosiy modullari (Texnik topshiriq bo‘yicha)

1. **Bosh sahifa (Dashboard)**: 10 ta real-vaqt KPI ko‘rsatkich va 6 ta grafik (Kunlik savdo, Oylik savdo, Xarid vs Sotuv, Eng ko‘p sotilganlar, Mahsulot foydasi, Ombor taqsimoti) + Kam qolgan mahsulotlar ogohlantirishi.
2. **Mahsulotlar moduli**: 5 ta kategoriya (`Mevalar`, `Sabzavotlar`, `Poliz mahsulotlari`, `Quruq mevalar`, `Boshqa mahsulotlar`), nav, o‘lchov birligi, shtrix-kod, xarid/sotuv narxi, minimal qoldiq, faolsizlantirish va harakat tarixi.
3. **Ombor va Partiyalar (FIFO)**: Bir nechta ombor, omborlararo ko‘chirish, har bir kirim uchun alohida partiya (`P-001`, `P-002`...), **FIFO usulida tannarx hisoblash** va **Inventarizatsiya**.
4. **Xarid moduli**: Yetkazib beruvchidan ko‘p pozitsiyali xarid, chegirma, transport/qo‘shimcha xarajatlar, qisman to‘lov/qarz va xaridni xavfsiz bekor qilish.
5. **Savdo (POS) va Qaytarishlar**: Shtrix-kod orqali tezkor qidiruv, kilogramm (`0.5`, `20 kg` va h.k.) kiritish, 5 xil to‘lov turi (`Naqd`, `Karta`, `Bank`, `Nasiya`, `Aralash`), tayyor **Chek chiqarish (PDF)** va mijoz/yetkazib beruvchiga qaytarishlar.
6. **Mijozlar va Yetkazib beruvchilar**: STIR/telefon/manzil, jami savdo va qarzdorlik nazorati, qisman yoki to‘liq qarz to‘lash.
7. **Moliyaviy hisob**: 3 ta kassa (Naqd, Terminal, Bank), kassalar o‘rtasida pul o‘tkazish, 6 toifali xarajatlar va to‘lovlar jurnali.
8. **Mahsulot yo‘qotilishi**: Buzilgan, qurigan, saralashdagi va yaroqsiz mahsulotlarni FIFO tannarxida hisobdan chiqarish.
9. **Hisobotlar moduli**: 12 ta tayyor hisobot, sana bo‘yicha filtrlash, **Excel (`.xls`)** yuklab olish va **PDF chop etish**.
10. **Xavfsizlik va Zaxiralash**: SHA-256 parol xeshlash, rollar bo‘yicha ruxsatlar matritsasi, Audit log (`audit_logs`) va ma’lumotlar bazasini JSON faylga zaxiralash/tiklash.

---

## 🧮 Hisoblash formulalari (17-bo‘lim)

- **Ombor qoldig‘i** = `Boshlang‘ich qoldiq + Kirim - Sotuv - Yo‘qotish + Qaytarish`
- **Sotuv summasi** = `Miqdor × Sotuv narxi - Chegirma`
- **Yalpi foyda** = `Sotuv tushumi - Sotilgan mahsulot tannarxi (FIFO)`
- **Sof foyda** = `Yalpi foyda - Boshqa xarajatlar`
- **Mijoz qarzi** = `Jami sotuv - Qabul qilingan to‘lovlar`

---

## 📁 Loyiha fayl tuzilmasi

```text
meva-sabzavot-tizimi/
├── .github/workflows/pages.yml # GitHub Pages avtomatik deploy workflow
├── .gitignore                 # Vaqtinchalik va lokal baza fayllarini cheklash
├── index.html                 # GitHub Pages root yo'naltirgichi
├── start.bat                  # Tizimni 1 klikda ishga tushirish
├── stop.bat                   # Serverni to'xtatish
├── README.md                  # Loyiha qo'llanmasi
├── ARXITEKTURA.md             # Texnik arxitektura va API hujjati
├── database/
│   └── schema.sql             # 22 ta jadvaldan iborat PostgreSQL DDL sxemasi
├── server/
│   ├── Models.cs              # 22 ta ma'lumot modeli (DTO/Entity)
│   ├── Database.cs            # Tranzaksion saqlash, FIFO dvigateli, SHA-256 va demo baza
│   ├── Handlers.cs            # Barcha biznes mantiq va 12 ta hisobot generatori
│   └── Program.cs             # HTTP REST API server va statik fayl xizmati
├── data/
│   └── backups/               # Zaxira nusxalar papkasi
└── frontend/
    ├── index.html             # Asosiy SPA sahifa
    ├── css/styles.css         # Zamonaviy dizayn tizimi va chop etish (print) stillari
    └── js/
        ├── local_backend.js   # GitHub Pages/statik rejim uchun localStorage API dvigateli
        ├── api.js             # REST API mijozi va avtomatik statik rejim aniqlash
        ├── charts.js          # SVG grafik va diagrammalar kutubxonasi
        ├── export.js          # Excel (.xls), PDF hisobot va savdo cheki printeri
        ├── views_core.js      # Dashboard, Mahsulotlar, Ombor/FIFO/Inventarizatsiya
        ├── views_trade.js     # POS Savdo, Qaytarishlar, Xaridlar, Mijoz/Yetkazib beruvchi
        ├── views_finance.js   # Moliya, Yo'qotishlar, 12 Hisobot, Xavfsizlik va Backup
        └── app.js             # Router, Autentifikatsiya va Rollar menyusi
```
