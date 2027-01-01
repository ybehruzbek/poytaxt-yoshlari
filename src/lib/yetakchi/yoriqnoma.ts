/** Yoshlar yetakchisi uchun yo‘riqnoma: kabinet ochilganda botga boradi, keyin /yetakchim menyusidagi “Yo‘riqnoma” tugmasidan o‘qiladi */
export const yoriqnoma = (material: boolean): string[] => [
  [
    'YOSHLAR YETAKCHISI UCHUN YO‘RIQNOMA\n1-qism. Shaxsiy kabinet imkoniyatlari',
    'Kabinetni ochish\nTelegramda: yozish maydoni yonidagi “Kabinet” tugmasini bosing yoki /yetakchim buyrug‘ini yuboring, parol so‘ralmaydi. Kompyuterda: yoshkent.uz/uz/yetakchi manziliga login va parolingiz bilan kiring.',
    [
      'Kabinet bo‘limlari',
      '• Koordinatorlar: arizalarni tasdiqlash yoki rad etish, darajasi va fakultetini to‘g‘rilash, guvohnomadagi ma’lumotni tahrirlash, tarkibdan chiqarish uchun Kengashga so‘rov yuborish.',
      '• A’zolar: tashkilotingizdagi guvohnomali a’zolar ro‘yxati va ularning guvohnomasidagi ma’lumotni tahrirlash.',
      '• Xabarlar: a’zolaringiz bilan yozishma.',
      '• Murojaatlar: a’zolaringiz yuborgan va Kengash Sizga yo‘naltirgan ariza, taklif hamda shikoyatlar.',
      '• E’lon yuborish: barcha a’zolaringizga bitta xabar, kuniga uch martagacha.',
      '• Bosqich arizalari: a’zoni keyingi a’zolik bosqichiga tavsiya etish.',
      ...(material ? ['• Materiallar: tashkilotingiz tadbirlari haqidagi ma’lumotni saytga taqdim etish.', '• Reyting: tashkilotingizning o‘rni va ball tarkibi.'] : []),
      '• Saytdagi sahifam: guvohnomangizdagi hamda saytdagi sahifangizdagi ma’lumotlarni tahrirlash.',
      '• Sozlamalar: guvohnomangiz, Telegram va kabinetdan chiqish.',
    ].join('\n'),
    'Yangi ariza, xabar va murojaatlar haqida shu bot orqali xabar beriladi.',
  ].join('\n\n'),
  [
    'YOSHLAR YETAKCHISI UCHUN YO‘RIQNOMA\n2-qism. Koordinatorlarni tasdiqlash tartibi',
    'Koordinatorga guvohnoma faqat Siz tasdiqlaganingizdan so‘ng beriladi. Shu sababli har bir arizani tasdiqlashdan oldin quyidagilarni tekshiring.',
    '1. Shaxsi. Arizachi haqiqatan ham tashkilotingiz koordinatori bo‘lishi, familiyasi, ismi va surati to‘g‘ri bo‘lishi kerak.',
    [
      '2. Darajasi. Bu eng ko‘p uchraydigan xato, shuning uchun alohida e’tibor bering.',
      '• Universitet (institut, akademiya) darajasi: butun tashkilot bo‘yicha yo‘nalish yoki klubga mas’ul, yoshlar kengashi a’zosi. Masalan: universitetning media yo‘nalishi koordinatori.',
      '• Fakultet darajasi, bosh koordinator: bitta fakultetdagi barcha ishlarga mas’ul.',
      '• Fakultet darajasi, yo‘nalish koordinatori: faqat bitta fakultetda bitta yo‘nalishga mas’ul. Masalan: Menejment fakulteti media yo‘nalishi koordinatori. Bunda fakulteti albatta ko‘rsatiladi.',
    ].join('\n'),
    '3. Soni. Koordinatorlar soni cheklanmagan: bitta yo‘nalish, klub yoki fakultetda bir nechta koordinator bo‘lishi mumkin. Har bir arizani o‘zingiz tekshirib, tasdiqlaysiz yoki sababini yozib rad etasiz.',
    '4. Nomlari. Fakultet va yo‘nalish nomi to‘liq hamda rasmiy nomiga mos yozilgan bo‘lishi kerak: ular guvohnomada va saytda shu ko‘rinishda chiqadi.',
    '5. Saylangan sanasi. Guvohnomaning amal qilish muddati, ya’ni 2,5 yil, shu sanadan hisoblanadi.',
    [
      'Xato topilsa',
      '• Ariza hali tasdiqlanmagan yoki Kengashda bo‘lsa: “Koordinatorlar” bo‘limida “Darajasini o‘zgartirish” tugmasini bosib, to‘g‘risini tanlang.',
      '• Guvohnoma berilgan bo‘lsa: shu bo‘limda “Tahrirlash” tugmasini bosing. Yangilangan guvohnoma koordinatorning Telegramiga o‘zi yuboriladi. Faoliyat turi o‘zgarsa, guvohnoma raqami ham yangilanadi.',
      '• Arizachi koordinator bo‘lmasa: arizani sababini yozib rad eting.',
    ].join('\n'),
    'Siz tasdiqlagan ariza Kengashga o‘tadi va guvohnoma berish haqidagi yakuniy qarorni Kengash qabul qiladi.\n\nYo‘riqnomani qayta o‘qish: /yetakchim buyrug‘i, “Yo‘riqnoma” tugmasi. Savolingiz bo‘lsa, shu yerga yozing.',
  ].join('\n\n'),
]
