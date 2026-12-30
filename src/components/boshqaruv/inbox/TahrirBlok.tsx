'use client'

import { useRouter } from 'next/navigation'
import { useId, useState, useTransition } from 'react'

import { arizaTahrir, guvohnomaTahrir } from '@/lib/boshqaruv/tahrir-actions'
import { volTahrir } from '@/lib/boshqaruv/volontyor-actions'
import { FUQAROLIK } from '@/lib/guvohnoma/daraja'
import { ozgarishlar, type TahrirMalumot, tahrirMatni } from '@/lib/guvohnoma/tahrir-matn'
import { ismShakli, otaIsmi } from '@/lib/ism'
import { toJoriyAlifbo } from '@/lib/alifbo'
import { BAND, isJins, JINS, XORIJ } from '@/lib/shaxs'

import { xato } from '../amal'
import { Icon } from '../Icon'

type P = { /** guvohnomasi hali berilmagan ariza: a’zoga xabar bormaydi */ ariza?: boolean; /** volontyor guvohnomasi: pochta va fuqarolik saqlanmaydi */ vol?: boolean; id: number; raqam: string; asl: TahrirMalumot; ottlar: { hudud: string; ott: string[] }[]; say: (t: string, bad?: boolean) => void; yop: () => void }

/** Guvohnomadagi xatoni tuzatish: saqlashdan oldin nima o‘zgarishi va a’zoga boradigan xabar ko‘rinadi */
export function TahrirBlok({ ariza, vol, id, raqam, asl, ottlar, say, yop }: P) {
  const router = useRouter()
  const uid = useId()
  const [x, setX] = useState(asl)
  const [izoh, setIzoh] = useState('')
  const [pending, start] = useTransition()
  const qoy = (k: keyof TahrirMalumot) => (e: { target: { value: string } }) => setX({ ...x, [k]: e.target.value })

  const tekis = (s: string) => ismShakli(toJoriyAlifbo(s.trim().replace(/\s+/g, ' ')))
  const ota = otaIsmi(x.patronymic, isJins(x.gender) ? x.gender : null)
  const toza: TahrirMalumot = { ...x, lastName: tekis(x.lastName), firstName: tekis(x.firstName), patronymic: x.patronymic === asl.patronymic && x.gender === asl.gender && ota.xato ? x.patronymic : ota.nom, place: x.place.trim(), email: x.email.trim() }
  const l = ozgarishlar(asl, toza)

  const saqla = () =>
    start(async () => {
      const r = await (ariza ? arizaTahrir(id, asl, toza) : vol ? volTahrir(id, asl, toza, izoh) : guvohnomaTahrir(id, asl, toza, izoh)).catch(xato)
      say(r.message, !r.ok)
      if (!r.ok) return
      yop()
      router.refresh()
    })

  const matn = (k: keyof TahrirMalumot, t: string, o: { type?: string; list?: string; max?: number } = {}) => (
    <div className="f">
      <label className="lbl" htmlFor={`${uid}-${k}`}>
        {t}
      </label>
      <input id={`${uid}-${k}`} className="inp" type={o.type ?? 'text'} list={o.list} maxLength={o.max ?? 60} value={x[k]} onChange={qoy(k)} />
    </div>
  )
  const tanlov = (k: keyof TahrirMalumot, t: string, v: readonly { v: string; t: string }[]) => (
    <div className="f">
      <label className="lbl" htmlFor={`${uid}-${k}`}>
        {t}
      </label>
      <select id={`${uid}-${k}`} className="inp" value={x[k]} onChange={qoy(k)}>
        {!v.some((o) => o.v === x[k]) && <option value={x[k]}>Ko‘rsatilmagan</option>}
        {v.map((o) => (
          <option key={o.v} value={o.v}>
            {o.t}
          </option>
        ))}
      </select>
    </div>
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
        Guvohnomada: <b>{[toza.lastName, toza.firstName, toza.patronymic].join(' ')}</b>
        {ota.xato && <span role="alert"> {ota.xato}</span>}
      </p>
      <div className="f-row">
        {matn('birthDate', 'Tug‘ilgan sanasi', { type: 'date' })}
        {!vol && tanlov('citizenship', 'Fuqaroligi', FUQAROLIK)}
      </div>
      <div className="f-row">
        {tanlov('band', 'O‘qishi yoki ishi', BAND)}
        {tanlov('region', 'Hududi', [...ottlar.map((h) => ({ v: h.hudud, t: h.hudud })), { v: XORIJ, t: XORIJ }])}
      </div>
      {matn('place', x.band === 'ishlaydi' ? 'Ish joyi' : 'O‘qish joyi', { list: x.band === 'talaba' ? `${uid}-ott` : undefined, max: 200 })}
      <datalist id={`${uid}-ott`}>
        {[...new Set(ottlar.flatMap((h) => h.ott))].map((o) => (
          <option key={o} value={o} />
        ))}
      </datalist>
      {!vol && matn('email', 'Elektron pochtasi', { type: 'email', max: 160 })}
      {!ariza && <div className="f">
        <label className="lbl" htmlFor={`${uid}-izoh`}>
          {vol ? 'Volontyorga izoh (ixtiyoriy)' : 'A’zoga izoh (ixtiyoriy)'}
        </label>
        <textarea id={`${uid}-izoh`} className="inp" rows={2} maxLength={500} value={izoh} onChange={(e) => setIzoh(e.target.value)} placeholder="Masalan: otangizning ismi to‘liq yozilmagan edi." />
      </div>}
      {!ariza && l.length > 0 && (
        <details className="ix__tahrir-xabar" open>
          <summary>{vol ? 'Volontyorga' : 'A’zoga'} botda shunday xabar boradi</summary>
          <p>{tahrirMatni(l, raqam, 'kengash', izoh.trim())}</p>
        </details>
      )}
      <div className="ix__guv-amal">
        <button type="button" className="btn btn-primary btn-sm" disabled={pending || !l.length || !!ota.xato} onClick={saqla}>
          <Icon name="check" size={16} />
          {pending ? 'Saqlanmoqda…' : l.length ? (ariza ? 'Saqlash' : `Saqlash va ${vol ? 'volontyorga' : 'a’zoga'} yuborish`) : 'Hali hech narsa o‘zgarmadi'}
        </button>
        <button type="button" className="btn btn-ghost btn-sm" disabled={pending} onClick={yop}>
          Bekor qilish
        </button>
      </div>
    </div>
  )
}
