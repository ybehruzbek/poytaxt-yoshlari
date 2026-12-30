'use client'

import { useRouter } from 'next/navigation'
import { type ReactNode, useId, useState, useTransition } from 'react'

import { rahbarTahrir } from '@/lib/boshqaruv/rahbar-tahrir-actions'
import { FUQAROLIK } from '@/lib/guvohnoma/daraja'
import { fakultetNomi, KURSLAR, ottTuri, YONALISHLAR, yonalishNomi } from '@/lib/guvohnoma/kengash-nomi'
import { YETAKCHI_KORADI } from '@/lib/guvohnoma/lavozim'
import { nuqtali, vakolatOxiri } from '@/lib/guvohnoma/muddat'
import { rahbarFarqlari, type RahbarMalumot, rahbarTahrirMatni, SURAT_FARQI } from '@/lib/guvohnoma/rahbar-tahrir'
import { toJoriyAlifbo } from '@/lib/alifbo'
import { ismShakli, otaIsmi } from '@/lib/ism'
import { isJins, JINS } from '@/lib/shaxs'

import { xato } from '../amal'
import { Icon } from '../Icon'

export type RahbarTahrirM = { korilgan: string; asl: RahbarMalumot; ottlar: string[]; fakultetlar: string[] }
type P = { id: number; /** berilgan guvohnoma raqami; arizada — null */ raqam: string | null; t: RahbarTahrirM; say: (t: string, bad?: boolean) => void; yop: () => void }

/** Yetakchi yoki koordinator ma’lumotini administrator tuzatadi: nima o‘zgarishi va egasiga boradigan xabar saqlashdan oldin ko‘rinadi */
export function RahbarTahrir({ id, raqam, t, say, yop }: P) {
  const { asl } = t
  const router = useRouter()
  const uid = useId()
  const [x, setX] = useState(asl)
  const [surat, setSurat] = useState<File | null>(null)
  const [izoh, setIzoh] = useState('')
  const [pending, start] = useTransition()
  const koordinator = YETAKCHI_KORADI.includes(asl.post as (typeof YETAKCHI_KORADI)[number])
  // berilgan koordinator guvohnomasida OTT almashmaydi: uni o‘z yetakchisi tasdiqlagan
  const ottOchiq = !raqam || !koordinator

  const ism = (k: 'lastName' | 'firstName') => (x[k] === asl[k] ? x[k] : ismShakli(toJoriyAlifbo(x[k].trim().replace(/\s+/g, ' '))))
  const ota = x.patronymic.trim() ? otaIsmi(x.patronymic, isJins(x.gender) ? x.gender : null) : { nom: '', xato: undefined }
  const otaOzgardi = x.patronymic !== asl.patronymic || x.gender !== asl.gender
  const toza: RahbarMalumot = {
    ...x,
    lastName: ism('lastName'),
    firstName: ism('firstName'),
    patronymic: otaOzgardi ? ota.nom : asl.patronymic,
    major: x.major === asl.major ? x.major : toJoriyAlifbo(x.major.trim()),
    direction: x.post === 'fakultet' ? '' : x.direction === asl.direction ? x.direction : yonalishNomi(toJoriyAlifbo(x.direction)),
    faculty: x.post === 'yonalish' ? '' : x.faculty === asl.faculty ? x.faculty : fakultetNomi(toJoriyAlifbo(x.faculty)),
    certValidUntil: raqam && x.appointedAt && x.appointedAt !== asl.appointedAt ? vakolatOxiri(x.appointedAt) : asl.certValidUntil,
  }
  if (!koordinator) Object.assign(toza, { direction: asl.direction, faculty: asl.faculty })
  const l = [...rahbarFarqlari(asl, toza), ...(surat ? [SURAT_FARQI] : [])]
  const yetishmaydi = (otaOzgardi && ota.xato) || (koordinator && x.post !== 'fakultet' && !x.direction.trim() ? 'Yo‘nalishini kiriting.' : koordinator && x.post !== 'yonalish' && !x.faculty.trim() ? 'Fakultetini kiriting.' : '')

  const saqla = () =>
    start(async () => {
      const fd = new FormData()
      for (const [k, v] of Object.entries(toza)) fd.set(k, v)
      if (surat) fd.set('photo', surat)
      fd.set('izoh', izoh)
      const r = await rahbarTahrir(id, t.korilgan, fd).catch(xato)
      say(r.message, !r.ok)
      if (!r.ok) return
      yop()
      router.refresh()
    })

  const maydon = (k: keyof RahbarMalumot, nom: string, ich: ReactNode) => (
    <div className="f">
      <label className="lbl" htmlFor={`${uid}-${k}`}>
        {nom}
      </label>
      {ich}
    </div>
  )
  const matn = (k: keyof RahbarMalumot, nom: string, o: { type?: string; list?: string; max?: number } = {}) =>
    maydon(k, nom, <input id={`${uid}-${k}`} className="inp" type={o.type ?? 'text'} list={o.list && `${uid}-${o.list}`} maxLength={o.max ?? 60} value={x[k]} onChange={(e) => setX({ ...x, [k]: e.target.value })} />)
  const tanlov = (k: keyof RahbarMalumot, nom: string, v: readonly { v: string; t: string }[]) =>
    maydon(
      k,
      nom,
      <select id={`${uid}-${k}`} className="inp" value={x[k]} onChange={(e) => setX({ ...x, [k]: e.target.value })}>
        {!v.some((o) => o.v === x[k]) && <option value={x[k]}>{x[k] || 'Ko‘rsatilmagan'}</option>}
        {v.map((o) => (
          <option key={o.v} value={o.v}>
            {o.t}
          </option>
        ))}
      </select>,
    )
  const royxat = (k: string, v: readonly string[]) => (
    <datalist id={`${uid}-${k}`}>
      {v.map((o) => (
        <option key={o} value={o} />
      ))}
    </datalist>
  )

  return (
    <div className="ix__tahrir">
      <h4>Ma’lumotlarni tuzatish</h4>
      <div className="f-row">
        {matn('lastName', 'Familiyasi')}
        {matn('firstName', 'Ismi')}
      </div>
      <div className="f-row">
        {matn('patronymic', 'Otasining ismi')}
        {tanlov('gender', 'Jinsi', JINS)}
      </div>
      <p className="ix__tahrir-kor">
        Guvohnomada: <b>{[toza.lastName, toza.firstName, toza.patronymic].filter(Boolean).join(' ')}</b>
      </p>
      {ottOchiq ? tanlov('place', 'Oliy ta’lim tashkiloti', t.ottlar.map((o) => ({ v: o, t: o }))) : <p className="ix__tahrir-kor">Oliy ta’lim tashkiloti o‘zgarmaydi: koordinatorni o‘z yetakchisi tasdiqlagan.</p>}
      {!raqam && koordinator && toza.place !== asl.place && <p className="ix__tosiq">Oliy ta’lim tashkiloti almashsa, arizani yangi tashkilotning yoshlar yetakchisi qaytadan ko‘rib chiqadi.</p>}
      {koordinator && (
        <>
          {tanlov('post', 'Darajasi va faoliyat turi', [
            { v: 'yonalish', t: `${ottTuri(x.place)} darajasi: yo‘nalish koordinatori` },
            { v: 'fakultet', t: 'Fakultet darajasi: bosh koordinator' },
            { v: 'fakyonalish', t: 'Fakultet darajasi: yo‘nalish koordinatori' },
          ])}
          <div className="f-row">
            {x.post !== 'fakultet' && matn('direction', 'Yo‘nalishi', { list: 'yon' })}
            {x.post !== 'yonalish' && matn('faculty', 'Fakulteti', { list: 'fak' })}
          </div>
          {royxat('yon', YONALISHLAR)}
          {royxat('fak', t.fakultetlar)}
        </>
      )}
      <div className="f-row">
        {tanlov('course', 'Kursi', KURSLAR.flatMap((k) => k.l).map((k) => ({ v: k, t: k })))}
        {matn('major', 'Ta’lim yo‘nalishi', { max: 100 })}
      </div>
      <div className="f-row">
        {matn('appointedAt', 'Saylangan sana', { type: 'date' })}
        {tanlov('citizenship', 'Fuqaroligi', FUQAROLIK)}
      </div>
      {raqam && toza.certValidUntil !== asl.certValidUntil && <p className="ix__tahrir-kor">Amal qilish muddati: <b>{nuqtali(toza.certValidUntil)}</b></p>}
      <div className="f">
        <label className="lbl" htmlFor={`${uid}-photo`}>
          Yangi surat (almashtirmasangiz, hozirgisi qoladi)
        </label>
        <input id={`${uid}-photo`} className="inp" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setSurat(e.target.files?.[0] ?? null)} />
      </div>
      {raqam && (
        <div className="f">
          <label className="lbl" htmlFor={`${uid}-izoh`}>
            Egasiga izoh (ixtiyoriy)
          </label>
          <textarea id={`${uid}-izoh`} className="inp" rows={2} maxLength={500} value={izoh} onChange={(e) => setIzoh(e.target.value)} placeholder="Masalan: fakultet nomi to‘liq yozilmagan edi." />
        </div>
      )}
      {yetishmaydi && <p className="ix__tosiq" role="alert">{yetishmaydi}</p>}
      {raqam && l.length > 0 && !yetishmaydi && (
        <details className="ix__tahrir-xabar" open>
          <summary>Egasiga botda shunday xabar boradi</summary>
          <p>{rahbarTahrirMatni(l, raqam, toza.post === asl.post ? raqam : '', izoh.trim())}</p>
        </details>
      )}
      <div className="ix__guv-amal">
        <button type="button" className="btn btn-primary btn-sm" disabled={pending || !l.length || !!yetishmaydi} onClick={saqla}>
          <Icon name="check" size={16} />
          {pending ? 'Saqlanmoqda…' : l.length ? (raqam ? 'Saqlash va egasiga yuborish' : 'Saqlash') : 'Hali hech narsa o‘zgarmadi'}
        </button>
        <button type="button" className="btn btn-ghost btn-sm" disabled={pending} onClick={yop}>
          Bekor qilish
        </button>
      </div>
    </div>
  )
}
