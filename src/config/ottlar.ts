/**
 * O‘zbekistondagi oliy ta’lim tashkilotlari (OTT), hududlar bo‘yicha — a’zolik arizasidagi tanlov uchun.
 *
 * Asosiy manba: Oliy ta’lim, fan va innovatsiyalar tizimining HEMIS ro‘yxati, 2026-12-24
 *   https://student.hemis.uz/rest/v1/public/university-list
 * Hududlar va to‘ldirish: my.uzbmb.uz/university, infoedu.uz, oliygoh.uz.
 *   – HEMIS’dagi sinov yozuvlari (“HEMIS axborot tizimi universiteti”, “PENTEST PROBE” kabi) olinmagan;
 *   – qo‘shib yuborilgan tashkilotlar eski nomi bilan yozilmagan (masalan, Andijon mashinasozlik instituti →
 *     Andijon davlat texnika instituti).
 * Harbiy va huquq-tartibot muassasalari HEMISda to‘liq emas, ular alohida tekshirilgan (2026-12-30):
 *   – Qurolli Kuchlar akademiyasi negizida 2025-yil 29-iyulda Harbiy xavfsizlik va mudofaa universiteti tashkil etilgan (akad.uz),
 *     Mudofaa vazirligining institutlari uning tarkibida (gazeta.uz, 2025-07-30; new.mvahi.uz);
 *   – Chirchiq oliy tank qo‘mondonlik-muhandislik bilim yurti hozir uning Quruqlikdagi qo‘shinlar instituti;
 *   – Ichki ishlar vazirligi akademiyasi: gov.uz/oz/iiv, vazirlik tizimidagi tashkilotlar.
 * Toshkent shahri bo‘yicha admin paneldagi OTTlar ham qo‘shiladi (components/azolik/AzolikPage.tsx).
 */
export const OTTLAR: { hudud: string; ott: string[] }[] = [
  {
    hudud: 'Toshkent shahri',
    ott: [
      'A.Avloniy nomidagi pedagogik mahorat milliy instituti',
      'Al-Xorazmiy universiteti',
      'Biznes va tadbirkorlik oliy maktabi',
      'Bojxona instituti',
      'Davlat xavfsizlik xizmati akademiyasi',
      'Ijtimoiy va siyosiy fanlar instituti',
      'Imom Buxoriy nomidagi Toshkent islom instituti',
      'Jahon iqtisodiyoti va diplomatiya universiteti huzuridagi Diplomatik akademiya',
      'O‘zbekiston Respublikasi Bank-moliya akademiyasi',
      'O‘zbekiston Respublikasi Favqulodda vaziyatlar vazirligi akademiyasi',
      'O‘zbekiston Respublikasi Prezidenti huzuridagi Davlat siyosati va boshqaruvi akademiyasi',
      'O‘zbekiston Respublikasi Harbiy xavfsizlik va mudofaa universiteti',
      'Harbiy xavfsizlik va mudofaa universiteti Harbiy tibbiyot instituti',
      'Harbiy xavfsizlik va mudofaa universiteti Axborot-kommunikatsiya texnologiyalari va harbiy aloqa instituti',
      'O‘zbekiston Respublikasi Ichki ishlar vazirligi akademiyasi',
      'Toshkent arxitektura-qurilish universiteti huzuridagi Integratsiyalashgan oliy maktab',
      'Toshkent texnologiyalar universiteti',
      'University of Management and Future Technologies',
    ],
  },
  {
    hudud: 'Toshkent viloyati',
    ott: [
      'Abu Rayhon Beruniy universiteti',
      'Angren universiteti',
      'Aniq va ijtimoiy fanlar universiteti',
      'Astraxan davlat texnika universitetining Toshkent viloyatidagi filiali',
      'Belarus–O‘zbekiston qo‘shma tarmoqlararo amaliy texnik kvalifikatsiyalar instituti',
      'Chirchiq davlat pedagogika universiteti',
      'Harbiy xavfsizlik va mudofaa universiteti Quruqlikdagi qo‘shinlar instituti',
      'Farmatsevtika texnik universiteti',
      'Impuls tibbiyot instituti Chirchiq kampusi',
      'Ipak yo‘li innovatsiyalar universiteti',
      'Jamoat xavfsizligi universiteti',
      'M.Auezov nomidagi Janubiy Qozog‘iston universitetining Chirchiq filiali',
      'MISiS milliy texnologik tadqiqotlar universitetining Olmaliq filiali',
      'Olmaliq davlat texnika instituti',
      'O‘zbekiston davlat jahon tillari universiteti Angren fakulteti',
      'O‘zbekiston davlat jismoniy tarbiya va sport universiteti',
      'Toshkent axborot texnologiyalari universiteti Nurafshon filiali',
      'Toshkent davlat agrar universiteti',
      'Toshkent davlat tibbiyot universiteti Chirchiq filiali',
      'Toshkent iqtisodiyot va pedagogika universiteti',
      'Xalqaro qishloq xo‘jaligi universiteti',
      '“Cyber University” davlat universiteti',
    ],
  },
  {
    hudud: 'Andijon viloyati',
    ott: [
      'Andijon davlat chet tillari instituti',
      'Andijon davlat pedagogika instituti',
      'Andijon davlat texnika instituti',
      'Andijon davlat tibbiyot instituti',
      'Andijon davlat universiteti',
      'Andijon qishloq xo‘jaligi va agrotexnologiyalar instituti',
      'O‘zbekistondagi Sharda universiteti',
      'Qo‘qon universiteti Andijon filiali',
      'Tashkent International University Andijon kampusi',
      'Toshkent davlat iqtisodiyot universiteti Andijon fakulteti',
      'Turon universiteti Andijon kampusi',
      'University of Economics and Pedagogy',
      'Varsovia biznes va amaliy fanlar universiteti Andijon filiali',
    ],
  },
  {
    hudud: 'Buxoro viloyati',
    ott: [
      'Abu Ali ibn Sino nomidagi Buxoro davlat tibbiyot instituti',
      'Acharya universiteti',
      'Buxoro davlat pedagogika instituti',
      'Buxoro davlat texnika universiteti',
      'Buxoro davlat universiteti',
      'Buxoro innovatsion ta’lim va tibbiyot universiteti',
      'Buxoro innovatsiyalar universiteti',
      'Buxoro xalqaro universiteti',
      'Mir Arab oliy madrasasi',
      'Osiyo xalqaro universiteti',
      'Zarmed universiteti Buxoro kampusi',
    ],
  },
  {
    hudud: 'Farg‘ona viloyati',
    ott: [
      'Central Asian Medical University',
      'Farg‘ona davlat texnika universiteti',
      'Farg‘ona davlat universiteti',
      'Farg‘ona jamoat salomatligi tibbiyot instituti',
      'Farg‘ona shahridagi Koreya xalqaro universiteti',
      'Oziq-ovqat texnologiyasi va muhandisligi xalqaro instituti',
      'O‘zbekiston davlat jismoniy tarbiya va sport universiteti Farg‘ona filiali',
      'O‘zbekiston davlat san’at va madaniyat institutining Farg‘ona mintaqaviy filiali',
      'Qo‘qon davlat universiteti',
      'Qo‘qon universiteti',
      'Riga Nordic University Farg‘ona filiali',
    ],
  },
  {
    hudud: 'Jizzax viloyati',
    ott: [
      'Jizzax davlat pedagogika universiteti',
      'Jizzax politexnika instituti',
      'Mirzo Ulug‘bek nomidagi O‘zbekiston Milliy universiteti Jizzax filiali',
      'Qozon (Volgabo‘yi) federal universiteti Jizzax filiali',
      'Sambhram universiteti',
    ],
  },
  {
    hudud: 'Namangan viloyati',
    ott: [
      'Impuls tibbiyot instituti',
      'Is’hoqxon Ibrat nomidagi Namangan davlat chet tillari instituti',
      'Namangan davlat pedagogika instituti',
      'Namangan davlat texnika universiteti',
      'Namangan davlat universiteti',
      'Namangan xalqaro universiteti',
      'Toshkent iqtisodiyot va texnologiyalar universiteti Namangan bo‘linmasi',
      'Toshkent kimyo xalqaro universiteti Namangan filiali',
      'Turan International University',
      'University of Business and Science',
    ],
  },
  {
    hudud: 'Navoiy viloyati',
    ott: [
      'Navoiy davlat konchilik va texnologiyalar universiteti',
      'Navoiy davlat universiteti',
      'Navoiy innovatsiyalar universiteti',
      'Profi University Navoiy filiali',
      'Toshkent axborot texnologiyalari universiteti Zarafshon fakulteti',
    ],
  },
  {
    hudud: 'Qashqadaryo viloyati',
    ott: [
      'Harbiy xavfsizlik va mudofaa universiteti Harbiy aviatsiya instituti',
      'Abu Rayhon Beruniy universiteti Qarshi kampusi',
      'Axborot texnologiyalari va menejment universiteti',
      'Iqtisodiyot va pedagogika universiteti',
      'Osiyo texnologiyalar universiteti',
      'Qarshi davlat texnika universiteti',
      'Qarshi davlat texnika universiteti Shahrisabz oziq-ovqat muhandisligi fakulteti',
      'Qarshi davlat universiteti',
      'Qarshi xalqaro tibbiyot va stomatologiya oliy maktabi',
      'Qarshi xalqaro universiteti',
      'Shahrisabz davlat pedagogika instituti',
      'Turon universiteti',
      'Xalqaro innovatsion universitet',
    ],
  },
  {
    hudud: 'Samarqand viloyati',
    ott: [
      'Abu Rayhon Beruniy universiteti Samarqand kampusi',
      'Hadis ilmi maktabi',
      'International School of Finance Technology and Science Samarqand filiali',
      'Iqtisodiyot va pedagogika universiteti Samarqand kampusi',
      'Kattaqo‘rg‘on davlat pedagogika instituti',
      'Samarqand agroinnovatsiyalar va tadqiqotlar instituti',
      'Samarqand davlat chet tillar instituti',
      'Samarqand davlat pedagogika instituti',
      'Samarqand davlat texnika universiteti',
      'Samarqand davlat tibbiyot universiteti',
      'Samarqand davlat universitetining Agrobiotexnologiyalar va oziq-ovqat xavfsizligi instituti',
      'Samarqand davlat veterinariya meditsinasi, chorvachilik va biotexnologiyalar universiteti',
      'Samarqand iqtisodiyot va servis instituti',
      'Samarqand xalqaro texnologiya universiteti',
      'Sharof Rashidov nomidagi Samarqand davlat universiteti',
      'Sharof Rashidov nomidagi Samarqand davlat universitetining Urgut filiali',
      'Toshkent axborot texnologiyalari universiteti Samarqand filiali',
      'Toshkent davlat iqtisodiyot universiteti Samarqand filiali',
      'Toshkent kimyo xalqaro universiteti Samarqand filiali',
      'Zarmed universiteti Samarqand kampusi',
      '“Ipak yo‘li” turizm va madaniy meros xalqaro universiteti',
    ],
  },
  {
    hudud: 'Sirdaryo viloyati',
    ott: ['Guliston davlat pedagogika instituti', 'Guliston davlat universiteti', 'Toshkent kimyo-texnologiya instituti Yangiyer filiali'],
  },
  {
    hudud: 'Surxondaryo viloyati',
    ott: [
      'Denov tadbirkorlik va pedagogika instituti',
      'Imom Termiziy nomidagi islom instituti',
      'Navoiy innovatsiyalar universiteti Surxondaryo kampusi',
      'Termiz davlat muhandislik va agrotexnologiyalar universiteti',
      'Termiz davlat pedagogika instituti',
      'Termiz davlat universiteti',
      'Termiz iqtisodiyot va servis universiteti',
      'Toshkent davlat tibbiyot universiteti Termiz filiali',
    ],
  },
  {
    hudud: 'Xorazm viloyati',
    ott: [
      'Abu Rayhon Beruniy nomidagi Urganch davlat universiteti',
      'Lyaoning pedagogika universitetining Xiva shahridagi filiali',
      'Ma’mun universiteti',
      'Osiyo xalqaro universiteti Xorazm filiali',
      'O‘zbekiston davlat xoreografiya akademiyasi Urganch filiali',
      'Toshkent axborot texnologiyalari universiteti Urganch filiali',
      'Urganch davlat pedagogika instituti',
      'Urganch davlat tibbiyot instituti',
      'Urganch innovatsion universiteti',
      'Urganch RANCH texnologiya universiteti',
      'Urganch shahridagi xalqaro Binary universiteti',
    ],
  },
  {
    hudud: 'Qoraqalpog‘iston Respublikasi',
    ott: [
      'Ajiniyoz nomidagi Nukus davlat pedagogika instituti',
      'Berdaq nomidagi Qoraqalpoq davlat universiteti',
      'Nukus davlat texnika universiteti',
      'O‘zbekiston davlat jismoniy tarbiya va sport universiteti Nukus filiali',
      'O‘zbekiston davlat konservatoriyasi Nukus filiali',
      'O‘zbekiston davlat san’at va madaniyat instituti Nukus filiali',
      'Qoraqalpog‘iston qishloq xo‘jaligi va agrotexnologiyalar instituti',
      'Qoraqalpog‘iston tibbiyot instituti',
      'Samarqand davlat veterinariya meditsinasi, chorvachilik va biotexnologiyalar universiteti Nukus filiali',
      'Toshkent davlat iqtisodiyot universiteti To‘rtko‘l fakulteti',
      'University of Innovation Technologies',
      'Urganch RANCH texnologiya universiteti Nukus kampusi',
    ],
  },
  // hududi manbalarda aniq ko‘rsatilmagan yoki har xil ko‘rsatilgan tashkilotlar
  {
    hudud: 'Boshqa oliy ta’lim tashkilotlari',
    ott: ['An’anaviy san’at oliy maktabi', 'Renaissance University', 'Sharq University', 'Turkiston yangi innovatsiyalar universiteti'],
  },
]

/**
 * Boshqa nomlari: avvalgi nomi va odamlar yozadigan qisqartma. Ro‘yxatda ko‘rinmaydi, qidiruvda va qo‘lda yozilgan nomni
 * aniqlashda ishlatiladi (lib/joy-nomi.ts). Kalit — yuqoridagi ro‘yxatdagi nomning o‘zi.
 */
export const OTT_BOSHQA_NOMI: Record<string, string[]> = {
  'O‘zbekiston Respublikasi Harbiy xavfsizlik va mudofaa universiteti': ['Harbiy xavfsizlik va mudofaa universiteti', 'Qurolli Kuchlar akademiyasi', 'O‘zbekiston Respublikasi Qurolli Kuchlar akademiyasi', 'Harbiy akademiya', 'Mudofaa universiteti', 'Mudofaa vazirligi akademiyasi'],
  'Harbiy xavfsizlik va mudofaa universiteti Harbiy tibbiyot instituti': ['Harbiy tibbiyot instituti', 'Harbiy tibbiyot akademiyasi', 'Qurolli Kuchlar Harbiy tibbiyot akademiyasi'],
  'Harbiy xavfsizlik va mudofaa universiteti Axborot-kommunikatsiya texnologiyalari va harbiy aloqa instituti': ['Axborot-kommunikatsiya texnologiyalari va aloqa harbiy instituti', 'Harbiy aloqa instituti'],
  'Harbiy xavfsizlik va mudofaa universiteti Quruqlikdagi qo‘shinlar instituti': ['Quruqlikdagi qo‘shinlar instituti', 'Chirchiq oliy tank qo‘mondonlik-muhandislik bilim yurti', 'Chirchiq tank bilim yurti'],
  'Harbiy xavfsizlik va mudofaa universiteti Harbiy aviatsiya instituti': ['Harbiy aviatsiya instituti', 'O‘zbekiston oliy harbiy aviatsiya bilim yurti', 'Qarshi harbiy aviatsiya bilim yurti'],
  'O‘zbekiston Respublikasi Ichki ishlar vazirligi akademiyasi': ['Ichki ishlar vazirligi akademiyasi', 'Ichki ishlar akademiyasi', 'IIV akademiyasi', 'IIV'],
  'O‘zbekiston Respublikasi Favqulodda vaziyatlar vazirligi akademiyasi': ['Favqulodda vaziyatlar vazirligi akademiyasi', 'FVV akademiyasi', 'FVV', 'Yong‘in xavfsizligi instituti'],
  'Davlat xavfsizlik xizmati akademiyasi': ['DXX akademiyasi', 'DXX'],
  'Bojxona instituti': ['Bojxona qo‘mitasi Bojxona instituti', 'Davlat bojxona qo‘mitasi Bojxona instituti'],
  'Jamoat xavfsizligi universiteti': ['Milliy gvardiya Jamoat xavfsizligi universiteti', 'Milliy gvardiya universiteti', 'Milliy gvardiya harbiy-texnik instituti'],
}
