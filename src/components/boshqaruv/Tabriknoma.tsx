'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState, useTransition } from 'react'

import { tabrikSina, tabrikToxta, tabrikYubor } from '@/lib/boshqaruv/tabrik-actions'
import { type Guruh, type GuruhHolati, GURUHLAR } from '@/lib/tabrik/bayramlar'

import { xato } from './amal'

/** Tabriknoma yuborish: sinov, guruhlar holati va tasdiqlash */
export function Tabriknoma({ bayram, ochiq, muddat, holat, telegram }: { bayram: string; ochiq: boolean; muddat: string; holat: GuruhHolati[]; telegram: boolean }) {
  const router = useRouter()
  const [xabar, setXabar] = useState<{ t: string; ok: boolean } | null>(null)
  const [sora, setSora] = useState<Guruh | null>(null)
  const [pending, start] = useTransition()
  const ketmoqda = holat.some((h) => h.ketmoqda && h.qoldi > 0)
  useEffect(() => {
    if (!ketmoqda) return
    const t = setInterval(() => router.refresh(), 5000)
    return () => clearInterval(t)
  }, [ketmoqda, router])

  const bajar = (f: () => Promise<{ ok: boolean; message: string }>) =>
    start(async () => {
      const r = await f().catch(xato)
      setXabar({ t: r.message, ok: r.ok })
      setSora(null)
      router.refresh()
    })

  return (
    <div className="xg">
      <section className="card xg__k">
        <div className="xg__bosh">
          <div>
            <h2>Sinov</h2>
            <p>{telegram ? 'Uchala tabriknoma faqat Sizning Telegramingizga yuboriladi.' : 'Sinov uchun avval “Hisobim” bo‘limida Telegram hisobingizni bog‘lang.'}</p>
          </div>
          <div className="xg__amal">
            <button type="button" className="btn btn-ghost btn-sm" disabled={pending || !telegram} onClick={() => bajar(() => tabrikSina(bayram))}>
              O‘zimga yuborish
            </button>
          </div>
        </div>
        {!ochiq && <p>Guruhlarga yuborish {muddat} ochiq.</p>}
        {xabar && (
          <p role="status" className={`pill t-${xabar.ok ? 'green' : 'orange'}`}>
            {xabar.t}
          </p>
        )}
      </section>
      {GURUHLAR.map((g) => {
        const h = holat.find((x) => x.v === g.v)!
        const faol = h.ketmoqda && h.qoldi > 0
        return (
          <section key={g.v} className="card xg__k">
            <div className="xg__bosh">
              <div>
                <h2>{g.t}</h2>
                <p>{g.d}</p>
                <span className={`pill t-${faol ? 'orange' : h.jami && !h.qoldi ? 'green' : 'blue'}`}>
                  {faol ? 'Yuborilmoqda. ' : ''}Oluvchilar: {h.jami}. Yetib bordi: {h.yetdi}. Qoldi: {h.qoldi}.
                </span>
              </div>
              <div className="xg__amal">
                {faol ? (
                  <button type="button" className="btn btn-ghost btn-sm" disabled={pending} onClick={() => bajar(() => tabrikToxta(bayram, g.v))}>
                    To‘xtatish
                  </button>
                ) : sora === g.v ? (
                  <>
                    <button type="button" className="btn btn-primary btn-sm" disabled={pending} onClick={() => bajar(() => tabrikYubor(bayram, g.v, h.qoldi))}>
                      Ha, {h.qoldi} kishiga yuborilsin
                    </button>
                    <button type="button" className="btn btn-ghost btn-sm" disabled={pending} onClick={() => setSora(null)}>
                      Bekor qilish
                    </button>
                  </>
                ) : (
                  <button type="button" className="btn btn-primary btn-sm" disabled={pending || !h.qoldi || !ochiq} onClick={() => setSora(g.v)}>
                    Yuborish
                  </button>
                )}
              </div>
            </div>
          </section>
        )
      })}
    </div>
  )
}
