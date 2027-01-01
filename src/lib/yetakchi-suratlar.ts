import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { sql } from '@payloadcms/db-postgres'
import type { Payload, PayloadRequest } from 'payload'

/**
 * OTT yetakchilarining yangi fonsiz suratlari (2026-12-01, 59 ta): public/img/yetakchilar/NN.webp
 * yetakchi F.I.Sh. bo'yicha topilib, uning media'dagi surati o'rniga yuklanadi (kichik nusxalari ham qayta yasaladi).
 * Yangi fayl nomi beriladi — brauzer keshidagi eski surat ko'rinib qolmasin. Takror ishga tushsa — o'tkazib yuboriladi.
 */
export const YANGI_SURATLAR: [string, string][] = [
  ['01', 'Safarov Daler Shuhrat o‘g‘li'],
  ['02', 'Tursunkulov Elbek Oybek o‘g‘li'],
  ['03', 'Mirzaxmedov Shoxruh Anvarovich'],
  ['04', 'Shaymardonov Shahboz Iskandar o‘g‘li'],
  ['05', 'Sobitov Mirshod Isoqjon o‘g‘li'],
  ['06', 'Abduraxmanov Abdulaziz Xujamurot o‘g‘li'],
  ['07', 'Eshbayeva Sevinchbonu Olim qizi'],
  ['08', 'Bo‘riyev Murodjon Ibragim o‘g‘li'],
  ['09', 'Turajanova Nilufar Elmurod qizi'],
  ['10', 'Xoltoyeva Shaxlo Shuxrat qizi'],
  ['11', 'To‘xtayev Ulug‘bek Husniddin o‘g‘li'],
  ['12', 'Mirsoliyev Jamshidbek Sohibjon o‘g‘li'],
  ['13', 'Tursunpo‘latov Izzatullo Ibrohimjon o‘g‘li'],
  ['14', 'Qo‘chqarov Urolboy Xolmurod o‘g‘li'],
  ['15', 'Boboyev Jahongir Mirsodiq o‘g‘li'],
  ['16', 'Xo‘jamurodov Surxonbek Xusan o‘g‘li'],
  ['17', 'Eshmatov Alisher Shavkat o‘g‘li'],
  ['18', 'Anarbayeva Gulsara Dilshod qizi'],
  ['20', 'Zokirjonov Muhammadzoir Zoxidjon o‘g‘li'],
  ['22', 'Islomova Sevinch Botirjon qizi'],
  ['23', 'Sobirov Umarjon Umid o‘g‘li'],
  ['26', 'Sultonaliyev Xusanboy Sultonali o‘g‘li'],
  ['27', 'Nodirov Bexzod Baxodirovich'],
  ['29', 'Sufyanov Daler Ravshanovich'],
  ['30', 'Muminov Islomjon Nozimjonovich'],
  ['31', 'Olimbayev Muhammadaziz G‘ulomjon o‘g‘li'],
  ['32', 'Mamasoatov Asliddin Xasanovich'],
  ['33', 'Gordiyenko Anastasiya Aleksandrovna'],
  ['34', 'Nuraliyeva Malika Nizomjonovna'],
  ['36', 'Raximov Doston Doniyor o‘g‘li'],
  ['38', 'Abduvoxidov Abduazim Abdubori o‘g‘li'],
  ['41', 'Abdurasulov Javoxirxon Buzruk o‘g‘li'],
  ['43', 'Dalibayeva Shaxzoda Oralboy qizi'],
  ['45', 'Abdisalomova Ra’no Komil qizi'],
  ['49', 'Saidanvarxo‘jayeva Farzona Saydiabror qizi'],
  ['51', 'Xabibullayev Boburmirzo Baxtiyor o‘g‘li'],
  ['52', 'Obidov Mustafojon Qurbonzoda'],
  ['54', 'Pulatov Shaxzodjon Siyovush o‘g‘li'],
  ['55', 'Jalilov Abdulvosidxon Muhammad o‘g‘li'],
  ['57', 'Maxammadjonov Oyatillo Dilshod o‘g‘li'],
  ['58', 'Mamatov Sherxon Nurali o‘g‘li'],
  ['59', 'Sultonov Abdurahmon Abduqodirovich'],
  ['60', 'Mahmudjonov Muhammad Ali Shuhratjon o‘g‘li'],
  ['61', 'Nasirova Asilbegim Jura’tovna'],
  ['64', 'Qayumjonov Faridun Oxunjonovich'],
  ['65', 'Halimov Humoyun Shavkatjon o‘g‘li'],
  ['66', 'Rasulov Javoxirbek Yaxyobek o‘g‘li'],
  ['67', 'Nosirjonov Muxammadamin Sunnatjon o‘g‘li'],
  ['69', 'Qilichev Bunyod Ziyodulla o‘g‘li'],
  ['70', 'Ashirbayev Avazbek Asanovich'],
  ['71', 'Olimjonov Azizbek Oybek o‘g‘li'],
  ['72', 'Badriddinova Nurixon Badriddin qizi'],
  ['73', 'Meymonova Ruxshona Xudoyberdiyevna'],
  ['76', 'Ikromov Husan Ali o‘g‘li'],
  ['77', 'Baxodirov Shavkatjon Toxirjon o‘g‘li'],
  ['78', 'Jamolov Asadbek Jo‘rabek o‘g‘li'],
  ['83', 'Muhammadov Mustafo Ma’rufovich'],
  ['84', 'Kurbanaliyev Sardor Alidjonovich'],
  ['86', 'Xomidov Azizbek Sherzod o‘g‘li'],
]

/** Bitta surat: public/ ichidagi fayl, qaysi to'plamdagi kim (F.I.Sh.), media'dagi yangi fayl nomi (kengaytmasiz) */
export type Surat = { file: string; collection: 'otts' | 'staff'; name: string; out: string }

/**
 * 2026-12-03/04: yana 2 yetakchi va 4 xodim (Telegram orqali kelgan zip'lar) + 59 yetakchining suratlari qayta —
 * endi qirqilmagan to'liq kadr (qo'l va gavda kesilmaydi; asl 3:4 nisbat saytdagi joyga aynan mos).
 * Fayl nomi yana yangi (`-t-`) — avvalgi qirqilgan nusxa brauzer keshida qolib ketmasin.
 */
export const YANGI_SURATLAR_2: Surat[] = [
  ...YANGI_SURATLAR.map(([num, name]): Surat => ({
    file: `img/yetakchilar/${num}.webp`,
    collection: 'otts',
    name,
    out: `ott-yetakchi-t-${num}`,
  })),
  {
    file: 'img/yetakchilar/25.webp',
    collection: 'otts',
    name: 'Xakimov Abdufattoh Abdujalil o‘g‘li',
    out: 'ott-yetakchi-t-25',
  },
  {
    file: 'img/yetakchilar/56.webp',
    collection: 'otts',
    name: 'Usmonov Zuxriddin Jaxongirovich',
    out: 'ott-yetakchi-t-56',
  },
  {
    file: 'img/xodimlar/anvarov.webp',
    collection: 'staff',
    name: 'Anvarov Shukurulloxon Maqsudxon o‘g‘li',
    out: 'kengash-xodim-t-anvarov',
  },
  {
    file: 'img/xodimlar/joraboyev.webp',
    collection: 'staff',
    name: 'Jo‘raboyev Mavlonbek Zafarjon o‘g‘li',
    out: 'kengash-xodim-t-joraboyev',
  },
  {
    file: 'img/xodimlar/ismoilov.webp',
    collection: 'staff',
    name: 'Ismoilov Sarvar Umar o‘g‘li',
    out: 'kengash-xodim-t-ismoilov',
  },
  {
    file: 'img/xodimlar/o-temirov.webp',
    collection: 'staff',
    name: 'Temirov Og‘abek Fazliddin o‘g‘li',
    out: 'kengash-xodim-t-o-temirov',
  },
]

/** 2026-12-14: xodimning yangi, retush qilingan surati (yashil fon oq rangga almashtirilgan) */
export const YANGI_SURATLAR_3: Surat[] = [
  {
    file: 'img/xodimlar/joraboyev-2.webp',
    collection: 'staff',
    name: 'Jo‘raboyev Mavlonbek Zafarjon o‘g‘li',
    out: 'kengash-xodim-v-joraboyev',
  },
]

/** 2026-12-14: yana bir xodimning yangi surati (bayroqli fon oq rangga almashtirilgan) */
export const YANGI_SURATLAR_4: Surat[] = [
  {
    file: 'img/xodimlar/rashidov.webp',
    collection: 'staff',
    name: 'Rashidov Kamoliddin Sayfiddin o‘g‘li',
    out: 'kengash-xodim-t-rashidov',
  },
]

type Img = { id: number; filename?: string } | number | null | undefined

/**
 * F.I.Sh. bo'yicha yetakchi (otts → leader.img) yoki xodim (staff → img) topiladi va uning media'dagi surati
 * yangi fayl bilan almashtiriladi. Yangi fayl nomi beriladi — brauzer keshidagi eski surat ko'rinib qolmasin.
 * Allaqachon almashtirilgani (fayl nomi `out` bilan boshlanadi) o'tkazib yuboriladi.
 */
export async function suratlarniAlmashtir(
  payload: Payload,
  items: Surat[],
  req?: Partial<PayloadRequest>,
) {
  let n = 0
  // har ishga tushishda alohida, tasodifiy nomli vaqtinchalik papka (umumiy /tmp da oldindan ma'lum nom ishlatilmaydi)
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'surat-'))
  try {
    for (const it of items) {
      const src = path.join(process.cwd(), 'public', it.file)
      if (!fs.existsSync(src)) {
        payload.logger.warn(`[suratlar] fayl topilmadi: ${src}`)
        continue
      }
      const field = it.collection === 'otts' ? 'leader.name' : 'name'
      const found = await payload.find({
        collection: it.collection,
        where: { [field]: { equals: it.name } },
        limit: 1,
        depth: 1,
        locale: 'uz',
        req,
        overrideAccess: true,
      })
      const doc = found.docs[0] as { img?: Img; leader?: { img?: Img } } | undefined
      const img = it.collection === 'otts' ? doc?.leader?.img : doc?.img
      if (!img || typeof img !== 'object') {
        payload.logger.warn(`[suratlar] kishi yoki surati topilmadi: ${it.name}`)
        continue
      }
      if (img.filename?.startsWith(it.out)) continue
      const tmp = path.join(dir, `${it.out}.webp`)
      fs.copyFileSync(src, tmp, fs.constants.COPYFILE_EXCL)
      await payload.update({
        collection: 'media',
        id: img.id,
        data: {},
        filePath: tmp,
        req,
        overrideAccess: true,
      })
      n++
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
  payload.logger.info(`[suratlar] ${n} ta surat almashtirildi`)
  return n
}

/** 2026-12-01 dagi 59 ta yetakchi (20261201_120000 migratsiyasi) */
export const yetakchiSuratlariniAlmashtir = (payload: Payload, req?: Partial<PayloadRequest>) =>
  suratlarniAlmashtir(
    payload,
    YANGI_SURATLAR.map(([num, name]) => ({
      file: `img/yetakchilar/${num}.webp`,
      collection: 'otts',
      name,
      out: `ott-yetakchi-${num}`,
    })),
    req,
  )

/**
 * Baza noldan qurilyaptimi. Surat migratsiyalari Payload orqali ishlaydi va jadvalning hozirgi ko‘rinishini talab qiladi, noldan qurishda esa
 * undagi ustunlar hali qo‘shilmagan bo‘ladi: almashtiradigan surat ham yo‘q, shuning uchun ular o‘tkazib yuboriladi.
 */
export const yangiBaza = async (db: { execute: (q: ReturnType<typeof sql>) => Promise<{ rows: unknown[] }> }): Promise<boolean> =>
  !(await db.execute(sql`SELECT 1 FROM information_schema.columns WHERE table_name = 'otts' AND column_name = 'students'`)).rows.length
