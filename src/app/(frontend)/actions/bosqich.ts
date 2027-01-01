'use server'

import { sql } from '@payloadcms/db-postgres'
import { headers } from 'next/headers'
import { after } from 'next/server'
import { getPayload } from 'payload'

import { APPEAL_FILE_MAX, APPEAL_FILE_TYPES } from '@/collections/Appeals'
import { yuqoriBosqichlar } from '@/lib/guvohnoma/bosqich'
import { darajaNomi, FAOL_SHARTI, guvohnomaHolati } from '@/lib/guvohnoma/daraja'
import { tokenBoyicha } from '@/lib/guvohnoma/hujjat'
import { bugunSana } from '@/lib/guvohnoma/muddat'
import { amaldagiYetakchi } from '@/lib/guvohnoma/rahbar'
import { sessiyaYetakchisi } from '@/lib/guvohnoma/yetakchi-sessiya'
import { yangiEgasi } from '@/lib/kabinet/sessiya'
import { logError } from '@/lib/log-error'
import { clientIp, rateLimited } from '@/lib/rate-limit'
import { SITE } from '@/lib/seo'
import { obunaXatosi } from '@/lib/tgchat/obuna'
import { xabarBer } from '@/lib/tgchat/guvohnoma'
import { tasdiqlangan } from '@/lib/tgchat/tasdiq'
import { drizzle } from '@/lib/tgchat/yozish'
import config from '@/payload.config'

type R = { ok: boolean; message: string; tasdiq?: boolean }
const FAYL = /\.(pdf|jpe?g|png|webp|docx?)$/i
const xato = (message: string): R => ({ ok: false, message })

/** A’zo keyingi bosqichga ariza beradi: qilgan ishi va dalil fayllari bilan */
export async function bosqichAriza(token: string, fd: FormData): Promise<R> {
  if (typeof token !== 'string') return xato('Noto‘g‘ri so‘rov.')
  const text = String(fd.get('text') ?? '').trim()
  const files = fd.getAll('files').filter((f): f is File => f instanceof File && f.size > 0)
  if (text.length < 30 || text.length > 3000) return xato('Qilgan ishlaringizni kamida 30 ta belgi bilan yozing.')
  if (files.length > 3) return xato('Ko‘pi bilan 3 ta fayl biriktiring.')
  if (files.reduce((s, f) => s + f.size, 0) > APPEAL_FILE_MAX) return xato('Fayllarning umumiy hajmi 10 MB dan oshmasin.')
  if (files.some((f) => !APPEAL_FILE_TYPES.includes(f.type) || !FAYL.test(f.name))) return xato('Faqat PDF, JPG, PNG, WEBP yoki Word fayl biriktiring.')
  if (rateLimited(clientIp(await headers()), 'kalit')) return xato('Yuborish urinishlari soni belgilangan chegaradan oshdi. Iltimos, birozdan keyin qayta yuboring.')

  const h = await tokenBoyicha(token)
  if (h?.tur !== 'azo' || guvohnomaHolati(h.m, bugunSana()) !== 'haqiqiy') return xato('Guvohnoma topilmadi yoki amal qilmaydi.')
  const m = h.m
  // havolani bilgan begona a’zo nomidan ariza bermasin: guvohnoma bog‘langan Telegram hisobi tasdiqlanadi.
  // Shaxsiy kabinetga hozirgina kirgan egasidan qayta so‘ralmaydi
  if (typeof m.tgChat !== 'number') return xato('Guvohnomangizga Telegram hisobi bog‘lanmagan. Bosqichga ariza berish uchun Kengashga murojaat qiling.')
  const oz = await yangiEgasi(m.tgChat)
  const tg = oz ? { chat: oz, ishlat: async () => true, qaytar: async () => null } : await tasdiqlangan(String(fd.get('tgToken') ?? '')).catch(() => null)
  if (!tg || tg.chat.id !== m.tgChat) return { ...xato('Guvohnomangiz bog‘langan Telegram hisobini tasdiqlang.'), tasdiq: true }
  const level = yuqoriBosqichlar(m.level).find((d) => d.v === fd.get('level'))?.v
  if (!level) return xato('Bosqichni tanlang.')
  if (level === 'faol' && fd.get('shart') !== 'ha') return xato(FAOL_SHARTI)

  const payload = await getPayload({ config })
  const obuna = await obunaXatosi(tg.chat, 'ariza')
  if (obuna) return xato(obuna)
  const oy = new Date(Date.now() - 30 * 24 * 3600_000).toISOString()
  const son = await payload.count({ collection: 'level-requests', where: { and: [{ member: { equals: m.id } }, { createdAt: { greater_than: oy } }] }, overrideAccess: true })
  if (son.totalDocs >= 3) return xato('Bir oyda ko‘pi bilan 3 marta ariza berish mumkin.')

  if (!(await tg.ishlat().catch(() => false))) return { ...xato('Bu tasdiq ishlatilgan. Telegram hisobingizni qayta tasdiqlang.'), tasdiq: true }

  const ids: number[] = []
  try {
    for (const f of files) {
      const d = await payload.create({ collection: 'appeal-files', data: {}, file: { data: Buffer.from(await f.arrayBuffer()), mimetype: f.type, name: f.name.slice(-120), size: f.size }, overrideAccess: true })
      ids.push(d.id)
    }
    // o‘quvchi va ishlaydigan a’zoda OTT yetakchisi yo‘q; yetakchi o‘ziga tavsiya bermaydi — ariza to‘g‘ri Kengashga boradi
    const talaba = m.band !== 'oquvchi' && m.band !== 'ishlaydi'
    const y = talaba ? await amaldagiYetakchi(m.place) : null
    const yetakchi = y && !(m.tgChat && y.tgChat === m.tgChat) && y.phone !== m.phone ? y : null
    await payload.create({
      collection: 'level-requests',
      data: { status: yetakchi ? 'tavsiya' : 'yangi', member: m.id, name: m.name, place: m.place, from: m.level ?? 'azo', level, text, files: ids, openKey: `a${m.id}` },
      overrideAccess: true,
    })
    after(async () => {
      if (typeof m.tgChat === 'number') await xabarBer(m.tgChat, `“${darajaNomi(level)}” bosqichiga arizangiz qabul qilindi. ${yetakchi ? 'Uni avval oliy ta’lim tashkilotingizning yoshlar yetakchisi, so‘ng Kengash ko‘rib chiqadi.' : 'Uni Kengash ko‘rib chiqadi.'} Natija shu yerga keladi.`)
      if (typeof yetakchi?.tgChat === 'number') await xabarBer(yetakchi.tgChat, `“${darajaNomi(level)}” bosqichiga yangi ariza: ${m.name}. Tavsiyangiz kerak.`, [{ text: 'Ko‘rib chiqish', url: `${SITE}/uz/yetakchi?bolim=bosqichlar` }])
    })
    return { ok: true, message: 'Arizangiz qabul qilindi.' }
  } catch (e) {
    await tg.qaytar().catch(() => null)
    for (const id of ids) await payload.delete({ collection: 'appeal-files', id, overrideAccess: true }).catch(() => {})
    const ochiq = await payload.count({ collection: 'level-requests', where: { openKey: { equals: `a${m.id}` } }, overrideAccess: true }).catch(() => null)
    if (ochiq?.totalDocs) return xato('Avvalgi arizangiz hali ko‘rib chiqilmoqda.')
    if (ids.length < files.length && (e as Error)?.name === 'ValidationError') return xato(`“${files[ids.length].name.slice(-60)}” fayli shikastlangan yoki uning turi mos emas. Boshqa fayl biriktiring.`)
    logError('bosqich-ariza', e)
    return xato('Arizani saqlab bo‘lmadi. Iltimos, keyinroq qayta urinib ko‘ring.')
  }
}

/** OTT yetakchisining tavsiyasi. Yakuniy qarorni Kengash qabul qiladi, shuning uchun ikkala javobda ham ariza Kengashga o‘tadi. */
export async function bosqichTavsiya(id: number, ha: boolean, izohIn: string): Promise<R> {
  if (!Number.isSafeInteger(id) || typeof ha !== 'boolean' || typeof izohIn !== 'string') return xato('Noto‘g‘ri so‘rov.')
  const izoh = izohIn.trim().slice(0, 500)
  if (!ha && izoh.length < 5) return xato('Tavsiya bermaslik sababini yozing.')
  try {
    const y = await sessiyaYetakchisi()
    if (!y) return xato('Bu amal faqat amaldagi yoshlar yetakchisiga ruxsat etilgan.')
    const r = await (await drizzle()).execute(sql`UPDATE "level_requests" SET "status" = 'yangi', "leader_review" = ${ha ? 'ha' : 'yoq'}::"enum_level_requests_leader_review", "leader_note" = ${izoh || null}, "updated_at" = now()
      WHERE "id" = ${id} AND "status" = 'tavsiya' AND "place" = ${y.place} RETURNING "id"`)
    if (!r.rows.length) return xato('Bu ariza allaqachon ko‘rib chiqilgan.')
    return { ok: true, message: ha ? 'Tavsiyangiz Kengashga yuborildi.' : 'Javobingiz Kengashga yuborildi.' }
  } catch (e) {
    logError('bosqich-tavsiya', e)
    return xato('Amalni bajarib bo‘lmadi. Iltimos, keyinroq qayta urinib ko‘ring.')
  }
}
