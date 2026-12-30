'use server'

import { headers } from 'next/headers'
import { after } from 'next/server'
import { getPayload } from 'payload'

import { guvohnomaHolati } from '@/lib/guvohnoma/daraja'
import { tokenBoyicha } from '@/lib/guvohnoma/hujjat'
import { bugunSana } from '@/lib/guvohnoma/muddat'
import { boshqaGuvohnoma, tahrirTekshir } from '@/lib/guvohnoma/tahrir'
import { malumotOl, ozgarishlar } from '@/lib/guvohnoma/tahrir-matn'
import { birmaBir, TUZATISH } from '@/lib/guvohnoma/takror'
import { joyOqi } from '@/lib/joy'
import { yangiEgasi } from '@/lib/kabinet/sessiya'
import { logError } from '@/lib/log-error'
import { clientIp, rateLimited } from '@/lib/rate-limit'
import { xabarBer } from '@/lib/tgchat/guvohnoma'
import { tasdiqlangan } from '@/lib/tgchat/tasdiq'
import config from '@/payload.config'

type R = { ok: boolean; message: string; tasdiq?: boolean }
const str = (v: FormDataEntryValue | null) => (typeof v === 'string' ? v : '')

/** A’zo o‘z ma’lumotini tuzatishga yuboradi: har qanday o‘zgarish faqat administrator tasdiqlagandan keyin kuchga kiradi. Guvohnoma bog‘langan Telegram hisobi tasdiqlanadi, raqami o‘zgarmaydi */
export async function malumotTuzat(token: string, fd: FormData): Promise<R> {
  if (typeof token !== 'string') return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  if (rateLimited(clientIp(await headers()), 'kalit')) return { ok: false, message: 'Urinishlar soni belgilangan chegaradan oshdi. Iltimos, birozdan keyin qayta yuboring.' }
  const h = await tokenBoyicha(token)
  if (h?.tur !== 'azo' || guvohnomaHolati(h.m, bugunSana()) !== 'haqiqiy') return { ok: false, message: 'Guvohnoma topilmadi yoki amal qilmaydi.' }
  if (typeof h.m.tgChat !== 'number') return { ok: false, message: 'Guvohnomangizga Telegram hisobi bog‘lanmagan. Tuzatish uchun Kengashga murojaat qiling.' }
  // avval egasi ekani tekshiriladi: xato yozuvlari orqali ma’lumotni taxmin qilib bo‘lmasin
  // shaxsiy kabinetga hozirgina kirgan egasi Telegramni qayta tasdiqlamaydi
  const oz = await yangiEgasi(h.m.tgChat)
  const tg = oz ? { chat: oz, ishlat: async () => true, qaytar: async () => null } : await tasdiqlangan(str(fd.get('tgToken'))).catch(() => null)
  if (!tg || tg.chat.id !== h.m.tgChat) return { ok: false, message: 'Guvohnomangiz bog‘langan Telegram hisobini tasdiqlang.', tasdiq: true }
  const asl = malumotOl(h.m)
  const joy = fd.get('joyAlmash') === 'on' ? await joyOqi(fd) : null
  if (joy && 'xato' in joy) return { ok: false, message: joy.xato }
  // Kengash hali ko‘rmagan so‘rov bo‘lsa, yangisi uning ustiga yoziladi: bu safar tegilmagan maydonlardagi tuzatish yo‘qolmaydi
  const oldingi = (await (await getPayload({ config })).find({ collection: 'memberships', where: { and: [{ dupOf: { equals: h.m.id } }, { status: { equals: 'tekshir' } }, { checkReason: { equals: TUZATISH } }, { certNo: { exists: false } }] }, sort: '-createdAt', limit: 1, depth: 0, pagination: false, overrideAccess: true })).docs[0]
  const kutgan = oldingi ? malumotOl(oldingi) : asl
  const t = await tahrirTekshir({ ...kutgan, ...Object.fromEntries(['lastName', 'firstName', 'patronymic', 'birthDate', 'gender'].map((k) => {
    const y = str(fd.get(k))
    return [k, y === (asl as Record<string, string>)[k] ? (kutgan as Record<string, string>)[k] : y]
  })), email: str(fd.get('email')).trim() || kutgan.email, ...(joy ? { ...joy.joy, region: joy.joy.region ?? '' } : {}) }, false, h.m.tgChat)
  if ('xato' in t) return { ok: false, message: t.xato }
  if (!ozgarishlar(asl, t.data).length) return { ok: false, message: 'Hech narsa o‘zgarmadi.' }

  if (!(await tg.ishlat().catch(() => false))) return { ok: false, message: 'Bu tasdiq ishlatilgan. Telegram hisobingizni qayta tasdiqlang.' }
  const { id } = h.m
  try {
    const payload = await getPayload({ config })
    return await birmaBir(async (): Promise<R> => {
      const m = await payload.findByID({ collection: 'memberships', id, depth: 0, overrideAccess: true })
      if (guvohnomaHolati(m, bugunSana()) !== 'haqiqiy' || m.tgChat !== tg.chat.id) return { ok: false, message: 'Guvohnoma topilmadi yoki amal qilmaydi.' }
      if (!ozgarishlar(m, t.data).length) return { ok: false, message: 'Hech narsa o‘zgarmadi.' }
      // boshqa a’zo bilan mos kelsa ham arizachiga aytilmaydi, xodim sababini ko‘radi
      const boshqa = await boshqaGuvohnoma(payload, id, t.data)
      // avvalgi ko‘rilmagan so‘rov yangisi bilan almashadi
      await payload.delete({ collection: 'memberships', where: { and: [{ dupOf: { equals: id } }, { status: { equals: 'tekshir' } }, { checkReason: { equals: TUZATISH } }, { certNo: { exists: false } }] }, overrideAccess: true })
      const { data } = t
      await payload.create({
        collection: 'memberships',
        data: {
          ...data,
          gender: data.gender as 'erkak' | 'ayol',
          citizenship: data.citizenship as 'uz' | 'yoq',
          band: data.band as 'talaba' | 'oquvchi' | 'ishlaydi',
          email: data.email || undefined,
          name: [data.lastName, data.firstName, data.patronymic].join(' '),
          birthYear: Number(data.birthDate.slice(0, 4)),
          phone: m.phone,
          tgChat: m.tgChat,
          status: 'tekshir',
          dupOf: id,
          checkReason: TUZATISH,
          note: boshqa ? `Diqqat: shu ism va sana bilan boshqa guvohnoma bor: ${boshqa.certNo}.` : undefined,
        },
        overrideAccess: true,
      })
      after(() => xabarBer(tg.chat.id, 'Ma’lumotni tuzatish so‘rovingiz Kengashga yuborildi. Tasdiqlangach, to‘g‘rilangan guvohnomangiz shu yerga keladi, raqami o‘zgarmaydi.'))
      return { ok: true, message: 'So‘rovingiz Kengashga yuborildi. Tasdiqlangach, to‘g‘rilangan guvohnomangiz Telegramingizga keladi.' }
    })
  } catch (e) {
    logError('tuzatish', e)
    await tg.qaytar()
    return { ok: false, message: 'Saqlab bo‘lmadi. Iltimos, keyinroq qayta urinib ko‘ring.' }
  }
}
