import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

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

const PREFIX = 'ott-yetakchi-'

export async function yetakchiSuratlariniAlmashtir(
  payload: Payload,
  req?: Partial<PayloadRequest>,
) {
  let n = 0
  // har ishga tushishda alohida, tasodifiy nomli vaqtinchalik papka (umumiy /tmp da oldindan ma'lum nom ishlatilmaydi)
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'yetakchi-'))
  try {
    for (const [num, name] of YANGI_SURATLAR) {
      const src = path.join(process.cwd(), 'public/img/yetakchilar', `${num}.webp`)
      if (!fs.existsSync(src)) {
        payload.logger.warn(`[yetakchi suratlari] fayl topilmadi: ${src}`)
        continue
      }
      const ott = await payload.find({
        collection: 'otts',
        where: { 'leader.name': { equals: name } },
        limit: 1,
        depth: 1,
        locale: 'uz',
        req,
        overrideAccess: true,
      })
      const img = (
        ott.docs[0] as { leader?: { img?: { id: number; filename?: string } | null } } | undefined
      )?.leader?.img
      if (!img || typeof img !== 'object') {
        payload.logger.warn(`[yetakchi suratlari] yetakchi yoki surati topilmadi: ${name}`)
        continue
      }
      if (img.filename?.startsWith(PREFIX)) continue
      const tmp = path.join(dir, `${PREFIX}${num}.webp`)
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
  payload.logger.info(`[yetakchi suratlari] ${n} ta surat almashtirildi`)
  return n
}
