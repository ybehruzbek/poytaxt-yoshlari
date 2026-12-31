# Bayram tabriknomalari

Boshqaruv panelidagi “Tabriknomalar” bo‘limi bot orqali har bir yetakchi, koordinator va a’zoga ismi yozilgan tabriknoma yuboradi.

## Yangi bayram qo‘shish

1. Uchta fon tayyorlanadi: `yetakchilar.webp`, `koordinatorlar.webp`, `azolar.webp`. O‘lchami 1080 × 1920, murojaat o‘rni bo‘sh qoldiriladi.
2. Fonlar `src/lib/tabrik/shablon/{bayram}/` papkasiga qo‘yiladi, masalan `navroz-2027`.
3. `src/lib/tabrik/bayramlar.ts` dagi ro‘yxatga bayram qo‘shiladi: nomi, yuborish kunlari, rasm ostidagi matn, ismning o‘rni va rangi.
4. Panelda “O‘zimga yuborish” bosilib, ism joyiga to‘g‘ri tushgani tekshiriladi.

## Qoidalar

- Har bir bayramning hisobi alohida: bir odamga bir bayramda faqat bitta tabriknoma boradi.
- Yuborish faqat `dan` va `gacha` kunlari orasida ochiq, eski tabrik adashib ketmaydi.
- `v` (papka nomi) yuborish boshlangandan keyin o‘zgartirilmaydi: hisob shu nom bilan yuritiladi.
