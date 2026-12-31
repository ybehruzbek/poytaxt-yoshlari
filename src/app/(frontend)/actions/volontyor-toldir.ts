'use server'

import { headers } from 'next/headers'
import { after } from 'next/server'
import { getPayload } from 'payload'

import { tokenBoyicha } from '@/lib/guvohnoma/hujjat'
import { navbatda, suratNavbatiTola } from '@/lib/guvohnoma/navbat'
import { oxshashSuratlar, suratIzi } from '@/lib/guvohnoma/surat-izi'
import { birovniki, cheklovXatosi } from '@/lib/guvohnoma/surat-cheklov'
import { SURAT_MAX, suratTasdiqXatosi, suratTayyorla } from '@/lib/guvohnoma/surat'
import { volBer, VOL_TABRIK, volYubor, YOSH_XATOSI, yoshCheklovi } from '@/lib/guvohnoma/volontyor'
import { suratOchir, suratSaqla, volShaxs } from '@/lib/guvohnoma/volontyor-ariza'
import { birmaBir } from '@/lib/guvohnoma/takror'
import { tekis } from '@/lib/qidir'
import { logError } from '@/lib/log-error'
import { clientIp, rateLimited } from '@/lib/rate-limit'
import { tasdiqlangan } from '@/lib/tgchat/tasdiq'
import config from '@/payload.config'

/** Eski shaklda ariza bergan volontyor guvohnoma uchun yetishmayotgan ma’lumotini to‘ldiradi */
export async function volontyorToldir(token: string, fd: FormData): Promise<{ ok: boolean; message: string }> {
  const f = fd.get('photo')
  if (typeof token !== 'string') return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  if (rateLimited(clientIp(await headers()), 'kalit')) return { ok: false, message: 'Urinishlar soni belgilangan chegaradan oshdi. Iltimos, birozdan keyin qayta yuboring.' }
  const h = await tokenBoyicha(token)
  if (h?.tur !== 'volontyor' || h.m.certNo || h.m.status !== 'qabul') return { ok: false, message: 'Ma’lumot to‘ldirilgan yoki havola amal qilmaydi. Sahifani yangilang.' }
  const tg = await tasdiqlangan(String(fd.get('tgToken') ?? '')).catch(() => null)
  if (!tg || tg.chat.id !== h.m.tgChat) return { ok: false, message: 'Ariza bergan Telegram hisobingizni tasdiqlang.' }
  const s = volShaxs(fd)
  const xato = Object.values(s.errors)[0]
  if (xato) return { ok: false, message: xato }
  const taqiq = await yoshCheklovi(s.data.birthDate)
  if (h.m.dirs.split('; ').every((d) => taqiq.has(d))) return { ok: false, message: YOSH_XATOSI }
  if (!(f instanceof File) || !f.size) return { ok: false, message: 'Suratingizni yuklang.' }
  if (f.size > SURAT_MAX) return { ok: false, message: 'Surat hajmi 8 MB dan oshmasin.' }
  const belgi = suratTasdiqXatosi(fd)
  if (belgi) return { ok: false, message: belgi }
  if (suratNavbatiTola()) return { ok: false, message: 'Hozir arizalar soni ko‘p. Iltimos, bir daqiqadan keyin qayta yuboring.' }
  const r = await navbatda(() => suratTayyorla(f), 'surat')
  if ('xato' in r) return { ok: false, message: r.xato }
  const iz = await suratIzi(r.surat, Buffer.from(await f.arrayBuffer()))
  const chek = await cheklovXatosi(tg.chat.id, iz)
  if (chek) return { ok: false, message: chek }
  if (!(await tg.ishlat().catch(() => false))) return { ok: false, message: 'Bu tasdiq ishlatilgan. Telegram hisobingizni qayta tasdiqlang.' }
  const { id } = h.m
  let photo: number | undefined
  try {
    const payload = await getPayload({ config })
    return await birmaBir(async () => {
      const v = await payload.findByID({ collection: 'volunteers', id, depth: 0, overrideAccess: true })
      if (v.certNo || v.status !== 'qabul' || v.tgChat !== tg.chat.id) return { ok: false, message: 'Ma’lumot to‘ldirilgan yoki havola amal qilmaydi. Sahifani yangilang.' }
      // Kengash qabul qilgan odamning o‘zimi: arizadagi ismi va tug‘ilgan yili bilan solishtiriladi
      const eski = tekis(v.name).split(' ')
      const mos = [s.data.lastName, s.data.firstName].some((x) => eski.includes(tekis(x)))
      if (!mos || v.birthYear !== s.data.birthYear) return { ok: false, message: 'Ism yoki tug‘ilgan yil arizangizdagidan farq qiladi. Xato bo‘lsa, botga yozing, Kengash uni to‘g‘rilaydi.' }
      const oxshash = await oxshashSuratlar(payload, iz)
      if (oxshash.length && (await birovniki(oxshash, tg.chat.id))) return { ok: false, message: 'Bu suratni qo‘yib bo‘lmaydi. O‘zingizning boshqa suratingizni yuklang yoki Kengashga murojaat qiling.' }
      photo = await suratSaqla(payload, r.surat, iz)
      await payload.update({ collection: 'volunteers', id, data: { ...s.data, photo }, overrideAccess: true })
      const y = await volBer(payload, id)
      if (y) after(() => volYubor(y, VOL_TABRIK))
      return { ok: true, message: 'Guvohnomangiz tayyor.' }
    })
  } catch (e) {
    logError('volontyor-toldir', e)
    await tg.qaytar()
    await suratOchir(photo)
    return { ok: false, message: 'Saqlab bo‘lmadi. Iltimos, keyinroq qayta urinib ko‘ring.' }
  }
}
