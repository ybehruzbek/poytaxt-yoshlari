'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import { bosqichTavsiya } from '@/app/(frontend)/actions/bosqich'
import { BOSQICH_SABABLARI } from '@/lib/guvohnoma/daraja'
import { NET_ERR, safeCall } from '@/lib/net'

type Ariza = { id: number; name: string; bosqich: string; text: string; files: { n: number; nom: string }[] }

/** Yetakchi o‘z OTTidagi a’zoning bosqich arizasiga tavsiya beradi yoki bermaydi */
export function Tavsiyalar({ arizalar }: { arizalar: Ariza[] }) {
  const router = useRouter()
  const [izoh, setIzoh] = useState<Record<number, string>>({})
  const [xabar, setXabar] = useState<{ t: string; ok: boolean } | null>(null)
  const [pending, start] = useTransition()
  const javob = (id: number, ha: boolean) =>
    start(async () => {
      const r = await safeCall(() => bosqichTavsiya(id, ha, izoh[id] ?? ''), { ok: false, message: NET_ERR })
      setXabar({ t: r.message, ok: r.ok })
      if (r.ok) router.refresh()
    })
  return (
    <div>
      {xabar && (
        <p className={xabar.ok ? 'gv-xabar' : 'gv-xabar is-xato'} role="status">
          {xabar.t}
        </p>
      )}
      {!arizalar.length ? (
        <p>Tavsiyangizni kutayotgan ariza yo‘q.</p>
      ) : (
        <>
          <p>A’zoning yozganlari to‘g‘riligini tekshirib, tavsiya bering. “Faol” uchun faqat a’zolik guvohnomasi berilgandan keyingi 5 ta tadbir hisoblanadi. Yakuniy qarorni Kengash qabul qiladi.</p>
          <ul className="gv-koord is-keng">
            {arizalar.map((a) => (
              <li key={a.id}>
                <div>
                  <b>{a.name}</b>
                  <span>“{a.bosqich}” bosqichiga ariza</span>
                </div>
                <p className="gv-matn" data-asl="">{a.text}</p>
                {a.files.length > 0 && (
                  <p>
                    Dalillar:{' '}
                    {a.files.map((f) => (
                      <a key={f.n} href={`/api/kabinet/ariza/${a.id}/${f.n}`} target="_blank" rel="noopener noreferrer">
                        {f.nom}
                      </a>
                    ))}
                  </p>
                )}
                <label className="az-field">
                  <span>Izohingiz (tavsiya bermasangiz, sababini yozing)</span>
                  <textarea rows={2} maxLength={500} value={izoh[a.id] ?? ''} onChange={(e) => setIzoh({ ...izoh, [a.id]: e.target.value })} />
                </label>
                <div className="gv-sabab" role="group" aria-label="Tayyor sabablar">
                  {BOSQICH_SABABLARI.map((s) => (
                    <button key={s} type="button" aria-pressed={izoh[a.id] === `${s}.`} onClick={() => setIzoh({ ...izoh, [a.id]: `${s}.` })}>
                      {s}
                    </button>
                  ))}
                </div>
                <div className="gv-tugma">
                  <button type="button" className="yk-t" disabled={pending} onClick={() => javob(a.id, true)}>
                    Tavsiya beraman
                  </button>
                  <button type="button" className="yk-t is-oq" disabled={pending} onClick={() => javob(a.id, false)}>
                    Tavsiya bermayman
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
