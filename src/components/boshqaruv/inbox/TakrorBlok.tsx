'use client'

import { useRouter } from 'next/navigation'
import { useMemo, useState, useTransition } from 'react'

import type { TakrorArizasi } from '@/lib/boshqaruv/inbox'
import { arizaJoyi } from '@/lib/boshqaruv/tahrir-actions'
import { takrorQaror } from '@/lib/boshqaruv/takror-actions'
import { Qidiruv } from '@/components/azolik/Qidiruv'
import { OTT_BOSHQA_NOMI } from '@/config/ottlar'

import { xato } from '../amal'
import { TahrirBlok } from './TahrirBlok'

type Q = 'osha' | 'boshqa' | 'rad'
const BOSHQA = 'boshqa-sabab'
const SAVOL: Record<Q, [string, string]> = {
  osha: ['Bu o‘sha odam: eski guvohnoma shu arizadagi ma’lumot va surat bilan yangilansinmi? Raqami o‘zgarmaydi.', 'Ha, eskisini yangilash'],
  boshqa: ['Bu boshqa odam: unga yangi raqamli guvohnoma berilsinmi?', 'Ha, yangi guvohnoma berish'],
  rad: ['Ariza rad etilsinmi?', 'Ha, rad etish'],
}

/** Takror bo‘lishi mumkin bo‘lgan ariza: ikkala yozuv yonma-yon va xodim qarori */
export function TakrorBlok({ id, t, isAdmin, say }: { id: number; t: TakrorArizasi; isAdmin: boolean; say: (t: string, bad?: boolean) => void }) {
  const router = useRouter()
  const [q, setQ] = useState<Q | null>(null)
  const [tahrir, setTahrir] = useState(false)
  const [sabab, setSabab] = useState(t.radSabablari[0] ?? BOSHQA)
  const [matn, setMatn] = useState('')
  const radSababi = sabab === BOSHQA ? matn.trim() : sabab
  const savol = t.tuzatish && q !== 'boshqa' ? (q === 'rad' ? ['So‘rov rad etilsinmi? Guvohnoma o‘zgarmaydi.', 'Ha, rad etish'] : ['Guvohnoma shu ma’lumot bilan yangilansinmi? Raqami o‘zgarmaydi, a’zoga nima o‘zgargani yoziladi.', 'Ha, tuzatish']) : t.yolgiz && q === 'boshqa' ? ['Ma’lumotlar to‘g‘rimi? Arizachiga guvohnoma beriladi.', 'Ha, guvohnoma berish'] : q ? SAVOL[q] : ['', '']
  const [pending, start] = useTransition()
  const bajar = (x: Q) =>
    start(async () => {
      const r = await takrorQaror(id, x, x === 'rad' ? radSababi : '').catch((e) => ({ ...xato(e), id: undefined }))
      say(r.message, !r.ok)
      setQ(null)
      if (r.id) router.replace(`/boshqaruv/kiruvchi/azolik?holat=all&id=${r.id}`)
      else router.refresh()
    })
  return (
    <div className="ix__block">
      <h3>Tekshirish kerak</h3>
      <p>{t.sabab}</p>
      {!t.yolgiz && <table className="ix__taqqos">
        <thead>
          <tr>
            <th />
            <th>{t.tuzatish ? 'Hozirgi' : 'Avvalgi'}{t.raqam && `, ${t.raqam}`}</th>
            <th>{t.tuzatish ? 'So‘ralgan tuzatish' : 'Yangi ariza'}</th>
          </tr>
        </thead>
        <tbody>
          {t.qatorlar.map((r) => (
            <tr key={r.t} className={r.eski === r.yangi ? undefined : 'is-farq'}>
              <th>{r.t}</th>
              <td>{r.eski || '—'}</td>
              <td>{r.yangi || '—'}</td>
            </tr>
          ))}
          <tr>
            <th>Surat</th>
            {[t.suratEski, t.suratYangi].map((s, i) => (
              // eslint-disable-next-line @next/next/no-img-element -- maxfiy fayl, faqat xodim sessiyasi bilan ochiladi
              <td key={i}>{s ? <img src={s} alt={i ? 'Yangi surat' : 'Avvalgi surat'} width={72} height={96} /> : '—'}</td>
            ))}
          </tr>
        </tbody>
      </table>}
      {!isAdmin ? (
        <p>Qarorni administrator qabul qiladi.</p>
      ) : q ? (
        <div className="ix__tasdiq">
          <p>{savol[0]}{q === 'rad' && ' Sababi arizachiga yuboriladi.'}</p>
          {q === 'rad' && (
            <>
              <select className="inp" aria-label="Rad etish sababi" value={sabab} onChange={(e) => setSabab(e.target.value)}>
                {t.radSabablari.map((s) => <option key={s}>{s}</option>)}
                <option value={BOSHQA}>Boshqa sabab</option>
              </select>
              {sabab === BOSHQA && <input className="inp" aria-label="Sabab matni" placeholder="Sababni yozing" maxLength={300} value={matn} onChange={(e) => setMatn(e.target.value)} />}
            </>
          )}
          <button type="button" className="btn btn-primary btn-sm" disabled={pending || (q === 'rad' && radSababi.length < 5)} onClick={() => bajar(q)}>
            {pending ? 'Bajarilmoqda…' : savol[1]}
          </button>
          <button type="button" className="btn btn-ghost btn-sm" disabled={pending} onClick={() => setQ(null)}>
            Orqaga
          </button>
        </div>
      ) : tahrir && t.tahrir ? (
        <TahrirBlok ariza id={id} raqam="" asl={t.tahrir.asl} ottlar={t.tahrir.ottlar} say={say} yop={() => setTahrir(false)} />
      ) : (
        <>
        {t.tahrir?.joy && <JoyTanla id={id} joy={t.tahrir.asl.place} t={t.tahrir} say={say} />}
        <div className="ix__guv-amal">
          {t.amalda && (
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setQ('osha')}>
              {t.tuzatish ? 'Tuzatishni qabul qilish' : 'O‘sha odam'}
            </button>
          )}
          {!t.tuzatish && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setQ('boshqa')}>
            {t.yolgiz ? (t.tahrir?.joy ? 'Yozilganicha guvohnoma berish' : 'Guvohnoma berish') : 'Boshqa odam'}
          </button>
          )}
          <button type="button" className="ix__del" onClick={() => setQ('rad')}>
            Rad etish
          </button>
          {t.tahrir && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setTahrir(true)}>
              Ma’lumotni tuzatish
            </button>
          )}
        </div>
        </>
      )}
    </div>
  )
}

/** O‘qish joyi ro‘yxatda topilmagan ariza: o‘xshash nomlar taklif qilinadi yoki butun ro‘yxatdan qidirib tanlanadi */
function JoyTanla({ id, joy, t, say }: { id: number; joy: string; t: NonNullable<TakrorArizasi['tahrir']>; say: (t: string, bad?: boolean) => void }) {
  const router = useRouter()
  const [v, setV] = useState('')
  const [pending, start] = useTransition()
  const variantlar = useMemo(() => t.ottlar.flatMap((h) => h.ott.map((o) => ({ v: o, izoh: h.hudud, soz: OTT_BOSHQA_NOMI[o]?.join(' ') }))), [t.ottlar])
  const saqla = () =>
    start(async () => {
      const r = await arizaJoyi(id, joy, v).catch(xato)
      say(r.message, !r.ok)
      router.refresh()
    })
  return (
    <div className="ix__joy">
      <h4>O‘qish joyi</h4>
      <p>
        Arizada yozilgan: <b>{joy}</b>
      </p>
      {t.joy!.ogoh && <p className="ix__tosiq">{t.joy!.ogoh}</p>}
      {t.joy!.takliflar.length > 0 && (
        <div className="ix__joy-t">
          <span>Ro‘yxatdagi o‘xshashi:</span>
          {t.joy!.takliflar.map((x) => (
            <button key={x} type="button" className="btn btn-ghost btn-sm" aria-pressed={v === x} onClick={() => setV(v === x ? '' : x)}>
              {x}
            </button>
          ))}
        </div>
      )}
      <label className="lbl" htmlFor={`joy-${id}`}>
        Yoki ro‘yxatdan qidiring
      </label>
      <Qidiruv id={`joy-${id}`} variantlar={variantlar} belgi="Oliy ta’lim tashkiloti nomini yozing" onTanla={setV} />
      {v && (
        <p>
          Guvohnomada shunday yoziladi: <b>{v}</b>
        </p>
      )}
      <button type="button" className="btn btn-primary btn-sm" disabled={!v || pending} onClick={saqla}>
        {pending ? 'Saqlanmoqda…' : 'Shu nomni saqlash'}
      </button>
    </div>
  )
}
