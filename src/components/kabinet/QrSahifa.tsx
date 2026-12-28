'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import { pubSaqla, pubYangila } from '@/app/(frontend)/actions/kabinet'
import { KORINISH, type Korinish } from '@/lib/kabinet/yutuq-turi'
import { NET_ERR, safeCall } from '@/lib/net'

/** QR orqali ochiladigan sahifani yoqish, ko‘rinadigan qismlarni tanlash, havola va kodni olish */
export function QrSahifa({ on, kor, url, mumkin }: { on: boolean; kor: Korinish[]; url: string; mumkin: boolean }) {
  const router = useRouter()
  const [tanlov, setTanlov] = useState<Korinish[]>(kor)
  const [xabar, setXabar] = useState<{ ok: boolean; message: string } | null>(null)
  const [sora, setSora] = useState(false)
  const [pending, start] = useTransition()
  const bajar = (f: () => Promise<{ ok: boolean; message: string }>) =>
    start(async () => {
      const r = await safeCall(f, { ok: false, message: NET_ERR })
      setXabar(r)
      setSora(false)
      if (r.ok) router.refresh()
    })
  if (!mumkin)
    return (
      <section className="kbn-k">
        <p>QR sahifa amaldagi guvohnoma bilan ochiladi. Arizangiz tasdiqlangach, uni shu yerda yoqasiz.</p>
      </section>
    )
  return (
    <>
      <section className={url ? 'kbn-k kbn-qr' : 'kbn-k'}>
        <div>
          <h3>{on ? 'Sahifangiz ochiq' : 'Sahifangiz yopiq'}</h3>
          <p>
            Ish beruvchi, tanlov yoki grant komissiyasiga QR kodni ko‘rsatasiz yoki havolani yuborasiz. Havolani bilgan har kim sahifani ko‘radi. Telefon raqamingiz, tug‘ilgan sanangiz va yuklagan hujjatlaringiz hech qachon ko‘rinmaydi.
          </p>
          {on && url && (
            <>
              <span className="kbn-url">{url}</span>
              <div className="kbn-nlar">
                <button type="button" className="kbn-kich" onClick={() => navigator.clipboard.writeText(url).then(() => setXabar({ ok: true, message: 'Havola nusxalandi.' }), () => setXabar({ ok: false, message: 'Havolani belgilab, qo‘lda nusxalang.' }))}>
                  Havolani nusxalash
                </button>
                <a className="kbn-kich" href={url.replace(/^https?:\/\/[^/]+/, '')} target="_blank" rel="noopener">
                  Sahifani ko‘rish
                </a>
                <a className="kbn-kich" href="/api/kabinet/qr?yuklash" download>
                  QR kodni yuklash
                </a>
                {sora ? (
                  <button type="button" className="kbn-kich" disabled={pending} onClick={() => bajar(pubYangila)}>
                    Ha, eskisi o‘chsin
                  </button>
                ) : (
                  <button type="button" className="kbn-kich" onClick={() => setSora(true)}>
                    Havolani almashtirish
                  </button>
                )}
              </div>
            </>
          )}
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element -- shaxsiy kod, umumiy rasm keshiga tushmasin */}
        {url && <img src={`/api/kabinet/qr?v=${url.slice(-6)}`} width={960} height={960} alt="Sahifangiz QR kodi" className={on ? undefined : 'is-yopiq'} />}
      </section>
      <section className="kbn-k">
        <h3>Sahifada nima ko‘rinadi</h3>
        <fieldset className="kbn-tanlov" disabled={pending}>
          {KORINISH.map((k) => (
            <label key={k.v} className="az-check">
              <input type="checkbox" checked={tanlov.includes(k.v)} onChange={(e) => setTanlov(e.target.checked ? [...tanlov, k.v] : tanlov.filter((x) => x !== k.v))} />
              <span>{k.t}</span>
            </label>
          ))}
        </fieldset>
        {xabar && (
          <p className={xabar.ok ? 'az-korinish' : 'az-msg'} role={xabar.ok ? 'status' : 'alert'}>
            {xabar.message}
          </p>
        )}
        <div className="kbn-nlar">
          <button type="button" className="btn btn-primary" disabled={pending} onClick={() => bajar(() => pubSaqla(true, tanlov))}>
            {pending ? 'Saqlanmoqda…' : on ? 'Saqlash' : 'Sahifani ochish'}
          </button>
          {on && (
            <button type="button" className="btn btn-ghost" disabled={pending} onClick={() => bajar(() => pubSaqla(false, tanlov))}>
              Sahifani yopish
            </button>
          )}
        </div>
      </section>
    </>
  )
}
