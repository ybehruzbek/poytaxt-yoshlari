'use server'

import { revalidatePath } from 'next/cache'
import { after } from 'next/server'

import { toJoriyAlifbo } from '@/lib/alifbo'
import { guvohnomaHolati } from '@/lib/guvohnoma/daraja'
import { KURSLAR, talimTogri, yonalishNomi } from '@/lib/guvohnoma/kengash-nomi'
import { FAKULTET_MAX, YETAKCHI_KORADI } from '@/lib/guvohnoma/lavozim'
import { bugunSana } from '@/lib/guvohnoma/muddat'
import { fakultetAniqla, oxshashMatni } from '@/lib/guvohnoma/nom-mos'
import { ISM, ismJoriy } from '@/lib/guvohnoma/surat'
import { ismShakli, otaIsmi } from '@/lib/ism'
import { kabinetChat, yangiEgasi } from '@/lib/kabinet/sessiya'
import { logError } from '@/lib/log-error'
import { rateLimited } from '@/lib/rate-limit'
import { isJins } from '@/lib/shaxs'
import { xabarBer } from '@/lib/tgchat/guvohnoma'
import { db } from '@/lib/tgchat/yozish'
import { tayyorFakultetlar } from '@/lib/yetakchi/fakultet'
import type { Farq } from '@/lib/yetakchi/malumot'
import { joyTogri } from '@/lib/yetakchi/orin'
import { ozSorovOch } from '@/lib/yetakchi/oz-sorov'

type R = { ok: boolean; message: string }
const xato = (message: string): R => ({ ok: false, message })
const satr = (fd: FormData, k: string, max: number) => (typeof fd.get(k) === 'string' ? String(fd.get(k)).slice(0, max).replace(/\s+/g, ' ').trim() : '')

/** Koordinator o‘z ma’lumotini to‘g‘rilashga yuboradi. Faoliyat turi, tashkiloti, sanasi va raqami bu yerda o‘zgarmaydi */
export async function koordinatorTuzatSora(id: number, fd: FormData): Promise<R> {
  try {
    const c = await kabinetChat()
    if (!c) return xato('Kabinetga qayta kiring.')
    if (rateLimited(String(c.id), 'yutuq')) return xato('Amallar soni ko‘p. Birozdan keyin qayta urinib ko‘ring.')
    const o = Number.isSafeInteger(id) ? await (await db()).findByID({ collection: 'officers', id, depth: 0, overrideAccess: true, disableErrors: true }) : null
    if (!o || o.tgChat !== c.id || o.status !== 'qabul' || !o.certNo || !YETAKCHI_KORADI.includes(o.post) || guvohnomaHolati(o, bugunSana()) !== 'haqiqiy') return xato('Amaldagi koordinator guvohnomasi topilmadi.')

    // a’zo ma’lumotini tuzatishdagi kabi: ochiq qolgan eski sessiya bilan so‘rov yuborib bo‘lmaydi
    if (!(await yangiEgasi(c.id))) return xato('Xavfsizlik uchun kabinetga qayta kiring: botga /kabinet deb yozib, “Kabinetni ochish” tugmasini bosing.')

    const [lastName, firstName] = ['lastName', 'firstName'].map((k) => ismShakli(ismJoriy(satr(fd, k, 60))))
    if (!ISM.test(lastName)) return xato('Familiyani lotin yozuvida kiriting.')
    if (!ISM.test(firstName)) return xato('Ismni lotin yozuvida kiriting.')
    const ota = ismShakli(ismJoriy(satr(fd, 'patronymic', 60)))
    const t = ota ? otaIsmi(ota, isJins(o.gender) ? o.gender : null) : { nom: '', xato: '' }
    if (t.nom && !ISM.test(t.nom)) return xato('Otasining ismini lotin yozuvida kiriting.')
    if (t.xato) return xato(t.xato)
    const course = satr(fd, 'course', 80)
    if (course !== (o.course ?? '') && !KURSLAR.some((k) => k.l.includes(course))) return xato('Kursingizni ro‘yxatdan tanlang.')
    const major = toJoriyAlifbo(satr(fd, 'major', 101))
    if (major !== (o.major ?? '') && !talimTogri(major)) return xato('Ta’lim yo‘nalishi nomini lotin yozuvida to‘liq kiriting.')

    const direction = o.post === 'fakultet' ? (o.direction ?? '') : yonalishNomi(toJoriyAlifbo(satr(fd, 'direction', FAKULTET_MAX + 1)))
    let faculty = o.faculty ?? ''
    if (o.post !== 'yonalish') {
      const xom = toJoriyAlifbo(satr(fd, 'faculty', FAKULTET_MAX + 1))
      if (!xom) return xato('Fakultetingiz nomini yozing.')
      if (xom !== faculty) {
        const f = fakultetAniqla(xom, (await tayyorFakultetlar(o.place)).filter((x) => x !== o.faculty), fd.get('facultyAniq') === 'on')
        if ('oxshash' in f) return xato(oxshashMatni(f.oxshash))
        faculty = f.nom
      }
    }
    if (direction !== (o.direction ?? '') || faculty !== (o.faculty ?? '')) {
      const j = joyTogri({ post: o.post, direction, faculty })
      if ('xato' in j) return xato(j.xato)
    }
    const l: Farq[] = (
      [
        ['lastName', 'Familiyasi', o.lastName, lastName],
        ['firstName', 'Ismi', o.firstName, firstName],
        ['patronymic', 'Otasining ismi', o.patronymic, t.nom],
        ['direction', 'Yo‘nalishi', o.direction, direction],
        ['faculty', 'Fakulteti', o.faculty, faculty],
        ['course', 'Kursi', o.course, course],
        ['major', 'Ta’lim yo‘nalishi', o.major, major],
      ] as const
    )
      .map(([k, n, a, b]) => ({ k, t: n, eski: (a ?? '').replace(/\s+/g, ' ').trim(), yangi: b }))
      .filter((x) => x.eski !== x.yangi)
    if (!l.length) return xato('Hech narsa o‘zgarmadi.')
    const r = await ozSorovOch(o, l)
    if ('xato' in r) return xato(r.xato)
    after(() => xabarBer(c.id, `Guvohnomangizdagi ma’lumotni to‘g‘rilash so‘rovi yuborildi:\n${l.map((x) => `${x.t}: ${x.yangi || 'olib tashlash'}`).join('\n')}\n\nBuni Siz yubormagan bo‘lsangiz, shu yerga yozing.`))
    revalidatePath('/[locale]/kabinet', 'layout')
    return { ok: true, message: r.kimga === 'yetakchi' ? 'So‘rovingiz yoshlar yetakchingizga yuborildi. U tasdiqlagach, yangilangan guvohnomangiz Telegramingizga keladi.' : 'So‘rovingiz Kengashga yuborildi. Tasdiqlangach, yangilangan guvohnomangiz Telegramingizga keladi.' }
  } catch (e) {
    logError('koordinator-tuzatish', e)
    return xato('Saqlab bo‘lmadi. Iltimos, keyinroq qayta urinib ko‘ring.')
  }
}
