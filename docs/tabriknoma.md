# Bayram tabriknomalari

Boshqaruv panelidagi “Tabriknomalar” bo‘limi bot orqali har bir yetakchi, koordinator va a’zoga ismi yozilgan tabriknoma yuboradi. Hammasi paneldan bajariladi, kod o‘zgartirilmaydi.

## Yangi bayram qo‘shish

1. “+ Yangi bayram”: nomi, yuborish kunlari (ko‘pi bilan 20 kun) va rasm ostidagi matn.
2. “Rasm va matn”: har bir guruh uchun bitta tik rasm (1080 × 1920). “Hurmatli …” yoziladigan joy bo‘sh qoldiriladi.
3. Rasmda ism turadigan joy bosiladi, harf o‘lchami va ranglari tanlanadi, saqlanadi.
4. “Yuborish” bo‘limida “O‘zimga yuborish” bilan tekshiriladi, so‘ng guruhlarga yuboriladi yoki vaqti belgilanadi.

## Qoidalar

- Bir odamga bir bayramda bitta tabriknoma boradi, u ikki guruhda bo‘lsa ham.
- Yuborishga ruxsat berilgach, bayram kunlari tugaguncha yangi guvohnoma olganlarga ham o‘zi boradi. “To‘xtatish” buni ham to‘xtatadi.
- Aloqa uzilgani uchun yetmaganlar “Yetmadi” deb turadi, ularga qayta yuborish mumkin. Botni bloklaganlarga bormaydi.
- Yuborish boshlangan guruhning rasmi va ism joyi qulflanadi. Yuborilgan bayram o‘chirilmaydi.
- Rasmlar `private-uploads/tabrik` papkasida, hisob `tg_notices` jadvalida (`tabrik:{bayram}:…`) turadi.
- 2027-yil Yangi yil tabrigi kod bilan qo‘shilgan: `src/lib/tabrik/bayramlar.ts` va `src/lib/tabrik/shablon`.
