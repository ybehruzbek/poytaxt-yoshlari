'use client'

import { useRouter } from 'next/navigation'
import { useId, useState, useTransition } from 'react'

import type { VolGuvohnoma } from '@/lib/boshqaruv/inbox'
import { volBekor, volGuvohnoma, volMalumotSora, volSoat, volSoatOchir, volUzaytir } from '@/lib/boshqaruv/volontyor-actions'
import { HOLAT } from '@/lib/guvohnoma/daraja'
import { nuqtali } from '@/lib/guvohnoma/muddat'
import { jamiSoat, VOL_DARAJA } from '@/lib/guvohnoma/volontyor-daraja'

import { xato } from '../amal'
import { Icon } from '../Icon'
import { Karta } from './Karta'
import { SuratAmali } from './SuratAmali'
import { TahrirBlok } from './TahrirBlok'

const TONE = { haqiqiy: 'green', muddati: 'pink', bekor: 'pink' } as const

/** Volontyor guvohnomasi: berish, daraja va jamoa, tasdiqlangan soatlar, bekor qilish */
export function VolontyorBlok({ id, g, isAdmin, say, copy }: { id: number; g: VolGuvohnoma; isAdmin: boolean; say: (t: string, bad?: boolean) => void; copy: (v: string) => void }) {
  const router = useRouter()
  const uid = useId()
  const [level, setLevel] = useState(g.level)
  const [direction, setDirection] = useState(g.direction)
  const [team, setTeam] = useState(g.team)
  const [sora, setSora] = useState(false)
  const [tahrir, setTahrir] = useState(false)
  const [soat, setSoat] = useState({ date: g.bugun, title: '', task: '', hours: '' })
  const [pending, start] = useTransition()
  const bajar = (f: () => Promise<{ ok: boolean; message: string }>, keyin?: () => void) =>
    start(async () => {
      const r = await f().catch(xato)
      say(r.message, !r.ok)
      if (r.ok) keyin?.()
      router.refresh()
    })
  // server ham shu shartni tekshiradi: muddati tugagan yoki 30 kundan kam qolgan
  const uzaytirsa = !!g.raqam && !!g.muddat && g.holat !== 'bekor' && (g.holat === 'muddati' || (Date.parse(g.muddat.slice(0, 10)) - Date.parse(g.bugun)) / 86400000 < 30)
  const ozgardi = level !== g.level || direction !== g.direction || team.trim() !== g.team
  const maydon = (k: 'date' | 'title' | 'task' | 'hours', t: string, p: Record<string, unknown> = {}) => (
    <div className="f">
      <label className="lbl" htmlFor={`${uid}-${k}`}>
        {t}
      </label>
      <input id={`${uid}-${k}`} className="inp" value={soat[k]} onChange={(e) => setSoat({ ...soat, [k]: e.target.value })} {...p} />
    </div>
  )

  if (g.kam.length)
    return (
      <div className="ix__block">
        <h3>Volontyor guvohnomasi</h3>
        <p>Guvohnoma uchun ma’lumot yetishmaydi: {g.kam.join(', ')}. Volontyor havola orqali to‘ldirsa, guvohnoma o‘zi beriladi.</p>
        <div className="ix__guv-amal">
          <button type="button" className="btn btn-primary btn-sm" disabled={pending} onClick={() => bajar(() => volMalumotSora(id))}>
            <Icon name="send" size={16} />
            Ma’lumotni so‘rash
          </button>
        </div>
      </div>
    )

  return (
    <>
      <div className="ix__block ix__guv">
        <h3>Volontyor guvohnomasi</h3>
        {g.raqam && g.holat && (
          <>
            <div className="ix__guv-bosh">
              {/* eslint-disable-next-line @next/next/no-img-element -- maxfiy fayl, faqat xodim sessiyasi bilan ochiladi */}
              {g.surat && <img src={g.surat} alt="Volontyorning surati" width={84} height={112} />}
              <div>
                <b>{g.raqam}</b>
                <span className={`pill t-${TONE[g.holat]}`}>{HOLAT[g.holat].t}</span>
                <p>
                  {nuqtali(g.berilgan)} – {nuqtali(g.muddat)}
                </p>
                <SuratAmali tur="volontyor" id={id} suratId={g.holat === 'bekor' ? null : g.suratId} yopiq={g.suratYopiq} say={say} />
              </div>
            </div>
            <Karta tur="volontyor" id={id} v={`${g.level}-${g.direction}-${g.team}-${g.holat}-${g.suratId ?? ''}`} bekor={g.holat === 'bekor'} />
          </>
        )}
        {tahrir && g.tahrir && <TahrirBlok vol id={id} raqam={g.raqam} asl={g.tahrir.asl} ottlar={g.tahrir.ottlar} say={say} yop={() => setTahrir(false)} />}
        {!tahrir && g.tahrir && (
          <div className="ix__guv-amal">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setTahrir(true)}>
              <Icon name="pen" size={16} />
              Ma’lumotlarni tuzatish
            </button>
          </div>
        )}
        {g.holat !== 'bekor' && (
          <div className="ix__tahrir">
            <h4>Darajasi</h4>
            <div className="ix__status" role="radiogroup" aria-label="Volontyorlik darajasi">
              {VOL_DARAJA.map((d) => (
                <button key={d.v} type="button" role="radio" aria-checked={level === d.v} className={level === d.v ? 'is-act t-brown' : undefined} disabled={pending || !isAdmin} onClick={() => setLevel(d.v)}>
                  {level === d.v && <Icon name="check" size={14} />}
                  {d.t}
                </button>
              ))}
            </div>
            <p className="ix__tahrir-kor">
              {VOL_DARAJA.find((d) => d.v === level)?.d}
              {!isAdmin && ' Darajani administrator o‘zgartiradi.'}
            </p>
            <div className="f-row">
              <div className="f">
                <label className="lbl" htmlFor={`${uid}-y`}>
                  Yo‘nalishi
                </label>
                <select id={`${uid}-y`} className="inp" value={direction} onChange={(e) => setDirection(e.target.value)}>
                  {[...new Set([direction, ...g.yonalishlar])].filter(Boolean).map((y) => (
                    <option key={y}>{y}</option>
                  ))}
                </select>
              </div>
              <div className="f">
                <label className="lbl" htmlFor={`${uid}-j`}>
                  Jamoasi {level !== 'lider' && '(ixtiyoriy)'}
                </label>
                <input id={`${uid}-j`} className="inp" maxLength={60} value={team} onChange={(e) => setTeam(e.target.value)} placeholder="Ekologiya, 1-jamoa" />
              </div>
            </div>
            <div className="ix__guv-amal">
              <button type="button" className="btn btn-primary btn-sm" disabled={pending || (!!g.raqam && !ozgardi)} onClick={() => bajar(() => volGuvohnoma(id, { level, direction, team }))}>
                <Icon name="check" size={16} />
                {pending ? 'Bajarilmoqda…' : g.raqam ? 'Saqlash va volontyorga yuborish' : 'Guvohnoma berish'}
              </button>
            </div>
          </div>
        )}
        {g.raqam && (
          <div className="ix__guv-amal">
            {uzaytirsa && (
              <button type="button" className="btn btn-primary btn-sm" disabled={pending} onClick={() => bajar(() => volUzaytir(id))}>
                <Icon name="calendar" size={16} />
                Bir yilga uzaytirish
              </button>
            )}
            {g.sahifa && (<>
            <a className="btn btn-ghost btn-sm" href={g.sahifa} target="_blank" rel="noopener noreferrer">
              <Icon name="ext" size={16} />
              Volontyor sahifasi
            </a>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => copy(`${window.location.origin}${g.sahifa}`)}>
              <Icon name="copy" size={16} />
              Volontyor uchun havola
            </button>
            </>)}
            <a className="btn btn-ghost btn-sm" href={g.tekshiruv} target="_blank" rel="noopener noreferrer">
              <Icon name="ext" size={16} />
              Tekshiruv sahifasi
            </a>
            {g.holat === 'bekor' ? (
              <button type="button" className="btn btn-ghost btn-sm" disabled={pending} onClick={() => bajar(() => volBekor(id, false))}>
                Guvohnomani tiklash
              </button>
            ) : sora ? (
              <span className="pub-confirm">
                Guvohnoma bekor qilinib, volontyorning botidan ham olib tashlansinmi?
                <button type="button" className="btn btn-sm btn-red" disabled={pending} onClick={() => bajar(() => volBekor(id, true), () => setSora(false))}>
                  Ha, bekor qilish
                </button>
                <button type="button" className="btn btn-sm btn-ghost" onClick={() => setSora(false)}>
                  Ortga
                </button>
              </span>
            ) : (
              <button type="button" className="ix__del" onClick={() => setSora(true)}>
                Guvohnomani bekor qilish
              </button>
            )}
          </div>
        )}
      </div>
      {g.raqam && g.holat !== 'bekor' && (
        <div className="ix__block">
          <h3>Tasdiqlangan soatlar: {jamiSoat(g.soatlar)}</h3>
          {g.soatlar.length > 0 && (
            <table className="ix__taqqos">
              <tbody>
                {g.soatlar.map((h) => (
                  <tr key={h.id}>
                    <th>{nuqtali(h.date)}</th>
                    <td>
                      {h.title}
                      {h.task && `, ${h.task}`}
                    </td>
                    <td>{h.hours} soat</td>
                    <td>
                      <button type="button" className="ix__del" disabled={pending} onClick={() => bajar(() => volSoatOchir(id, h.id ?? ''))}>
                        Olib tashlash
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <div className="ix__tahrir">
            <h4>Tadbir qo‘shish</h4>
            {maydon('title', 'Tadbir nomi', { maxLength: 160 })}
            {maydon('task', 'Vazifasi (ixtiyoriy)', { maxLength: 160 })}
            <div className="f-row">
              {maydon('date', 'Sana', { type: 'date', max: g.bugun })}
              {maydon('hours', 'Necha soat', { type: 'number', min: 0.5, max: 24, step: 0.5 })}
            </div>
            <div className="ix__guv-amal">
              <button type="button" className="btn btn-primary btn-sm" disabled={pending || !soat.title.trim() || !soat.hours} onClick={() => bajar(() => volSoat(id, { ...soat, hours: Number(soat.hours) }), () => setSoat({ ...soat, title: '', task: '', hours: '' }))}>
                <Icon name="check" size={16} />
                Soatni tasdiqlash
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
