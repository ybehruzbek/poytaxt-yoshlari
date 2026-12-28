'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import type { TakrorArizasi } from '@/lib/boshqaruv/inbox'
import { takrorQaror } from '@/lib/boshqaruv/takror-actions'

type Q = 'osha' | 'boshqa' | 'rad'
const SAVOL: Record<Q, [string, string]> = {
  osha: ['Bu o‘sha odam: eski guvohnoma shu arizadagi ma’lumot va surat bilan yangilansinmi? Raqami o‘zgarmaydi.', 'Ha, eskisini yangilash'],
  boshqa: ['Bu boshqa odam: unga yangi raqamli guvohnoma berilsinmi?', 'Ha, yangi guvohnoma berish'],
  rad: ['Ariza rad etilsinmi?', 'Ha, rad etish'],
}

/** Takror bo‘lishi mumkin bo‘lgan ariza: ikkala yozuv yonma-yon va xodim qarori */
export function TakrorBlok({ id, t, isAdmin, say }: { id: number; t: TakrorArizasi; isAdmin: boolean; say: (t: string, bad?: boolean) => void }) {
  const router = useRouter()
  const [q, setQ] = useState<Q | null>(null)
  const savol = t.yolgiz && q === 'boshqa' ? ['Ma’lumotlar to‘g‘rimi? Arizachiga guvohnoma beriladi.', 'Ha, guvohnoma berish'] : q ? SAVOL[q] : ['', '']
  const [pending, start] = useTransition()
  const bajar = (x: Q) =>
    start(async () => {
      const r = await takrorQaror(id, x).catch(() => ({ ok: false, message: 'Aloqa uzildi. Qayta urinib ko‘ring.', id: undefined }))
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
            <th>Avvalgi{t.raqam && `, ${t.raqam}`}</th>
            <th>Yangi ariza</th>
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
          <p>{savol[0]}</p>
          <button type="button" className="btn btn-primary btn-sm" disabled={pending} onClick={() => bajar(q)}>
            {pending ? 'Bajarilmoqda…' : savol[1]}
          </button>
          <button type="button" className="btn btn-ghost btn-sm" disabled={pending} onClick={() => setQ(null)}>
            Orqaga
          </button>
        </div>
      ) : (
        <div className="ix__guv-amal">
          {t.amalda && (
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setQ('osha')}>
              O‘sha odam
            </button>
          )}
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setQ('boshqa')}>
            {t.yolgiz ? 'Guvohnoma berish' : 'Boshqa odam'}
          </button>
          <button type="button" className="ix__del" onClick={() => setQ('rad')}>
            Rad etish
          </button>
        </div>
      )}
    </div>
  )
}
