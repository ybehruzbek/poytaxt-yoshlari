import { TUMANLAR } from '@/config/tumanlar'
import type { Daraja } from '@/lib/guvohnoma/daraja'

/**
 * Faol va undan yuqori bosqich anketasi: qadamlar, bo‘limlar va maydonlar. Shakl, tekshiruv, panel va iqtidorlar bazasi
 * hammasi shu ro‘yxatdan ishlaydi: yangi maydon shu yerga qo‘shilsa, hamma joyda chiqadi.
 *
 * Tanlovli maydonlarda odam ro‘yxatdan tashqari o‘z javobini ham yoza oladi (`qatiy` bo‘lmasa).
 * `maxfiy` — shifrlab saqlanadi, panelda faqat administrator sababini yozib ochadi.
 */
export type Qiymat = string | string[]
export type Javoblar = Record<string, Qiymat>
export type Maydon = {
  k: string
  t: string
  tur: 'matn' | 'uzun' | 'tanlov' | 'kop' | 'sana' | 'telefon'
  l?: readonly string[] | ((j: Javoblar) => readonly string[])
  /** o‘z javobini yozib bo‘lmaydi: javob keyingi savollarga ta’sir qiladi */
  qatiy?: boolean
  maxfiy?: boolean
  max?: number
  min?: number
  ph?: string
  izoh?: string
  /** savol faqat shu shartda chiqadi */
  shart?: (j: Javoblar) => boolean
  /** bitta majburiy bo‘lmagan maydon turi: “yana qo‘shmoqchi bo‘lganingiz” */
  ixtiyoriy?: boolean
  /** ikki maydon yonma-yon */
  yarim?: boolean
  raqam?: boolean
}
export type Bolim = { t?: string; m: Maydon[] }
export type Qadam = { k: string; t: string; izoh: string; b: Bolim[]; /** faqat shu bosqichdan boshlab so‘raladi */ dan?: Daraja }

const S = (j: Javoblar, k: string) => (typeof j[k] === 'string' ? (j[k] as string) : '')
export const TOSHKENT = 'Toshkent shahri'
export const VILOYATLAR = Object.keys(TUMANLAR)
const TIL = ['Bilmayman', 'Boshlang‘ich', 'O‘rta', 'Erkin', 'Ona tilim'] as const
const HA_YOQ = ['Bor', 'Yo‘q'] as const
export const KIM = ['Otam', 'Onam', 'Akam', 'Opam', 'Ukam', 'Singlim', 'Turmush o‘rtog‘im'] as const
const YOTOQXONA = 'Yotoqxona'
export const BIR_XIL = 'Doimiy manzilim bilan bir xil'
const ISHLAMAYMAN = 'Ishlamayman'

const qoshimcha = (k: string): Bolim => ({ m: [{ k: `${k}Yana`, t: 'Yana qo‘shmoqchi bo‘lganingiz', tur: 'uzun', max: 600, ixtiyoriy: true, izoh: 'Ixtiyoriy: yuqorida so‘ralmagan narsani yozing' }] })
const yaqin = (n: 1 | 2): Maydon[] => [
  { k: `yaqin${n}Ism`, t: `${n}-kishining ismi`, tur: 'matn', max: 80, min: 3, maxfiy: true },
  { k: `yaqin${n}Kim`, t: 'Kimingiz', tur: 'tanlov', l: KIM, maxfiy: true },
  { k: `yaqin${n}Tel`, t: 'Telefoni', tur: 'telefon', maxfiy: true, ph: '+998 90 123 45 67' },
]

export const HUJJAT = ['ID-karta', 'Pasport', 'Fuqaroligi bo‘lmagan shaxs guvohnomasi'] as const

export const QADAMLAR: Qadam[] = [
  {
    k: 'hujjat',
    t: 'Shaxsiy hujjat',
    izoh: 'Pasport yoki ID-kartangiz yoningizda bo‘lsin',
    b: [
      {
        t: 'Pasport yoki ID-karta',
        m: [
          { k: 'hujjat', t: 'Hujjat turi', tur: 'tanlov', l: HUJJAT, qatiy: true },
          { k: 'seriya', t: 'Seriyasi', tur: 'matn', max: 2, min: 2, ph: 'AA', maxfiy: true, yarim: true },
          { k: 'raqam', t: 'Raqami', tur: 'matn', max: 7, min: 7, ph: '1234567', maxfiy: true, yarim: true, raqam: true },
          { k: 'bergan', t: 'Kim tomonidan berilgan', tur: 'matn', max: 120, min: 3, maxfiy: true },
          { k: 'berilgan', t: 'Berilgan sana', tur: 'sana', maxfiy: true },
          { k: 'muddat', t: 'Amal qilish muddati', tur: 'sana', maxfiy: true },
          { k: 'jshshir', t: 'JSHSHIR', tur: 'matn', max: 14, min: 14, maxfiy: true, raqam: true, izoh: '14 ta raqam, hujjatda yozilgan' },
        ],
      },
      {
        t: 'Siz haqingizda',
        m: [
          { k: 'tugJoy', t: 'Tug‘ilgan joyingiz', tur: 'tanlov', l: VILOYATLAR },
          { k: 'millat', t: 'Millatingiz', tur: 'tanlov', l: ['O‘zbek', 'Qoraqalpoq', 'Rus', 'Tojik', 'Qozoq', 'Tatar', 'Qirg‘iz', 'Turkman', 'Koreys', 'Ukrain', 'Uyg‘ur', 'Ozarbayjon'], maxfiy: true },
          { k: 'oila', t: 'Oilaviy holatingiz', tur: 'tanlov', l: ['Oila qurmaganman', 'Oilaliman'], maxfiy: true },
          { k: 'xorijPasport', t: 'Xorijga chiqish pasportingiz', tur: 'tanlov', l: HA_YOQ, qatiy: true },
          { k: 'tel2', t: 'Ikkinchi telefoningiz', tur: 'telefon', maxfiy: true, ph: '+998 90 123 45 67', izoh: 'O‘zingizniki yoki uyingizniki' },
          { k: 'aloqaVaqti', t: 'Bog‘lanish uchun qulay vaqt', tur: 'tanlov', l: ['Istalgan vaqtda', 'Ertalab', 'Tushdan keyin', 'Kechqurun', 'Faqat Telegram orqali'] },
        ],
      },
      qoshimcha('hujjat'),
    ],
  },
  {
    k: 'manzil',
    t: 'Yashash manzili',
    izoh: 'Doimiy va Toshkentdagi manzilingiz',
    b: [
      {
        t: 'Doimiy manzil',
        m: [
          { k: 'viloyat', t: 'Viloyat', tur: 'tanlov', l: VILOYATLAR, qatiy: true },
          { k: 'tuman', t: 'Tuman yoki shahar', tur: 'tanlov', l: (j) => TUMANLAR[S(j, 'viloyat')] ?? [], yarim: true },
          { k: 'mahalla', t: 'Mahalla', tur: 'matn', max: 80, min: 2, yarim: true },
          { k: 'uy', t: 'Ko‘cha, uy, xonadon', tur: 'matn', max: 120, min: 2 },
        ],
      },
      {
        t: 'Toshkentdagi hozirgi manzil',
        m: [
          { k: 'turar', t: 'Qayerda yashaysiz', tur: 'tanlov', l: [BIR_XIL, YOTOQXONA, 'Ijara', 'Qarindoshimnikida', 'O‘z uyim'] },
          { k: 'toshTuman', t: 'Tuman', tur: 'tanlov', l: TUMANLAR[TOSHKENT] ?? [], shart: (j) => S(j, 'turar') !== BIR_XIL, yarim: true },
          { k: 'toshMahalla', t: 'Mahalla', tur: 'matn', max: 80, min: 2, shart: (j) => S(j, 'turar') !== BIR_XIL && S(j, 'turar') !== YOTOQXONA, yarim: true },
          { k: 'toshUy', t: 'Aniq manzil', tur: 'matn', max: 120, min: 2, izoh: 'Yotoqxona bo‘lsa, uning raqami va xona', shart: (j) => S(j, 'turar') !== BIR_XIL },
          { k: 'qachongacha', t: 'Qachongacha shu yerda yashaysiz', tur: 'tanlov', l: ['O‘qishim tugaguncha', 'Shu yil oxirigacha', 'Doimiy'], shart: (j) => S(j, 'turar') !== BIR_XIL },
        ],
      },
      qoshimcha('manzil'),
    ],
  },
  {
    k: 'talim',
    t: 'Ta’lim va ish',
    izoh: 'Qayerda o‘qiysiz, qayerda ishlaysiz',
    b: [
      {
        t: 'Ta’limingiz',
        m: [
          { k: 'avvalgi', t: 'Avval bitirgan joyingiz va yili', tur: 'matn', max: 120, min: 3, ph: 'Masalan: 12-maktab, 2025-yil' },
          { k: 'oqiydi', t: 'Hozir o‘qiysizmi', tur: 'tanlov', l: ['Ha, o‘qiyman', 'Yo‘q, o‘qishni tugatganman'], qatiy: true },
          { k: 'fakultet', t: 'Fakultetingiz yoki bo‘limingiz', tur: 'matn', max: 120, min: 2, shart: (j) => S(j, 'oqiydi') !== 'Yo‘q, o‘qishni tugatganman' },
          { k: 'yonalish', t: 'Ta’lim yo‘nalishingiz', tur: 'matn', max: 120, min: 2 },
          { k: 'kurs', t: 'Kurs yoki sinfingiz', tur: 'tanlov', l: ['1-kurs', '2-kurs', '3-kurs', '4-kurs', '5-kurs', 'Magistratura, 1-kurs', 'Magistratura, 2-kurs'], shart: (j) => S(j, 'oqiydi') !== 'Yo‘q, o‘qishni tugatganman', yarim: true },
          { k: 'shakl', t: 'Ta’lim shakli', tur: 'tanlov', l: ['Kunduzgi', 'Kechki', 'Sirtqi', 'Masofaviy'], shart: (j) => S(j, 'oqiydi') !== 'Yo‘q, o‘qishni tugatganman', yarim: true },
          { k: 'tolov', t: 'To‘lov asosi', tur: 'tanlov', l: ['Davlat granti', 'To‘lov-shartnoma', 'Bepul ta’lim'], shart: (j) => S(j, 'oqiydi') !== 'Yo‘q, o‘qishni tugatganman', yarim: true },
          { k: 'bitirish', t: 'Bitiradigan yilingiz', tur: 'matn', max: 4, min: 4, raqam: true, ph: '2029', yarim: true },
          { k: 'baho', t: 'O‘rtacha bahongiz', tur: 'matn', max: 20, min: 1, ph: 'Masalan: 4,6 yoki 86 ball', yarim: true },
          { k: 'stipendiya', t: 'Stipendiyangiz', tur: 'tanlov', l: ['Yo‘q', 'Oddiy', 'Oshirilgan', 'Nomdor', 'Prezident stipendiyasi'], yarim: true },
        ],
      },
      {
        t: 'Ishingiz',
        m: [
          { k: 'ish', t: 'Bandligingiz', tur: 'tanlov', l: [ISHLAMAYMAN, 'Ishlayman', 'O‘z biznesim bor', 'Frilanser', 'Harbiy xizmatdaman'] },
          { k: 'tashkilot', t: 'Tashkilotingiz', tur: 'matn', max: 120, min: 2, shart: (j) => S(j, 'ish') !== ISHLAMAYMAN, yarim: true },
          { k: 'vazifa', t: 'Vazifangiz', tur: 'matn', max: 80, min: 2, shart: (j) => S(j, 'ish') !== ISHLAMAYMAN, yarim: true },
          { k: 'reja', t: 'Bitirgach nima qilmoqchisiz', tur: 'tanlov', l: ['Magistratura', 'Sohamda ishlash', 'O‘z biznesimni ochish', 'Xorijda o‘qish', 'Davlat xizmati', 'Ilmiy faoliyat'] },
        ],
      },
      qoshimcha('talim'),
    ],
  },
  {
    k: 'bilim',
    t: 'Bilim va ko‘nikmalar',
    izoh: 'Nimalarni bilasiz va qila olasiz',
    b: [
      {
        t: 'Ko‘nikmalaringiz',
        m: [
          { k: 'konikma', t: 'Ko‘nikmalar', tur: 'kop', l: ['Dizayn', 'Boshlovchilik', 'Mobilografiya', 'Fotografiya', 'Montaj', 'Matn yozish', 'SMM', 'Dasturlash', 'Tarjima', 'Tashkilotchilik', 'Notiqlik', 'Musiqa', 'Raqs', 'Aktyorlik'], izoh: 'Ro‘yxatda bo‘lmasa, o‘zingiz yozing' },
          { k: 'kuchli', t: 'Eng kuchli ko‘nikmangiz va tajribangiz', tur: 'matn', max: 120, min: 3, ph: 'Masalan: dizayn, 2 yillik tajriba' },
        ],
      },
      {
        t: 'Tillar',
        m: [
          { k: 'rus', t: 'Rus tili', tur: 'tanlov', l: TIL, qatiy: true, yarim: true },
          { k: 'ingliz', t: 'Ingliz tili', tur: 'tanlov', l: TIL, qatiy: true, yarim: true },
          { k: 'tillar', t: 'Boshqa tillar', tur: 'kop', l: ['Yo‘q', 'Turk tili', 'Koreys tili', 'Nemis tili', 'Xitoy tili', 'Arab tili', 'Fransuz tili', 'Yapon tili', 'Qoraqalpoq tili'] },
          { k: 'sertifikat', t: 'Til sertifikati', tur: 'tanlov', l: ['Yo‘q', 'Milliy sertifikat B1', 'Milliy sertifikat B2', 'Milliy sertifikat C1', 'IELTS 5,5', 'IELTS 6,0', 'IELTS 6,5', 'IELTS 7,0', 'IELTS 7,5'] },
        ],
      },
      {
        t: 'Qo‘shimcha',
        m: [
          { k: 'sport', t: 'Sport turi', tur: 'tanlov', l: ['Shug‘ullanmayman', 'Futbol', 'Voleybol', 'Basketbol', 'Kurash', 'Boks', 'Shaxmat', 'Suzish', 'Yengil atletika'] },
          { k: 'haydovchi', t: 'Haydovchilik', tur: 'tanlov', l: ['Yo‘q', 'B toifa', 'BC toifa'], yarim: true },
          { k: 'noutbuk', t: 'Noutbukingiz', tur: 'tanlov', l: HA_YOQ, qatiy: true, yarim: true },
          { k: 'namuna', t: 'Ishlaringiz namunasi', tur: 'matn', max: 200, min: 2, ph: 'Havola yoki “Yo‘q”' },
        ],
      },
      qoshimcha('bilim'),
    ],
  },
  {
    k: 'yutuq',
    t: 'Yutuq va tajriba',
    izoh: 'Hujjatini “Yutuqlarim” bo‘limida biriktirasiz',
    b: [
      {
        t: 'Yutuqlaringiz',
        m: [{ k: 'yutuq', t: 'Eng muhim yutuqlaringiz', tur: 'uzun', max: 1000, min: 3, ph: 'Olimpiada, tanlov, sport, ijod: nomi, natijasi va yili. Bo‘lmasa, “Yo‘q” deb yozing' }],
      },
      {
        t: 'Ilmiy va loyiha ishlari',
        m: [
          { k: 'maqola', t: 'Ilmiy maqolangiz', tur: 'tanlov', l: ['Yo‘q', '1 ta', '2–5 ta', '5 tadan ko‘p'], yarim: true },
          { k: 'startap', t: 'Startap, loyihangiz', tur: 'tanlov', l: ['Yo‘q', 'G‘oyam bor', 'Boshlaganman', 'Ishlayapti'], yarim: true },
        ],
      },
      {
        t: 'Jamoat ishlari',
        m: [
          { k: 'jamoat', t: 'Avval qayerda, nima qilgansiz', tur: 'uzun', max: 1000, min: 3, ph: 'Klub, tadbir, xayriya, volontyorlik. Bo‘lmasa, “Yo‘q” deb yozing' },
          { k: 'jamoa', t: 'Boshqargan jamoangiz', tur: 'tanlov', l: ['Boshqarmaganman', '5 kishigacha', '5–10 kishi', '10–30 kishi', '30 kishidan ko‘p'], yarim: true },
          { k: 'mukofot', t: 'Davlat mukofotingiz', tur: 'tanlov', l: ['Yo‘q', 'Zulfiya nomidagi davlat mukofoti', '“Mard o‘g‘lon” davlat mukofoti', '“Kelajak bunyodkori” medali'], yarim: true },
        ],
      },
      qoshimcha('yutuq'),
    ],
  },
  {
    k: 'maqsad',
    t: 'Faoliyat va maqsad',
    izoh: 'Ittifoqda nima qilmoqchisiz',
    b: [
      {
        t: 'Faoliyatingiz',
        m: [
          { k: 'yonalishlar', t: 'Qaysi ishlarda qatnashasiz', tur: 'kop', l: ['Ta’lim', 'IT va media', 'Ekologiya', 'Sport', 'Madaniyat', 'Tadbirkorlik', 'Ko‘ngillilik', 'Huquq', 'Ilm-fan', 'Zakovat', 'Kitobxonlik', 'Vatanparvarlik'] },
          { k: 'maqsad', t: 'Bir yillik maqsadingiz yoki loyihangiz', tur: 'uzun', max: 1000, min: 10 },
          { k: 'kutgan', t: 'Ittifoqdan nima kutasiz', tur: 'kop', l: ['Trening', 'Stajirovka', 'Grant', 'Ustoz', 'Xalqaro dastur', 'Ish', 'Yangi tanishlar'] },
        ],
      },
      {
        t: 'Tadbirlar uchun',
        m: [
          { k: 'soat', t: 'Haftada vaqtingiz', tur: 'tanlov', l: ['2 soatgacha', '2–5 soat', '5–10 soat', '10 soatdan ko‘p'], yarim: true },
          { k: 'kun', t: 'Qulay kunlaringiz', tur: 'tanlov', l: ['Ish kunlari', 'Dam olish kunlari', 'Istalgan kun', 'Kechqurun'], yarim: true },
          { k: 'safar', t: 'Safarga chiqasizmi', tur: 'tanlov', l: ['Ha, viloyatlarga', 'Ha, viloyat va xorijga', 'Yo‘q'], yarim: true },
          { k: 'kiyim', t: 'Kiyim o‘lchamingiz', tur: 'tanlov', l: ['XS', 'S', 'M', 'L', 'XL', 'XXL'], yarim: true },
          { k: 'sharoit', t: 'Alohida sharoit yoki parhez', tur: 'tanlov', l: ['Kerak emas'], maxfiy: true, izoh: 'Kerak bo‘lsa, “O‘zim yozaman”ni tanlab yozing' },
        ],
      },
      qoshimcha('maqsad'),
    ],
  },
  {
    k: 'loyiha',
    t: 'Tashabbusingiz',
    izoh: 'Amalga oshirgan loyihangiz haqida',
    dan: 'tashabbuskor',
    b: [
      {
        m: [
          { k: 'loyihaNomi', t: 'Loyihangiz nomi', tur: 'matn', max: 160, min: 3 },
          { k: 'loyihaNatija', t: 'Nima qilindi va natijasi', tur: 'uzun', max: 1500, min: 20 },
          { k: 'loyihaQamrov', t: 'Qamrab olgan yoshlar', tur: 'matn', max: 6, min: 1, raqam: true, yarim: true },
          { k: 'loyihaHavola', t: 'Tasdiqlovchi havola', tur: 'matn', max: 200, min: 2, ph: 'Havola yoki “Yo‘q”', yarim: true },
        ],
      },
      qoshimcha('loyiha'),
    ],
  },
  {
    k: 'peshqadam',
    t: 'Yetakchilik tajribasi',
    izoh: 'Yoshlarni qanday birlashtirgansiz',
    dan: 'peshqadam',
    b: [
      {
        m: [
          { k: 'mehnat', t: 'Mehnat faoliyatingiz', tur: 'uzun', max: 1500, min: 3, ph: 'Yillari, tashkiloti va vazifangiz. Bo‘lmasa, “Yo‘q” deb yozing' },
          { k: 'shogird', t: 'Shogirdlaringiz yoki jamoangiz', tur: 'uzun', max: 1000, min: 3 },
          { k: 'soha', t: 'Yetakchilik qilmoqchi bo‘lgan yo‘nalishingiz', tur: 'tanlov', l: ['Ta’lim', 'IT va media', 'Ekologiya', 'Sport', 'Madaniyat', 'Tadbirkorlik', 'Ko‘ngillilik', 'Huquq'] },
        ],
      },
      qoshimcha('peshqadam'),
    ],
  },
  {
    k: 'rozilik',
    t: 'Yaqinlar va rozilik',
    izoh: 'Oxirgi qadam',
    b: [
      { t: 'Favqulodda holatda bog‘lanamiz', m: [...yaqin(1), ...yaqin(2)] },
      {
        t: 'Ijtimoiy tarmoqlaringiz',
        m: [
          { k: 'instagram', t: 'Instagram', tur: 'matn', max: 80, min: 2, ph: '@nomi yoki “Yo‘q”', yarim: true },
          { k: 'linkedin', t: 'LinkedIn', tur: 'matn', max: 120, min: 2, ph: 'Havola yoki “Yo‘q”', yarim: true },
        ],
      },
      qoshimcha('rozilik'),
    ],
  },
]

/** Shu yoshgacha ota-ona yoki vasiyning yozma roziligi majburiy */
export const OTA_YOSHI = 18

/** Rozilik matni: o‘zgarsa, versiyasi ham almashadi, odam qaysi matnga rozi bo‘lgani saqlanadi */
export const ROZILIK_VERSIYA = '2026-12-31'
export const ROZILIKLAR = [
  { k: 'rozi', t: 'Shaxsiy ma’lumotlarim, jumladan millatim, faqat O‘zbekiston yoshlar ittifoqi faoliyati doirasida ishlatilishiga roziman: tadbir va safarlarni rasmiylashtirish, shartnoma tuzish, mukofot, grant va dasturlarga tavsiya etish.' },
  { k: 'roziSurat', t: 'Tadbirlardagi surat va videolarim Ittifoq sahifalarida e’lon qilinishiga roziman.' },
  { k: 'roziUstav', t: 'Ittifoq Ustavi bilan tanishdim. Ma’lumotlarim to‘g‘ri, o‘zgarsa, yangilayman.' },
] as const

/** Panel, Excel va ro‘yxatlarda savol emas, ma’lumot nomi turadi: “Millatingiz” → “Millati” */
const NOMI: Record<string, string> = {
  tugJoy: 'Tug‘ilgan joyi', millat: 'Millati', oila: 'Oilaviy holati', xorijPasport: 'Xorijga chiqish pasporti', tel2: 'Ikkinchi telefoni', aloqaVaqti: 'Bog‘lanish vaqti',
  viloyat: 'Doimiy viloyati', tuman: 'Doimiy tumani', mahalla: 'Doimiy mahallasi', uy: 'Doimiy uyi', turar: 'Toshkentda yashashi', toshTuman: 'Toshkentdagi tumani', toshMahalla: 'Toshkentdagi mahallasi', toshUy: 'Toshkentdagi manzili', qachongacha: 'Qachongacha yashaydi',
  avvalgi: 'Avval bitirgan joyi', oqiydi: 'Hozir o‘qishi', fakultet: 'Fakulteti', yonalish: 'Ta’lim yo‘nalishi', kurs: 'Kursi', bitirish: 'Bitiradigan yili', baho: 'O‘rtacha bahosi', stipendiya: 'Stipendiyasi', ish: 'Bandligi', tashkilot: 'Tashkiloti', vazifa: 'Vazifasi', reja: 'Bitirgandan keyingi rejasi',
  konikma: 'Ko‘nikmalari', kuchli: 'Eng kuchli ko‘nikmasi', tillar: 'Boshqa tillari', noutbuk: 'Noutbuki', namuna: 'Ishlari namunasi',
  yutuq: 'Yutuqlari', maqola: 'Ilmiy maqolasi', startap: 'Startapi, loyihasi', jamoat: 'Jamoat ishlari', jamoa: 'Boshqargan jamoasi', mukofot: 'Davlat mukofoti',
  yonalishlar: 'Qiziqqan yo‘nalishlari', maqsad: 'Bir yillik maqsadi', kutgan: 'Ittifoqdan kutgani', soat: 'Haftalik vaqti', kun: 'Qulay kunlari', safar: 'Safarga chiqishi', kiyim: 'Kiyim o‘lchami', sharoit: 'Alohida sharoit',
  loyihaNomi: 'Loyihasi nomi', loyihaNatija: 'Loyiha natijasi', mehnat: 'Mehnat faoliyati', shogird: 'Shogirdlari yoki jamoasi', soha: 'Yetakchilik yo‘nalishi', yaqin1Kim: '1-kishi kimligi', yaqin1Tel: '1-kishining telefoni', yaqin2Kim: '2-kishi kimligi', yaqin2Tel: '2-kishining telefoni',
}
export const maydonNomi = (m: Maydon) => NOMI[m.k] ?? (m.k.endsWith('Yana') ? 'Qo‘shimcha' : m.t)

export const HAMMA_MAYDON = QADAMLAR.flatMap((q) => q.b.flatMap((b) => b.m))
export const MAXFIY = new Set(HAMMA_MAYDON.filter((m) => m.maxfiy).map((m) => m.k))
export const variantlar = (m: Maydon, j: Javoblar): readonly string[] => (typeof m.l === 'function' ? m.l(j) : (m.l ?? []))
export const korinadi = (m: Maydon, j: Javoblar) => !m.shart || m.shart(j)
