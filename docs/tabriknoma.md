# Bayram tabriknomalari

Boshqaruv panelidagi “Tabriknomalar” bo‘limi bot orqali har bir yetakchi, koordinator va a’zoga ismi yozilgan tabriknoma yuboradi. Hammasi paneldan bajariladi, kod o‘zgartirilmaydi.

## Yangi bayram qo‘shish

1. “+ Yangi bayram”: tayyor ro‘yxatdan bayram tanlanadi, nomi, kunlari, matni va kimga borishi o‘zi to‘ladi. Ro‘yxat: `src/lib/tabrik/tayyor.ts`.
2. “Otkritka va matn”: uchta rasm (1080 × 1920) birdan yuklanadi. Fayl nomida “yetakchi”, “koordinator” yoki “azo” bo‘lsa, o‘z guruhiga tushadi. Bitta rasm hamma guruhga qo‘yiladi. Dizayner uchun andoza: `public/hujjatlar/tabriknoma-andoza.png`.
3. Rasmga to‘rttagacha yozuv qo‘yiladi. Matnda `{ism}`, `{ota}`, `{familiya}`, `{tashkilot}`, `{raqam}` har bir odamning ma’lumotiga almashadi, `*yulduzcha*` orasidagi so‘z ikkinchi rangda chiqadi.
4. “O‘zimga yuborish” bilan tekshiriladi, so‘ng “Hamma guruhga birdan” vaqti belgilanadi yoki hozir yuboriladi.

“Jonli holat” har 3–8 soniyada o‘zi yangilanadi: nechta odamga yetgani, tezligi va oxirgi yuborilganlar.

## Qoidalar

- Bir odamga bir bayramda bitta tabriknoma boradi, u ikki guruhda bo‘lsa ham.
- Yuborishga ruxsat berilgach, bayram kunlari tugaguncha yangi guvohnoma olganlarga ham o‘zi boradi. “To‘xtatish” buni ham to‘xtatadi.
- Aloqa uzilgani uchun yetmaganlar “Yetmadi” deb turadi, ularga qayta yuborish mumkin. Botni bloklaganlarga bormaydi.
- Yuborish boshlangan guruhning rasmi va ism joyi qulflanadi. Yuborilgan bayram o‘chirilmaydi.
- Rasmlar `private-uploads/tabrik` papkasida, hisob `tg_notices` jadvalida (`tabrik:{bayram}:…`) turadi.
- 2027-yil Yangi yil tabrigi kod bilan qo‘shilgan: `src/lib/tabrik/bayramlar.ts` va `src/lib/tabrik/shablon`.

## Tug‘ilgan kun tabriknomasi

“Tug‘ilgan kunlar” bo‘limi (`/boshqaruv/tugilgan-kun`). Administrator bir marta “Yoqish”ni bosadi, keyin tabrik har kuni soat 9:00 dan 21:00 gacha o‘zi boradi. “To‘xtatish” hammasini to‘xtatadi.

- Oluvchilar: amaldagi guvohnomali a’zolar, koordinatorlar va yetakchilar. Lavozimi bor odam faqat lavozim tabrigini oladi. Yetakchi va koordinatorlarda sana maydoni yo‘q, u o‘sha Telegram hisobidagi shu ismli a’zolik yoki volontyorlik arizasidan olinadi.
- Tabriklash 2027-yil 1-yanvardan boshlangan. Server ishlamay qolsa, 5 kungacha orqadagilar ham tabriklanadi, rasm ostidagi matn shunga mos o‘zgaradi.
- 29-fevralda tug‘ilganlar oddiy yilda 28-fevralda tabriklanadi.
- Dizayn: 4 toifa, 4 fasl, erkak va ayol (32 ta fon). Toifa, fasl va yosh sanadan o‘zi aniqlanadi.
- Kod: `src/lib/tabrik/tugilgan`. Fonlar, qo‘lyozma sanalar va shriftlar dizayn papkasidagi `tabriknoma-tugilgan-kun/manba/server.py` bilan qayta tayyorlanadi.
- Bir necha lavozimi bor odamga bitta tabrik boradi: yetakchi, keyin fakultet, keyin yo‘nalish koordinatori.
- Yetakchi va koordinatorning sanasi `officers.birth_date`da; bo‘sh bo‘lsa, o‘sha Telegram hisobidagi shu ismli a’zolik yoki volontyorlik arizasidan olinadi.
- Tug‘ilgan sana va joy hamma arizada majburiy: a’zolik, volontyorlik, yetakchi va koordinator, tuzilma rahbari (`lib/tug-joy.ts`, `TugJoyMaydoni`). Toshkent shahrida tuman so‘ralmaydi.
- Yetakchi va koordinator avval a’zo bo‘ladi: a’zolik guvohnomasi `guvohnoma/rahbar-azolik.ts` orqali o‘zi beriladi, usiz yetakchi yoki koordinator guvohnomasi tasdiqlanmaydi.
- Yetakchi va koordinatorning guvohnomasi faqat suratli beriladi, koordinator saytda ruxsat so‘ralmasdan ko‘rinadi. Oddiy a’zo suratli yoki suratsiz guvohnomani o‘zi tanlaydi.
- Ma’lumoti, a’zoligi yoki surati yetishmaydiganlardan bot so‘raydi: administrator shu bo‘limda “Botda so‘rash”ni bosadi (`tgchat/tugilgan-sana.ts`). Har 3 kunda, 3 martagacha eslatiladi. Kabinetdagi “Ma’lumotlarim”da ham to‘ldiriladi. Belgilar: `tugilgan-sana:yoqilgan`, `tugilgan-sana:{chat}`. `tugilgan%` kalitlari 30 kunlik tozalashga kirmaydi.
- Hisob `tg_notices` jadvalida: `tugilgan:{sana}:olgan|yetdi|xato:{chat}:{tug‘ilgan sana}`.
