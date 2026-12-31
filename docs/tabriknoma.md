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
