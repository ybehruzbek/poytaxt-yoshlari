/**
 * “Yetakchilik maktabi”: Toshkent shahridagi ta'lim muassasalarida yoshlar yetakchisi bo'lgan yoki Ittifoqning
 * shahar va mahalliy Kengashlarida ishlagan, keyin yuksalgan kishilar. Ma'lumot o'zgarsa, shu kishining `holat`i ham yangilanadi.
 */
export type Soha = 'ilm' | 'talim' | 'boshqaruv' | 'jamoat' | 'biznes'
export const SOHA: Record<Soha, string> = {
  ilm: 'Ilm-fan',
  talim: 'Ta’lim boshqaruvi',
  boshqaruv: 'Davlat boshqaruvi',
  jamoat: 'Jamoat tashkilotlari',
  biznes: 'Tadbirkorlik',
}

/** Faoliyat yo'lida faqat ishlagan joylari turadi; ilmiy daraja va mukofot o'z bo'limida */
export type Tur = 'yetakchi' | 'ittifoq' | 'lavozim'
export const TUR: Record<Tur, string> = {
  yetakchi: 'Yetakchilik',
  ittifoq: 'Yoshlar tashkiloti',
  lavozim: 'Lavozim',
}

/** Ijtimoiy tarmoqlar, ko'rsatiladigan tartibda */
export const TARMOQ = {
  telegram: 'Telegram',
  instagram: 'Instagram',
  facebook: 'Facebook',
  linkedin: 'LinkedIn',
  youtube: 'YouTube',
}
export type Tarmoq = keyof typeof TARMOQ

export type Qadam = {
  yil: string
  tur: Tur
  t: string
  d?: string
  /** shu davrda shu muassasadagi boshqa lavozimlari: asosiy qator ostida kichik ro'yxat (yetakchilik doim asosiy qatorda) */
  birga?: { yil?: string; t: string }[]
}
export type Shaxs = {
  slug: string
  /** shu kishi ma'lumoti oxirgi yangilangan oy, 'YYYY-MM'. Profil o'zgarsa, shu ham yangilanadi */
  holat: string
  name: string
  ayol?: boolean
  soha: Soha
  otm: string
  davr: string
  hozir: string
  daraja: string
  /** kartadagi birinchi nuqta boshqacha bo'lsa (OTT yetakchisi emas, yoshlar tashkiloti xodimi sifatida boshlagan) */
  bosh?: { t: string; d: string }
  /** `hozir` hozirgi lavozim bo'lmasa — izohi */
  hozirIzoh?: string
  /** ixtiyoriy: faqat yili va joyi (kun va oy yozilmaydi) */
  tugilgan?: string
  malumot?: string
  yol: Qadam[]
  /** Toshkent shahar Kengashi raisi bo'lgan yillari */
  rais?: string
  img?: string
  /** Quyidagi to'rt bo'lim hammada bir xil nom va tartibda chiqadi, bo'shi ko'rsatilmaydi */
  natija: string[]
  /** himoya qilingan daraja va berilgan unvonlar (davom etayotgan tadqiqot — `jamoat`da) */
  ilmiy: { yil?: string; t: string; d?: string }[]
  /** orden va medal → davlat stipendiyasi → ko'krak nishoni → esdalik nishoni → tanlov va stipendiyalar; talabalik davridagisi ham yoziladi */
  mukofot: string[]
  /** ilmiy tadqiqot, malaka oshirish, jamoatchilik faoliyati */
  jamoat: string[]
  /** faqat o'zi bergan yoki tavsifida lavozimi yozilgan ochiq sahifalar (adashlar ko'p — taxminan qo'yilmaydi) */
  tarmoq?: Partial<Record<Tarmoq, string>>
}

const OYLAR = 'yanvar fevral mart aprel may iyun iyul avgust sentabr oktabr noyabr dekabr'.split(
  ' ',
)
/** '2026-12' → '2026-yil dekabr' */
export const holatMatni = (h: string) => {
  const [yil, oy] = h.split('-')
  return `${yil}-yil ${OYLAR[Number(oy) - 1]}`
}

export const SHAXSLAR: Shaxs[] = [
  {
    slug: 'jumaboyev-akmal',
    holat: '2026-12',
    rais: '2016–2017, 2018–2019',
    name: 'Jumaboyev Akmal Muradovich',
    img: '/img/maktab/jumaboyev-akmal-3.webp',
    soha: 'boshqaruv',
    otm: 'Toshkent avtomobil-yo‘llar instituti',
    davr: '2011–2015',
    hozir: 'Toshkent shahri Yakkasaroy tumani hokimi',
    tugilgan: '1987-yil, Toshkent viloyati Parkent tumani',
    malumot: 'Oliy: Toshkent avtomobil-yo‘llar instituti (2011-yil), magistratura (2013-yil)',
    daraja: 'Iqtisodiyot fanlari bo‘yicha falsafa doktori (PhD)',
    yol: [
      {
        yil: '2011–2015',
        tur: 'yetakchi',
        t: 'Yoshlar tashkilotining boshlang‘ich tashkiloti yoshlar yetakchisi',
        d: 'Toshkent avtomobil-yo‘llar instituti',
        birga: [
          { yil: '2013–2015', t: 'Avtomobillar texnik ekspluatatsiyasi kafedrasi assistenti' },
        ],
      },
      {
        yil: '2015–2016',
        tur: 'ittifoq',
        t: 'Toshkent shahar Kengashi raisining o‘rinbosari',
        d: '“Kamolot” yoshlar ijtimoiy harakati',
      },
      {
        yil: '2016–2017',
        tur: 'ittifoq',
        t: 'Toshkent shahar Kengashi raisi',
        d: '“Kamolot” yoshlar ijtimoiy harakati',
      },
      {
        yil: '2017–2018',
        tur: 'ittifoq',
        t: 'Toshkent shahar Kengashi raisining birinchi o‘rinbosari',
        d: 'O‘zbekiston yoshlar ittifoqi',
      },
      {
        yil: '2018–2019',
        tur: 'ittifoq',
        t: 'Toshkent shahar hududiy Kengashi raisi vazifasini bajaruvchi',
        d: 'O‘zbekiston yoshlar ittifoqi',
      },
      {
        yil: '2019–2020',
        tur: 'ittifoq',
        t: 'Markaziy Kengash raisining birinchi o‘rinbosari',
        d: 'O‘zbekiston yoshlar ittifoqi',
      },
      {
        yil: '2020–2021',
        tur: 'ittifoq',
        t: 'Markaziy Kengash raisi',
        d: 'O‘zbekiston yoshlar ittifoqi',
      },
      {
        yil: '2021–2026',
        tur: 'lavozim',
        t: 'Sergeli tumani hokimining moliya-iqtisodiyot va kambag‘allikni qisqartirish masalalari bo‘yicha birinchi o‘rinbosari',
        d: 'Toshkent shahri',
      },
      {
        yil: '2026',
        tur: 'lavozim',
        t: 'Yakkasaroy tumani hokimi',
        d: '15-oktabrdan hozirgi kunga qadar',
      },
    ],
    natija: [],
    ilmiy: [
      {
        yil: '2022',
        t: 'Iqtisodiyot fanlari bo‘yicha falsafa doktori (PhD) ilmiy darajasi',
        d: 'Mavzusi: “Yoshlar tashkilotlarini moliyalashtirish mexanizmlarini takomillashtirish”, Toshkent davlat iqtisodiyot universiteti',
      },
    ],
    mukofot: [
      '“O‘zbekiston belgisi” ko‘krak nishoni.',
      '“O‘zbekiston Respublikasi mustaqilligining 35 yilligi” esdalik nishoni (2026-yil).',
      '“O‘zbekiston Konstitutsiyasining 30 yilligi” esdalik nishoni (2022-yil).',
      '“O‘zbekiston Respublikasi mustaqilligining 30 yilligi” esdalik nishoni (2021-yil).',
    ],
    jamoat: ['Xalq deputatlari Mirzo Ulug‘bek tumani Kengashi deputati bo‘lgan.'],
    tarmoq: { telegram: 'https://t.me/akmal_jumaboyev' },
  },
  {
    slug: 'rahimova-durdona',
    holat: '2026-12',
    rais: '2019–2020',
    name: 'Rahimova Durdona Shukurullayevna',
    ayol: true,
    img: '/img/maktab/rahimova-durdona.webp',
    soha: 'boshqaruv',
    otm: 'Jizzax davlat pedagogika instituti',
    davr: '2012–2020',
    bosh: {
      t: 'Yoshlar tashkilotida, 2012–2020',
      d: 'Jizzax viloyati Kengashidan Toshkent shahar Kengashigacha',
    },
    hozir:
      'Toshkent shahar hokimining yoshlar siyosati, ijtimoiy rivojlantirish va ma’naviy-ma’rifiy ishlar bo‘yicha o‘rinbosari',
    tugilgan: '1989-yil, Toshkent shahri',
    malumot:
      'Oliy: Jizzax davlat pedagogika instituti, tarix (2013-yil), Toshkent davlat iqtisodiyot universiteti magistraturasi, iqtisodiyot (2024-yil)',
    daraja: '',
    yol: [
      {
        yil: '2012–2013',
        tur: 'ittifoq',
        t: 'Iqtidorli yoshlar va yosh olimlar bilan ishlash bo‘limi mudiri',
        d: '“Kamolot” yoshlar ijtimoiy harakati Jizzax viloyati Kengashi',
      },
      {
        yil: '2013–2017',
        tur: 'ittifoq',
        t: '“Kamalak” bolalar tashkiloti bosh mutaxassisi',
        d: '“Kamolot” yoshlar ijtimoiy harakati Markaziy Kengashi',
      },
      {
        yil: '2017–2019',
        tur: 'ittifoq',
        t: '“Kamalak” bolalar tashkiloti bo‘limi mudiri',
        d: 'O‘zbekiston yoshlar ittifoqi Markaziy Kengashi',
      },
      {
        yil: '2019',
        tur: 'ittifoq',
        t: 'Boshlang‘ich tashkilot yetakchilari bilan ishlash bo‘limi boshlig‘i',
        d: 'O‘zbekiston yoshlar ittifoqi Markaziy Kengashi',
      },
      {
        yil: '2019–2020',
        tur: 'ittifoq',
        t: 'Toshkent shahar Kengashi raisi',
        d: 'O‘zbekiston yoshlar ittifoqi',
      },
      {
        yil: '2020–2023',
        tur: 'lavozim',
        t: 'Toshkent shahar hokimining yoshlar siyosati, ijtimoiy rivojlantirish va ma’naviy-ma’rifiy ishlar bo‘yicha o‘rinbosari',
        d: 'Toshkent shahar hokimligi',
      },
      {
        yil: '2023–2024',
        tur: 'lavozim',
        t: 'Yoshlar siyosati va sport vazirining o‘rinbosari',
        d: 'O‘zbekiston Respublikasi Yoshlar siyosati va sport vazirligi',
      },
      {
        yil: '2024',
        tur: 'lavozim',
        t: 'Toshkent shahar hokimining yoshlar siyosati, ijtimoiy rivojlantirish va ma’naviy-ma’rifiy ishlar bo‘yicha o‘rinbosari',
        d: 'Toshkent shahar hokimligi, aprel oyidan hozirgi kunga qadar',
      },
    ],
    natija: [
      'Poytaxtda “Toshkent bitiruvchi va talaba-yoshlar”, “Milliy Toshkent”, “Toshkent yoshlarni sevadi” va “Biznesga birinchi qadam” loyihalari amalga oshirilgan.',
      '“Toshkent kubogi” uchun “Quvnoqlar va zukkolar” ko‘rik-tanlovi tashkil etilgan.',
      'Yuz minglab yoshlarga zamonaviy kasblar va xorijiy tillarni o‘rganish hamda ish bilan ta’minlanishda ko‘mak ko‘rsatilgan.',
      'Poytaxt tajribasi sifatida 1000 nafar ishsiz qiz zamonaviy SMM kurslarida o‘qitilgan va daromadli bo‘lishiga ko‘maklashilgan.',
      'Maktab o‘quvchilari ikkita kasb va bitta tilni o‘rganishi uchun 12 ta tumanda bittadan zamonaviy xona tashkil etilgan.',
      'Maktabgacha va maktab ta’limi muassasalari qayta xatlovdan o‘tkazilib, ta’mirtalab 20 dan ziyod muassasa investitsiya dasturiga kiritilgan.',
      'Ta’lim muassasalarida sog‘lom ovqatlanishni tashkil etish bo‘yicha Qozon shahri tajribasi o‘rganilib, poytaxtda bosqichma-bosqich joriy etilmoqda.',
    ],
    ilmiy: [],
    mukofot: [
      '“Do‘stlik” ordeni (2021-yil).',
      '“O‘zbekiston belgisi” ko‘krak nishoni (2025-yil).',
      '“O‘zbekiston Respublikasi mustaqilligining 35 yilligi” esdalik nishoni (2026-yil).',
      '“O‘zbekiston Konstitutsiyasining 30 yilligi” esdalik nishoni (2022-yil).',
      '“O‘zbekiston Respublikasi mustaqilligining 30 yilligi” esdalik nishoni (2021-yil).',
    ],
    jamoat: [],
    tarmoq: {
      telegram: 'https://t.me/durdonarakhimova',
      instagram: 'https://www.instagram.com/durdonarakhimova/',
    },
  },
  {
    slug: 'shukurov-elbek',
    holat: '2026-12',
    rais: '2013–2015, 2017–2018',
    name: 'Shukurov Elbek Habibullayevich',
    img: '/img/maktab/shukurov-elbek.webp',
    soha: 'boshqaruv',
    otm: 'Toshkent davlat agrar universiteti',
    davr: '2005–2018',
    bosh: {
      t: 'Yoshlar tashkilotida, 2005-yildan',
      d: 'Toshkent shahar Kengashi raisi lavozimigacha',
    },
    hozir: 'Toshkent shahri Sergeli tumani hokimi (2020–2025)',
    hozirIzoh: 'Oxirgi e’lon qilingan lavozimi',
    tugilgan: '1988-yil, Toshkent shahri',
    malumot: 'Oliy: Toshkent davlat agrar universiteti (2009-yil)',
    daraja: '',
    yol: [
      { yil: '2005', tur: 'ittifoq', t: 'Yoshlar tashkilotida faoliyatini boshlagan' },
      {
        yil: '2013–2015',
        tur: 'ittifoq',
        t: 'Toshkent shahar Kengashi raisi',
        d: '“Kamolot” yoshlar ijtimoiy harakati',
      },
      {
        yil: '2017–2018',
        tur: 'ittifoq',
        t: 'Toshkent shahar Kengashi raisi',
        d: 'O‘zbekiston yoshlar ittifoqi',
      },
      {
        yil: '2018–2020',
        tur: 'lavozim',
        t: 'Toshkent shahar hokimining yoshlar siyosati, ijtimoiy rivojlantirish va ma’naviy-ma’rifiy ishlar bo‘yicha o‘rinbosari',
      },
      {
        yil: '2020',
        tur: 'lavozim',
        t: 'Jismoniy tarbiya va sport vazirining o‘rinbosari',
        d: 'Fevral–avgust',
      },
      { yil: '2020–2025', tur: 'lavozim', t: 'Sergeli tumani hokimi', d: 'Toshkent shahri' },
    ],
    natija: [],
    ilmiy: [],
    mukofot: ['“Sport a’lochisi” ko‘krak nishoni (2025-yil).'],
    jamoat: [
      'Davlat fuqarolik xizmati samaradorligini oshirish mavzusida falsafa doktorligi (PhD) tadqiqoti ro‘yxatdan o‘tgan (2023-yil).',
      'Oliy Majlis Qonunchilik palatasi deputati bo‘lgan.',
      'O‘zbekiston Liberal-demokratik partiyasi raisining yoshlar masalalari bo‘yicha o‘rinbosari bo‘lgan.',
    ],
    tarmoq: { facebook: 'https://www.facebook.com/elbekshukurovofficialpage/' },
  },
  {
    slug: 'abidov-xasanxodja',
    holat: '2026-12',
    name: 'Abidov Xasanxodja Alisherovich',
    img: '/img/maktab/abidov-xasanxodja-2.webp',
    soha: 'ilm',
    otm: 'Toshkent pediatriya tibbiyot instituti',
    davr: '2019–2025',
    hozir:
      'Toshkent davlat tibbiyot universiteti rektorining transformatsiya masalalari bo‘yicha maslahatchisi, Transformatsiya ofisi direktori',
    tugilgan: '1994-yil, Toshkent shahri',
    malumot: 'Oliy: Toshkent pediatriya tibbiyot instituti (2018-yil), magistratura (2021-yil)',
    daraja: 'Tibbiyot fanlari doktori (DSc), dotsent',
    yol: [
      { yil: '2017–2018', tur: 'lavozim', t: 'Kompaniya vakili', d: '“Nutrimed” MChJ' },
      {
        yil: '2018',
        tur: 'lavozim',
        t: 'Umumiy amaliyot shifokori',
        d: '19-sonli oilaviy poliklinika',
      },
      {
        yil: '2019–2025',
        tur: 'yetakchi',
        t: 'O‘zbekiston yoshlar ittifoqining boshlang‘ich tashkiloti yoshlar yetakchisi, rektorning yoshlar masalalari bo‘yicha maslahatchisi',
        d: 'Toshkent pediatriya tibbiyot instituti',
        birga: [
          {
            yil: '2018–2025',
            t: 'Rektorning axborot siyosati masalalari bo‘yicha maslahatchisi, Matbuot xizmati rahbari',
          },
          {
            yil: '2021–2024',
            t: 'Teri-tanosil kasalliklari, bolalar teri-tanosil kasalliklari va OITS kafedrasi o‘rindosh assistenti',
          },
          {
            yil: '2024–2025',
            t: 'Teri-tanosil kasalliklari, bolalar teri-tanosil kasalliklari va OITS kafedrasi o‘rindosh dotsenti',
          },
          { yil: '2025', t: 'Registrator ofisi direktori' },
        ],
      },
      {
        yil: '2025',
        tur: 'lavozim',
        t: 'Rektorning axborot siyosati masalalari bo‘yicha maslahatchisi, Rektorat tashkiliy xizmati rahbari',
        d: 'Toshkent davlat tibbiyot universiteti, iyul oyidan hozirgi kunga qadar',
        birga: [
          { t: 'Dermatovenerologiya, bolalar dermatovenerologiyasi kafedrasi o‘rindosh dotsenti' },
        ],
      },
      {
        yil: '2026',
        tur: 'lavozim',
        t: 'Rektorning transformatsiya masalalari bo‘yicha maslahatchisi, Transformatsiya ofisi direktori',
        d: 'Toshkent davlat tibbiyot universiteti, 7-oktabrdan hozirgi kunga qadar',
      },
    ],
    natija: [
      '“Tashabbusli budjet” loyihasida 1,2 mlrd so‘mlik taklifi g‘olib bo‘lib, institut sport zali va futbol maydonini ta’mirlash boshlangan.',
      'Ilmiy rahbarligida talabalar xalqaro fan olimpiadalarida 1 ta oltin, 1 ta kumush va 3 ta bronza medalini qo‘lga kiritgan.',
      'Talabalaridan biri davlat stipendiyasiga sazovor bo‘lgan.',
    ],
    ilmiy: [
      {
        yil: '2023',
        t: 'Tibbiyot fanlari bo‘yicha falsafa doktori (PhD) ilmiy darajasi',
        d: 'Mavzusi: “Bolalarda atopik dermatitda D vitaminining miqdori va immunologik omillarni o‘rganish asosida kompleks davolashni takomillashtirish”',
      },
      {
        yil: '2026',
        t: 'Tibbiyot fanlari doktori (DSc) ilmiy darajasi',
        d: 'Mavzusi: “Bolalarda atopik dermatitning klinik, immunologik va immunogenetik mexanizmlarini o‘rganish asosida kompleks terapiyasini maqbullashtirish”',
      },
      { t: 'Dotsent ilmiy unvoni' },
    ],
    mukofot: [
      'O‘zbekiston Respublikasi Prezidentining davlat stipendiyasi (2021-yil).',
      'Ibn Sino nomidagi davlat stipendiyasi (2017-yil).',
      '“Mehr-saxovat” ko‘krak nishoni (2020-yil).',
      '“Pediatriya” fani bo‘yicha Respublika olimpiadasi g‘olibi, 1-o‘rin (2017-yil).',
      'O‘zbekiston vrachlar assotsiatsiyasi stipendiyasi (2015-yil).',
      'Professor O. T. Oqilov nomidagi stipendiya (2012-yil).',
    ],
    jamoat: [
      '2021-yilda O‘zbekiston Respublikasi Prezidenti huzuridagi Davlat boshqaruvi akademiyasida “Kelajak liderlari”, “Davlat boshqaruvi asoslari”, “Inson resurslarini boshqarish” va “Davlat boshqaruvida zamonaviy texnologiyalar” malaka oshirish kurslarini tamomlagan.',
      'Dermatologiya yo‘nalishida Ostona tibbiyot universitetida (2021-yil), Italiyaning Santo Stefano reabilitatsiya institutida (2024-yil), Koreyaning Degu Xani universitetida (2025-yil) va masofaviy shaklda Garvard universiteti tibbiyot maktabida (2025-yil) malaka oshirgan.',
      'Sankt-Peterburg davlat universiteti, Belarus davlat tibbiyot universiteti (2023-yil) va Pekin xalqaro fanlar universitetidagi (2024-yil) oliy ta’lim bo‘yicha xalqaro seminarlar ishtirokchisi.',
      'Avstriya va Italiyadagi tibbiyot markazlarida malaka oshirish uchun ikkita xalqaro grant sohibi (2024-yil).',
      '180 dan ortiq ilmiy va ommabop ish hamda 2 ta EHM dasturi muallifi, maqolalari “European Journal of Pediatric Dermatology” va “Folia Microbiologica” kabi xalqaro jurnallarda chop etilgan.',
      'Oliy Majlis Qonunchilik palatasi huzuridagi Yoshlar parlamenti a’zosi bo‘lgan (2020–2024-yillar).',
      'Xalqaro dermatoskopiya assotsiatsiyasi a’zosi.',
    ],
    tarmoq: {
      telegram: 'https://t.me/khasanabidov',
      instagram: 'https://www.instagram.com/khasanabidov/',
      facebook: 'https://www.facebook.com/kabidov',
      linkedin: 'https://www.linkedin.com/in/khasankhodja-abidov-b252946b/',
    },
  },
  {
    slug: 'boymurodov-shohrux',
    holat: '2026-12',
    name: 'Boymurodov Shohrux Maxmudovich',
    img: '/img/maktab/boymurodov-shohrux.webp',
    soha: 'talim',
    otm: 'Toshkent davlat iqtisodiyot universiteti',
    davr: '2021–2025',
    hozir: 'Toshkent davlat iqtisodiyot universiteti departamenti rahbari',
    daraja: 'Iqtisodiyot fanlari bo‘yicha falsafa doktori (PhD)',
    yol: [
      {
        yil: '2021–2025',
        tur: 'yetakchi',
        t: 'O‘zbekiston yoshlar ittifoqining boshlang‘ich tashkiloti yoshlar yetakchisi',
        d: 'Toshkent davlat iqtisodiyot universiteti',
        birga: [
          {
            yil: '2021',
            t: 'Makroiqtisodiy tahlil va prognozlashtirish kafedrasi assistenti, tayanch doktorant',
          },
        ],
      },
      {
        yil: '2026',
        tur: 'lavozim',
        t: 'Yoshlar masalalari va ma’naviy-ma’rifiy ishlar departamenti rahbari',
        d: 'Toshkent davlat iqtisodiyot universiteti, yanvardan hozirgi kunga qadar',
      },
    ],
    natija: [
      'Kam ta’minlangan, yetim, nogironligi bo‘lgan va ijtimoiy faol 300 nafardan ortiq talaba jami 1 mlrd 300 mln so‘mlik moddiy yordam bilan qo‘llab-quvvatlangan.',
      'Universitetda 12 ta klub va 6 ta sport turi bo‘yicha terma jamoalar tashkil etilgan.',
      '120 ta tanlov va loyiha o‘tkazilib, ularga 10 000 nafardan ortiq talaba jalb qilingan.',
      'MDH mamlakatlari yosh olimlarining birinchi kongressi bosh tashkilotchisi bo‘lgan.',
    ],
    ilmiy: [
      {
        yil: '2023',
        t: 'Iqtisodiyot fanlari bo‘yicha falsafa doktori (PhD) ilmiy darajasi',
        d: 'Mavzusi: “Elektron savdolarni rivojlantirish orqali mamlakat iqtisodiyoti raqobatbardoshligini oshirish istiqbollari”',
      },
    ],
    mukofot: [
      '“O‘zbekiston belgisi” ko‘krak nishoni.',
      '“TDIUning 90 yilligi” ko‘krak nishoni.',
      '“Islohotlar bilimdoni” respublika ko‘rik-tanlovi g‘olibi.',
    ],
    jamoat: [],
  },
  {
    slug: 'hamidov-abdujalil',
    holat: '2026-12',
    name: 'Hamidov Abdujalil Shavkatbek o‘g‘li',
    img: '/img/maktab/hamidov-abdujalil.webp',
    soha: 'boshqaruv',
    otm: '',
    davr: '2017–2022',
    bosh: { t: 'Yoshlar tashkilotida, 2017–2022', d: 'Olmazor tuman mahalliy Kengashi raisi' },
    hozir:
      'Toshkent shahri Olmazor tumani hokimining yoshlar siyosati, ijtimoiy rivojlantirish va ma’naviy-ma’rifiy ishlar bo‘yicha o‘rinbosari',
    daraja: '',
    yol: [
      {
        yil: '2017–2022',
        tur: 'ittifoq',
        t: 'Toshkent shahar hududiy Kengashi tizimida turli lavozimlar',
        d: 'O‘zbekiston yoshlar ittifoqi',
      },
      {
        yil: '…–2020',
        tur: 'ittifoq',
        t: 'Olmazor tuman mahalliy Kengashi raisining o‘rinbosari',
        d: '“Kamalak” bolalar tashkiloti raisi',
      },
      {
        yil: '2020',
        tur: 'ittifoq',
        t: 'Olmazor tuman mahalliy Kengashi raisi',
        d: 'Sentabr oyida saylangan',
      },
      {
        yil: '…–2026',
        tur: 'lavozim',
        t: 'Kambag‘allikni qisqartirish va bandlikka ko‘maklashish bo‘limi boshlig‘i',
        d: 'Olmazor tumani',
      },
      {
        yil: '2026',
        tur: 'lavozim',
        t: 'Olmazor tumani hokimining yoshlar siyosati, ijtimoiy rivojlantirish va ma’naviy-ma’rifiy ishlar bo‘yicha o‘rinbosari',
        d: 'Aprel oyidan hozirgi kunga qadar',
      },
    ],
    natija: [],
    ilmiy: [],
    mukofot: [],
    jamoat: [],
  },
  {
    slug: 'mirzayev-bobur',
    holat: '2026-12',
    name: 'Mirzayev Bobur Maxirjonovich',
    img: '/img/maktab/mirzayev-bobur.webp',
    soha: 'boshqaruv',
    otm: 'Toshkent kimyo-texnologiya instituti',
    davr: '2009–2015',
    hozir: 'Ijtimoiy himoya milliy agentligi Toshkent shahar boshqarmasi boshlig‘i',
    daraja: '',
    yol: [
      {
        yil: '2009–2015',
        tur: 'yetakchi',
        t: 'Yoshlar tashkilotining boshlang‘ich tashkiloti yoshlar yetakchisi',
        d: 'Toshkent kimyo-texnologiya instituti',
      },
      {
        yil: '2015–…',
        tur: 'ittifoq',
        t: 'Toshkent shahar Kengashi raisining o‘rinbosari, Markaziy Kengash bo‘limi boshlig‘i',
        d: 'Lavozimlar davri aniqlashtirilmoqda',
      },
      {
        yil: '…–2023',
        tur: 'lavozim',
        t: 'Uchtepa tumani hokimining yoshlar siyosati, ijtimoiy rivojlantirish va ma’naviy-ma’rifiy ishlar bo‘yicha o‘rinbosari',
      },
      {
        yil: '2023–2025',
        tur: 'lavozim',
        t: 'Yoshlar ishlari agentligi Toshkent shahar boshqarmasi boshlig‘i',
      },
      {
        yil: '2025',
        tur: 'lavozim',
        t: 'Ijtimoiy himoya milliy agentligi Toshkent shahar boshqarmasi boshlig‘i',
        d: 'Dekabr oyida e’lon qilingan, hozirgi kunga qadar',
      },
    ],
    natija: [],
    ilmiy: [],
    mukofot: [],
    jamoat: [],
  },
  {
    slug: 'mahkamov-otkir',
    holat: '2026-12',
    name: 'Mahkamov O‘tkir Faxridinovich',
    img: '/img/maktab/mahkamov-otkir.webp',
    soha: 'boshqaruv',
    otm: '',
    davr: '',
    bosh: { t: 'Yoshlar tashkilotida', d: 'Lavozimi va davri aniqlashtirilmoqda' },
    hozir:
      'Toshkent shahri Sergeli tumani hokimining yoshlar siyosati, ijtimoiy rivojlantirish va ma’naviy-ma’rifiy ishlar bo‘yicha o‘rinbosari',
    daraja: '',
    yol: [
      {
        yil: 'Hozirda',
        tur: 'lavozim',
        t: 'Sergeli tumani hokimining yoshlar siyosati, ijtimoiy rivojlantirish va ma’naviy-ma’rifiy ishlar bo‘yicha o‘rinbosari',
        d: '2020-yildan buyon',
      },
    ],
    natija: [],
    ilmiy: [],
    mukofot: [],
    jamoat: [],
  },
  {
    slug: 'toshov-mels',
    holat: '2026-12',
    name: 'Toshov Mels Radjaboyevich',
    img: '/img/maktab/toshov-mels.webp',
    soha: 'boshqaruv',
    otm: '',
    davr: '',
    bosh: { t: 'Yoshlar tashkilotida', d: 'Toshkent shahar Kengashi bo‘limi boshlig‘i' },
    hozir:
      'Toshkent shahri Sergeli tumani hokimining o‘rinbosari, investitsiyalar, sanoat va savdo bo‘limi boshlig‘i',
    daraja: '',
    yol: [
      {
        yil: 'Avval',
        tur: 'ittifoq',
        t: 'Toshkent shahar Kengashi bo‘limi boshlig‘i',
        d: 'Davri aniqlashtirilmoqda',
      },
      {
        yil: 'Hozirda',
        tur: 'lavozim',
        t: 'Sergeli tumani hokimining o‘rinbosari, investitsiyalar, sanoat va savdo bo‘limi boshlig‘i',
        d: '2021-yildan buyon',
      },
    ],
    natija: [],
    ilmiy: [],
    mukofot: [],
    jamoat: [],
  },
  {
    slug: 'saidxanov-saidrasul',
    holat: '2026-12',
    name: 'Saidxanov Saidrasul Mansurovich',
    img: '/img/maktab/saidxanov-saidrasul-2.webp',
    soha: 'boshqaruv',
    otm: '',
    davr: '',
    bosh: { t: 'Yoshlar tashkilotida, 2019', d: 'Mirobod tuman mahalliy Kengashi raisi' },
    hozir:
      'Toshkent shahri Mirobod tumani hokimining yoshlar siyosati, ijtimoiy rivojlantirish va ma’naviy-ma’rifiy ishlar bo‘yicha o‘rinbosari',
    daraja: '',
    yol: [
      {
        yil: '2019',
        tur: 'ittifoq',
        t: 'Mirobod tuman mahalliy Kengashi raisi',
        d: 'Faoliyat davri aniqlashtirilmoqda',
      },
      {
        yil: 'Hozirda',
        tur: 'lavozim',
        t: 'Mirobod tumani hokimining yoshlar siyosati, ijtimoiy rivojlantirish va ma’naviy-ma’rifiy ishlar bo‘yicha o‘rinbosari',
      },
    ],
    natija: [],
    ilmiy: [],
    mukofot: [],
    jamoat: [],
  },
  {
    slug: 'nazirov-abdulaziz',
    holat: '2026-12',
    rais: '2020',
    name: 'Nazirov Abdulaziz Abdurasulovich',
    img: '/img/maktab/nazirov-abdulaziz.webp',
    soha: 'jamoat',
    otm: '',
    davr: '',
    bosh: { t: 'Yoshlar tashkilotida, 2020-yilgacha', d: 'Toshkent shahar Kengashi raisi' },
    hozir: '“Besh tashabbus” loyihalar ofisi direktori',
    hozirIzoh: 'Oxirgi e’lon qilingan lavozimi',
    daraja: '',
    yol: [
      {
        yil: '2020',
        tur: 'ittifoq',
        t: 'Toshkent shahar Kengashi raisi',
        d: 'O‘zbekiston yoshlar ittifoqi, avgust oyiga qadar',
      },
      {
        yil: '2020',
        tur: 'lavozim',
        t: 'Yoshlar ishlari agentligi Toshkent shahar boshqarmasi boshlig‘i',
        d: 'Avgust oyida tayinlangan',
      },
      {
        yil: '2023',
        tur: 'lavozim',
        t: '“Besh tashabbus” loyihalar ofisi direktori',
        d: 'Oktabr oyida tayinlangan',
      },
    ],
    natija: [],
    ilmiy: [],
    mukofot: [],
    jamoat: [],
  },
  {
    slug: 'axadova-husnora',
    holat: '2026-12',
    name: 'Axadova Husnora Akbar qizi',
    ayol: true,
    img: '/img/maktab/axadova-husnora-2.webp',
    soha: 'jamoat',
    otm: '',
    davr: '',
    bosh: {
      t: 'Yoshlar tashkilotida, 2025-yilgacha',
      d: 'Toshkent shahar hududiy Kengashi bo‘limi boshlig‘i',
    },
    hozir: 'O‘zbekiston bolalar tashkiloti Boshqaruv Kengashi raisining birinchi o‘rinbosari',
    hozirIzoh: 'Oxirgi e’lon qilingan lavozimi',
    daraja: '',
    yol: [
      {
        yil: '…–2025',
        tur: 'ittifoq',
        t: 'Toshkent shahar hududiy Kengashi bo‘limi boshlig‘i',
        d: 'O‘zbekiston yoshlar ittifoqi, boshlang‘ich tashkilotlar bilan ishlash yo‘nalishi',
      },
      {
        yil: '2025',
        tur: 'lavozim',
        t: 'O‘zbekiston bolalar tashkiloti Boshqaruv Kengashi raisining birinchi o‘rinbosari',
        d: 'Mart oyida tayinlangan',
      },
    ],
    natija: [],
    ilmiy: [],
    mukofot: ['“O‘zbekiston belgisi” ko‘krak nishoni (2024-yil).'],
    jamoat: [],
    tarmoq: {
      telegram: 'https://t.me/Husnora_Axadova',
      instagram: 'https://www.instagram.com/husnora_akbarovna/',
      facebook: 'https://www.facebook.com/people/Husnora-Axadova/100054522369029/',
    },
  },
  {
    slug: 'ubaydullayev-nuriddin',
    holat: '2026-12',
    name: 'Ubaydullayev Nuriddin Toxir o‘g‘li',
    img: '/img/maktab/ubaydullayev-nuriddin-2.webp',
    soha: 'talim',
    otm: 'Nizomiy nomidagi Toshkent davlat pedagogika universiteti, Oriental universiteti',
    davr: '2017–2019, 2021–2022',
    hozir:
      'O‘zbekiston Respublikasi Prezidenti Administratsiyasi huzuridagi Ta’lim sifatini ta’minlash milliy agentligi bosh inspektori',
    tugilgan: '1993-yil, Toshkent shahri',
    malumot:
      'Oliy: Nizomiy nomidagi Toshkent davlat pedagogika universiteti (2017-yil), magistratura (2019-yil), tayanch doktorantura (2022-yil)',
    daraja: 'Psixologiya fanlari bo‘yicha falsafa doktori (PhD)',
    yol: [
      {
        yil: '2017–2019',
        tur: 'yetakchi',
        t: 'O‘zbekiston yoshlar ittifoqining boshlang‘ich tashkiloti yoshlar yetakchisi',
        d: 'Nizomiy nomidagi Toshkent davlat pedagogika universiteti',
      },
      {
        yil: '2019–2021',
        tur: 'lavozim',
        t: 'Psixologiya kafedrasi o‘qituvchisi',
        d: 'Nizomiy nomidagi Toshkent davlat pedagogika universiteti, Pedagogika va psixologiya fakulteti',
      },
      {
        yil: '2021–2022',
        tur: 'yetakchi',
        t: 'O‘zbekiston yoshlar ittifoqining boshlang‘ich tashkiloti yoshlar yetakchisi',
        d: 'Oriental universiteti',
      },
      {
        yil: '2022–2023',
        tur: 'lavozim',
        t: 'Pedagogika va psixologiya fakulteti dekanining o‘rinbosari',
        d: 'Oriental universiteti',
      },
      {
        yil: '2023–2024',
        tur: 'lavozim',
        t: 'Pedagogika fakulteti dekani',
        d: 'Oriental universiteti',
      },
      {
        yil: '2024–2025',
        tur: 'lavozim',
        t: 'Yoshlar masalalari va ma’naviy-ma’rifiy ishlar bo‘yicha birinchi prorektor maslahatchisi',
        d: 'Oriental universiteti',
      },
      {
        yil: '2025–2026',
        tur: 'lavozim',
        t: '“Karyera markazi” rahbari',
        d: 'Oriental universiteti',
      },
      {
        yil: '2026',
        tur: 'lavozim',
        t: 'Bosh inspektor',
        d: 'O‘zbekiston Respublikasi Prezidenti Administratsiyasi huzuridagi Ta’lim sifatini ta’minlash milliy agentligi, hozirgi kunga qadar',
      },
    ],
    natija: [
      'Ilmiy rahbarligidagi 2 nafar talaba psixologiya bo‘yicha fan olimpiadasida 1-o‘rin va 3-o‘rinni qo‘lga kiritgan (2020-yil).',
    ],
    ilmiy: [
      {
        yil: '2023',
        t: 'Psixologiya fanlari bo‘yicha falsafa doktori (PhD) ilmiy darajasi',
        d: 'Mavzusi: “Talabalik davrida o‘zini o‘zi boshqarishning ijtimoiy-psixologik xususiyatlari”, Toshkent davlat pedagogika universiteti',
      },
    ],
    mukofot: [
      '“Shuhrat” medali (2021-yil).',
      '“Oliy ta’lim a’lochisi” ko‘krak nishoni (2023-yil).',
      '“TDPUning 80 yilligi” ko‘krak nishoni (2015-yil).',
      '“Eng yaxshi murabbiy” tanlovi g‘olibi (2020-yil).',
    ],
    jamoat: [
      'A. S. Pushkin nomidagi Leningrad davlat universitetida (2019-yil), M. Tank nomidagi Belarus davlat pedagogika universitetida (2020-yil) va Malayziya Malaka agentligida (2026-yil) xalqaro malaka oshirish dasturlarida ishtirok etgan.',
      '20 dan ortiq ilmiy va ommabop ishi mahalliy hamda xalqaro jurnallarda chop etilgan.',
      'Toshkent shahar “Kelajak liderlari” klubi koordinatori (2021-yil).',
      'Respublika “Yosh olimlar” kengashi a’zosi (2023-yil).',
      'Xalqaro darajadagi psixolog-trener.',
    ],
    tarmoq: {
      telegram: 'https://t.me/+3poqhtbpp2FjODky',
      instagram: 'https://www.instagram.com/ps_nuriddin',
      facebook: 'https://www.facebook.com/nuriddin.psixolog',
      linkedin: 'https://www.linkedin.com/in/nuriddin-ubaydullayev-5056a63a6/',
      youtube: 'https://www.youtube.com/@nuriddinubaydullayev93',
    },
  },
  {
    slug: 'ochilboyev-azizbek',
    holat: '2026-12',
    name: 'Ochilboyev Azizbek Baxodirjon o‘g‘li',
    img: '/img/maktab/ochilboyev-azizbek-2.webp',
    soha: 'talim',
    otm: 'Toshkent shahridagi Xalqaro Vestminster universiteti akademik litseyi',
    davr: '2019–2023',
    hozir:
      'Kasbiy ta’lim agentligi Ish beruvchilar bilan hamkorlik va bandlik monitoringi bo‘limi boshlig‘i',
    tugilgan: '2000-yil, Farg‘ona viloyati Dang‘ara tumani',
    malumot:
      'Oliy: Toshkent shahridagi Xalqaro Vestminster universiteti (2022-yil), Toshkent davlat yuridik universiteti magistraturasi (2024-yil)',
    daraja: '',
    yol: [
      {
        yil: '2019–2023',
        tur: 'yetakchi',
        t: 'O‘zbekiston yoshlar ittifoqining boshlang‘ich tashkiloti yoshlar yetakchisi (jamoatchilik asosida)',
        d: 'Toshkent shahridagi Xalqaro Vestminster universiteti akademik litseyi',
        birga: [{ t: 'Xodimlar bo‘limi noziri' }],
      },
      {
        yil: '2021–2022',
        tur: 'ittifoq',
        t: 'Boshlang‘ich tashkilotlar bilan ishlash bo‘limi bosh mutaxassisi',
        d: 'O‘zbekiston yoshlar ittifoqi Toshkent shahar hududiy Kengashi',
      },
      {
        yil: '2022–2024',
        tur: 'ittifoq',
        t: '“Kamalak” bolalar tashkiloti faoliyatini rivojlantirish bo‘limi boshlig‘i',
        d: 'O‘zbekiston yoshlar ittifoqi Toshkent shahar hududiy Kengashi',
      },
      {
        yil: '2024',
        tur: 'lavozim',
        t: 'Talabalar uyushmasi menejeri',
        d: 'Toshkent shahridagi Xalqaro Vestminster universiteti',
      },
      {
        yil: '2024–2025',
        tur: 'lavozim',
        t: 'Kasbiy ta’lim integratsiyasi boshqarmasi yetakchi mutaxassisi',
        d: 'Oliy ta’lim, fan va innovatsiyalar vazirligi Kasbiy ta’lim departamenti',
      },
      {
        yil: '2025',
        tur: 'lavozim',
        t: 'Kasbiy rivojlanish boshqarmasi yetakchi mutaxassisi',
        d: 'Kasbiy ta’lim agentligi',
      },
      {
        yil: '2026',
        tur: 'lavozim',
        t: 'Ish beruvchilar bilan hamkorlik va bandlik monitoringi bo‘limi boshlig‘i',
        d: 'Ta’lim va ilm-fan vazirligi huzuridagi Kasbiy ta’lim agentligi, yanvar oyidan hozirgi kunga qadar',
      },
    ],
    natija: [
      '“Kamalak” bolalar tashkilotining an’anaviy anjumanida poytaxt jamoasi 2022-yilda 3-o‘rinni, 2023-yilda 1-o‘rinni egallagan.',
      '2019-yilda “Universe” erkin volontyorlik harakatiga asos solgan, uning Toshkent shahri, Farg‘ona va Toshkent viloyatlarida bo‘limlari tashkil etilgan.',
      'Iste’dodli o‘quvchilar haqidagi “Yengilmas” motivatsion film loyihasiga asos solgan (2023-yil).',
      '“Volontyorlar forumi”, “Bir nuqtada birlashamiz” va “Poytaxt sardorlari forumi” kabi loyihalarga 30 mingga yaqin yoshni jalb qilgan.',
    ],
    ilmiy: [],
    mukofot: [
      '“O‘zbekiston belgisi” ko‘krak nishoni (2026-yil).',
      '“O‘zbekiston Respublikasi mustaqilligining 35 yilligi” esdalik nishoni (2026-yil).',
      '“O‘zbekiston Respublikasi mustaqilligining 30 yilligi” esdalik nishoni (2021-yil).',
      'I Toshkent volontyorlari forumida “Eng yaxshi volontyorlik guruhi rahbari” deb e’tirof etilgan (2024-yil).',
    ],
    jamoat: [
      'Oliy Majlis Senati huzuridagi Yoshlar parlamenti raisining o‘rinbosari (2025-yildan).',
      'Oliy Majlis Qonunchilik palatasi huzuridagi Yoshlar parlamentida Fan, ta’lim, madaniyat va sport masalalari qo‘mitasi raisi bo‘lgan (2020–2025-yillar).',
      'Shveysariyaning Syurix shahridagi CEMETS xalqaro yozgi institutida malaka oshirgan (2025-yil).',
      'Ishlab chiqarish ta’limi shartnomasining huquqiy asoslari mavzusida falsafa doktorligi (PhD) tadqiqotini olib bormoqda, 10 dan ortiq ilmiy maqola va tezis muallifi.',
      'To‘rtta she’riy to‘plam muallifi.',
    ],
    tarmoq: {
      telegram: 'https://t.me/ochilboyev_uz',
      instagram: 'https://www.instagram.com/ochilboyev_azizbek/',
      facebook: 'https://www.facebook.com/azizbek.ochilboyev/',
    },
  },
  {
    slug: 'suyarov-shahzod',
    holat: '2026-12',
    name: 'Suyarov Shahzod Salim o‘g‘li',
    img: '/img/maktab/suyarov-shahzod.webp',
    soha: 'talim',
    otm: 'Islom Karimov nomidagi Toshkent davlat texnika universiteti',
    davr: '2019–2026',
    hozir:
      'Toshkent davlat texnika universiteti Yoshlar bilan ishlash, ma’naviyat va ma’rifat bo‘limi boshlig‘i',
    daraja: '',
    yol: [
      {
        yil: '2019–2026',
        tur: 'yetakchi',
        t: 'O‘zbekiston yoshlar ittifoqining boshlang‘ich tashkiloti yoshlar yetakchisi',
        d: 'Islom Karimov nomidagi Toshkent davlat texnika universiteti',
      },
      {
        yil: 'Hozirda',
        tur: 'lavozim',
        t: 'Yoshlar bilan ishlash, ma’naviyat va ma’rifat bo‘limi boshlig‘i',
        d: 'Islom Karimov nomidagi Toshkent davlat texnika universiteti',
      },
    ],
    natija: [],
    ilmiy: [],
    mukofot: [
      '“O‘zbekiston belgisi” ko‘krak nishoni (2025-yil).',
      '“Ma’naviyat fidoyisi” ko‘krak nishoni (2024-yil).',
      'Abdulla Qodiriy nomidagi maxsus ko‘krak nishoni.',
      '“Yilning eng faol talabasi” nominatsiyasi g‘olibi.',
    ],
    jamoat: [
      'Kimyo sanoati korxonalarining iqtisodiy samaradorligini oshirish mavzusidagi falsafa doktorligi (PhD) dissertatsiyasi himoyaga taqdim etilgan (2026-yil).',
      'Respublika yetakchilar kengashi raisi bo‘lgan.',
    ],
    tarmoq: { instagram: 'https://www.instagram.com/suyarovshahzodbek/' },
  },
  {
    slug: 'rahmonberdiyev-oybek',
    holat: '2026-12',
    name: 'Rahmonberdiyev Oybek Mo‘minjon o‘g‘li',
    img: '/img/maktab/rahmonberdiyev-oybek.webp',
    soha: 'boshqaruv',
    otm: 'Toshkent davlat sharqshunoslik universiteti',
    davr: '2016-yilgacha',
    hozir:
      'Toshkent shahri Uchtepa tumani hokimining yoshlar siyosati, ijtimoiy rivojlantirish va ma’naviy-ma’rifiy ishlar bo‘yicha o‘rinbosari',
    malumot: 'Oliy: Toshkent davlat sharqshunoslik universiteti (2016-yil)',
    daraja: '',
    yol: [
      {
        yil: '…–2016',
        tur: 'yetakchi',
        t: 'Yoshlar tashkilotining boshlang‘ich tashkiloti yoshlar yetakchisi',
        d: 'Toshkent davlat sharqshunoslik instituti (hozirgi universitet), magistratura talabasi',
      },
      {
        yil: '2016',
        tur: 'ittifoq',
        t: 'Uchtepa tuman Kengashi raisi',
        d: '“Kamolot” yoshlar ijtimoiy harakati, iyul oyida saylangan',
      },
      {
        yil: 'Keyin',
        tur: 'ittifoq',
        t: 'Toshkent shahar Kengashi raisining o‘rinbosari',
        d: 'O‘zbekiston yoshlar ittifoqi, davri aniqlashtirilmoqda',
      },
      {
        yil: 'Keyin',
        tur: 'ittifoq',
        t: 'Markaziy Kengash bo‘limi boshlig‘i',
        d: 'O‘zbekiston yoshlar ittifoqi, davri aniqlashtirilmoqda',
      },
      {
        yil: '…–2023',
        tur: 'lavozim',
        t: 'Yoshlar siyosati, ijtimoiy rivojlantirish va ma’naviy-ma’rifiy ishlar kotibiyati bosh mutaxassisi',
        d: 'Uchtepa tumani hokimligi',
      },
      {
        yil: '2023',
        tur: 'lavozim',
        t: 'Uchtepa tumani hokimining yoshlar siyosati, ijtimoiy rivojlantirish va ma’naviy-ma’rifiy ishlar bo‘yicha o‘rinbosari',
        d: 'Noyabr oyidan hozirgi kunga qadar',
      },
    ],
    natija: [],
    ilmiy: [],
    mukofot: [],
    jamoat: ['Xalq deputatlari Uchtepa tumani Kengashi deputati bo‘lgan (2018-yil).'],
  },
  {
    slug: 'usmonov-farhod',
    holat: '2026-12',
    name: 'Usmonov Farhod Komiljonovich',
    img: '/img/maktab/usmonov-farhod.webp',
    soha: 'ilm',
    otm: 'Toshkent davlat stomatologiya instituti',
    davr: '2021–2024',
    hozir: 'Toshkent davlat tibbiyot universiteti dotsenti, “Restom Clinic” klinikasi asoschisi',
    malumot: 'Oliy: bakalavriat (2011-yil), magistratura (2013-yil)',
    daraja: 'Tibbiyot fanlari doktori (DSc), dotsent',
    yol: [
      {
        yil: '2021–2024',
        tur: 'yetakchi',
        t: 'O‘zbekiston yoshlar ittifoqining boshlang‘ich tashkiloti yoshlar yetakchisi',
        d: 'Toshkent davlat stomatologiya instituti',
        birga: [{ t: 'Fakultet ortopedik stomatologiya kafedrasi dotsenti' }],
      },
      {
        yil: '2024–2025',
        tur: 'lavozim',
        t: 'Xalqaro ta’lim fakulteti dekani',
        d: 'Toshkent davlat stomatologiya instituti',
      },
      {
        yil: 'Hozirda',
        tur: 'lavozim',
        t: 'Dotsent, shifokor-stomatolog',
        d: 'Toshkent davlat tibbiyot universiteti, “Restom Clinic” klinikasi asoschisi va rahbari',
      },
    ],
    natija: [],
    ilmiy: [
      {
        yil: '2018',
        t: 'Tibbiyot fanlari bo‘yicha falsafa doktori (PhD) ilmiy darajasi',
        d: 'Mavzusi: “Milliy tish implantati uchun biofaol qoplama yaratish va uning samaradorligini baholash”',
      },
      {
        yil: '2020',
        t: 'Dotsent',
        d: 'Fakultet ortopedik stomatologiya kafedrasi, Toshkent davlat stomatologiya instituti',
      },
      {
        yil: '2024',
        t: 'Tibbiyot fanlari doktori (DSc) ilmiy darajasi',
        d: 'Mavzusi: “Biofaol qoplamaga ega Implant.UZ milliy tish implantatlarini qo‘llashni asoslash”',
      },
    ],
    mukofot: [],
    jamoat: [
      'Stomatologiya yo‘nalishida falsafa doktorligi (PhD) va fan doktorligi (DSc) izlanuvchilariga ilmiy rahbarlik qiladi.',
      '“Implant.UZ” milliy tish implantati loyihasi ishtirokchisi.',
      'OTTlar yoshlar yetakchilari kengashi a’zosi bo‘lgan (2023-yil).',
    ],
  },
  {
    slug: 'xoldarova-indira',
    holat: '2026-12',
    name: 'Xoldarova Indira Abdukarimovna',
    ayol: true,
    img: '/img/maktab/xoldarova-indira.webp',
    soha: 'talim',
    otm: 'Mirobod tumanidagi 31-maktab',
    davr: '',
    bosh: { t: 'Yoshlar yetakchisi', d: 'Toshkent shahri Mirobod tumanidagi 31-maktab' },
    hozir: 'Respublika “Kelajak” markazi direktori',
    tugilgan: '1985-yil, Toshkent shahri Bektemir tumani',
    malumot: 'Oliy: Toshkent davlat pedagogika universiteti (2017-yil), magistratura (2019-yil)',
    daraja: 'Pedagogika fanlari bo‘yicha falsafa doktori (PhD)',
    yol: [
      {
        yil: 'Avval',
        tur: 'yetakchi',
        t: 'Yoshlar tashkilotining boshlang‘ich tashkiloti yoshlar yetakchisi',
        d: 'Toshkent shahri Mirobod tumanidagi 31-maktab',
        birga: [{ t: 'Rus tili fani o‘qituvchisi' }],
      },
      {
        yil: 'Keyin',
        tur: 'ittifoq',
        t: 'Toshkent shahar Kengashi bo‘limi boshlig‘i',
        d: 'Keyinchalik Markaziy Kengashda turli lavozimlarda ishlagan, davri aniqlashtirilmoqda',
      },
      {
        yil: '2020–2022',
        tur: 'ittifoq',
        t: 'Markaziy Kengash raisining o‘rinbosari, “Kamalak” bolalar tashkiloti raisi',
        d: 'O‘zbekiston yoshlar ittifoqi',
      },
      {
        yil: '2022–2023',
        tur: 'lavozim',
        t: 'Besh tashabbus loyihalarini muvofiqlashtirish boshqarmasi boshlig‘i',
        d: 'Yoshlar ishlari agentligi',
      },
      {
        yil: '2023–2025',
        tur: 'lavozim',
        t: 'Maktabdan tashqari ta’limni tashkil etish boshqarmasi boshlig‘i',
        d: 'Maktabgacha va maktab ta’limi vazirligi',
      },
      {
        yil: '2025',
        tur: 'lavozim',
        t: 'Respublika “Kelajak” markazi direktori',
        d: 'Sentabr oyidan hozirgi kunga qadar',
      },
    ],
    natija: [],
    ilmiy: [
      {
        yil: '2023',
        t: 'Pedagogika fanlari bo‘yicha falsafa doktori (PhD) ilmiy darajasi',
        d: 'Mavzusi: “Bullingning oldini olishda liderlar salohiyatidan foydalanish”, Jizzax davlat pedagogika universiteti',
      },
    ],
    mukofot: [],
    jamoat: [
      '2025-yildan o‘quvchilar orasida bullingning oldini olish mavzusida fan doktorligi (DSc) tadqiqotini olib bormoqda.',
    ],
    tarmoq: { telegram: 'https://t.me/IndiraKholdarova' },
  },
  {
    slug: 'olimov-sherzod',
    holat: '2026-12',
    name: 'Olimov Sherzod Murodullayevich',
    img: '/img/maktab/olimov-sherzod.webp',
    soha: 'boshqaruv',
    otm: '',
    davr: '',
    bosh: { t: 'Yoshlar yetakchisi', d: 'Toshkent shahridagi kollej' },
    hozir: 'Sport vazirligi Ommaviy sportni rivojlantirish bo‘limi boshlig‘i',
    tugilgan: '1988-yil, Surxondaryo viloyati',
    daraja: '',
    yol: [
      {
        yil: 'Avval',
        tur: 'yetakchi',
        t: 'Yoshlar tashkilotining boshlang‘ich tashkiloti yoshlar yetakchisi',
        d: 'Toshkent shahri, kollej nomi va davri aniqlashtirilmoqda',
      },
      {
        yil: '2017',
        tur: 'ittifoq',
        t: 'Mirzo Ulug‘bek tuman Kengashi raisi',
        d: 'O‘zbekiston yoshlar ittifoqi, Toshkent shahri',
      },
      {
        yil: 'Keyin',
        tur: 'ittifoq',
        t: 'Surxondaryo viloyati Kengashi raisi',
        d: 'O‘zbekiston yoshlar ittifoqi, davri aniqlashtirilmoqda',
      },
      {
        yil: '…–2021',
        tur: 'lavozim',
        t: 'Yoshlar ishlari agentligi Surxondaryo viloyati boshqarmasi boshlig‘i',
      },
      {
        yil: '2021–2022',
        tur: 'ittifoq',
        t: 'Markaziy Kengash raisining o‘rinbosari',
        d: 'O‘zbekiston yoshlar ittifoqi, 2021-yil aprelda saylangan',
      },
      {
        yil: '2023–2024',
        tur: 'lavozim',
        t: 'Besh tashabbus loyihalarini amalga oshirish boshqarmasi boshlig‘i',
        d: 'Yoshlar ishlari agentligi',
      },
      {
        yil: '2024',
        tur: 'lavozim',
        t: 'Ommaviy sportni rivojlantirish bo‘limi boshlig‘i',
        d: 'Sport vazirligi, hozirgi kunga qadar',
      },
    ],
    natija: [
      'Mirzo Ulug‘bek tumanida 691 nafar yoshga mo‘ljallangan Yoshlar markazi qurilishi tashabbuskori bo‘lgan (2017-yil).',
    ],
    ilmiy: [],
    mukofot: [
      'Kitobxonlikni rivojlantirishdagi samarali faoliyati uchun avtomobil bilan taqdirlangan (2017-yil).',
    ],
    jamoat: [],
  },
  {
    slug: 'abdullaxanova-muxtarama',
    holat: '2026-12',
    name: 'Abdullaxanova Muxtarama Ravshan qizi',
    ayol: true,
    img: '/img/maktab/abdullaxanova-muxtarama.webp',
    soha: 'talim',
    otm: '',
    davr: '2022-yilgacha',
    bosh: {
      t: 'Yoshlar tashkilotida, 2022-yilgacha',
      d: 'Toshkent shahar Kengashidan Namangan viloyati Kengashi raisigacha',
    },
    hozir: 'Toshkent shahri Sergeli tumani “Kelajak” markazi direktori',
    tugilgan: '1993-yil, Namangan shahri',
    malumot: 'Oliy: Toshkent davlat sharqshunoslik instituti magistraturasi (2020-yil)',
    daraja: '',
    yol: [
      {
        yil: '…–2020',
        tur: 'ittifoq',
        t: 'Toshkent shahar Kengashi bo‘limi boshlig‘i',
        d: 'Yoshlar tashkilotining tuman, shahar va respublika Kengashlarida turli lavozimlarda ishlagan',
      },
      {
        yil: '2020–2022',
        tur: 'ittifoq',
        t: 'Namangan viloyati Kengashi raisi',
        d: 'O‘zbekiston yoshlar ittifoqi',
      },
      {
        yil: 'Hozirda',
        tur: 'lavozim',
        t: 'Sergeli tumani “Kelajak” markazi direktori',
        d: 'Toshkent shahri',
      },
    ],
    natija: [],
    ilmiy: [],
    mukofot: [],
    jamoat: [
      'Xitoyning Markaziy Osiyodagi geosiyosiy va geoiqtisodiy jihatlari mavzusida falsafa doktorligi (PhD) tadqiqoti ro‘yxatdan o‘tgan (2024-yil).',
    ],
  },
]
