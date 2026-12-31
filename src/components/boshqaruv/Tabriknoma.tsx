'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState, useTransition } from 'react'

import { SoatTanlov } from '@/components/site/SanaUch'
import { tabrikQaytaYubor, tabrikSina, tabrikToxta, tabrikYubor } from '@/lib/boshqaruv/tabrik-actions'
import { type Guruh, type GuruhHolati, GURUHLAR } from '@/lib/tabrik/bayramlar'

import { xato } from './amal'
import { SanaVaqt } from './form/Pickers'
import './tabriknoma.css'

export type GuruhKorinish = GuruhHolati & { /** “21.03.2027, 09:00” */ rejaMatni: string }

/** Tabriknoma yuborish: sinov, guruhlar holati, reja va tasdiqlash */
export function Tabriknoma({ bayram, ochiq, muddat, dan, gacha, tugagan, holat, telegram, surat }: { bayram: string; ochiq: boolean; muddat: string; dan: string; /** 05.01.2027 */ gacha: string; tugagan: boolean; holat: GuruhKorinish[]; telegram: boolean; /** namuna rasmining yangilanish belgisi */ surat: string }) {
  const router = useRouter()
  const [xabar, setXabar] = useState<{ t: string; ok: boolean } | null>(null)
  const [sora, setSora] = useState<{ g: Guruh; tur: 'hozir' | 'reja' | 'qayta' } | null>(null)
  const [kun, setKun] = useState(dan)
  const [soat, setSoat] = useState('09:00')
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
      if (r.ok) setSora(null)
      router.refresh()
    })
  const tayyor = holat.some((h) => h.tayyor)
  return (
    <div className="xg tbk">
      <section className="card xg__k">
        <div className="xg__bosh">
          <div>
            <h2>Avval o‘zingizda ko‘ring</h2>
            <p>{!tayyor ? 'Rasmlar yuklangach, namunani Telegramingizga yuborib ko‘rasiz.' : telegram ? 'Tabriknoma namunalari faqat Sizning Telegramingizga yuboriladi.' : 'Sinov uchun avval “Hisobim” bo‘limida Telegram hisobingizni bog‘lang.'}</p>
          </div>
          <div className="xg__amal">
            <button type="button" className="btn btn-ghost btn-sm" disabled={pending || !telegram || !tayyor} onClick={() => bajar(() => tabrikSina(bayram))}>
              O‘zimga yuborish
            </button>
          </div>
        </div>
        {!ochiq && <p>{tugagan ? 'Bu bayram kunlari tugagan, tabrik endi yuborilmaydi.' : `Guruhlarga yuborish ${muddat} ochiq. Vaqtini hozirdan belgilab qo‘yish mumkin.`}</p>}
        {xabar && (
          <p role="status" className={`tbk__x ${xabar.ok ? 'xg__ok' : 'xg__xato'}`}>
            {xabar.t}
          </p>
        )}
      </section>
      {GURUHLAR.map((g) => {
        const h = holat.find((x) => x.v === g.v)!
        const faol = h.ketmoqda && h.qoldi > 0
        const s = sora?.g === g.v ? sora.tur : null
        return (
          <section key={g.v} className="card xg__k tbk__g" id={`guruh-${g.v}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {h.tayyor ? <img className="tbk__r" src={`/api/tabrik/${bayram}/${g.v}?${surat}`} alt={`${g.t} uchun tabriknoma namunasi`} loading="lazy" /> : <div className="tbk__r is-yoq">Rasm yuklanmagan</div>}
            <div className="tbk__m">
              <h2>{g.t}</h2>
              <p>{g.d}</p>
              <dl className="tbk__s">
                <div><dt>Oluvchilar</dt><dd>{h.jami}</dd></div>
                <div><dt>Yetib bordi</dt><dd>{h.yetdi}</dd></div>
                <div><dt>Navbatda</dt><dd>{h.qoldi}</dd></div>
                <div><dt>Yetmadi</dt><dd>{h.xato}</dd></div>
                <div><dt>Botni bloklagan</dt><dd>{h.blok}</dd></div>
              </dl>
              {faol ? (
                <p className="tbk__h">Yuborilmoqda: {h.yetdi} / {h.jami}.</p>
              ) : h.ketmoqda ? (
                <p className="tbk__h">Yangi guvohnoma olganlarga tabrik {gacha} gacha o‘zi boradi.</p>
              ) : h.reja ? (
                <p className="tbk__h">Yuborish {h.rejaMatni} da o‘zi boshlanadi.</p>
              ) : null}
              {h.kim && (h.ketmoqda || h.reja) && <p className="tbk__k">Tasdiqlagan: {h.kim}</p>}

              {s === 'reja' && (
                <div className="tbk__v">
                  <div className="mayd"><span>Kuni</span><SanaVaqt value={kun} onChange={setKun} /></div>
                  <div className="mayd"><span>Soati</span><SoatTanlov className="inp" qiymat={soat} onChange={setSoat} required /></div>
                </div>
              )}
              {s === 'qayta' && <p>{h.xato} kishiga qayta yuborilsinmi? Aloqa uzilganda ba’zilariga yetgan bo‘lishi mumkin, ularga ikkinchi marta boradi.</p>}
              {s === 'hozir' && <p>{h.qoldi ? `${h.qoldi} kishiga hozir yuborilsinmi? ` : ''}Keyin guvohnoma olganlarga ham {gacha} gacha o‘zi boradi.</p>}
              <div className="xg__amal">
                {s ? (
                  <>
                    <button type="button" className="btn btn-primary btn-sm" disabled={pending || (s === 'reja' && (!kun || !soat))} onClick={() => bajar(() => (s === 'qayta' ? tabrikQaytaYubor(bayram, g.v) : tabrikYubor(bayram, g.v, h.qoldi, s === 'reja' ? `${kun}T${soat}` : '')))}>
                      {pending ? 'Bajarilmoqda…' : s === 'reja' ? 'Shu vaqtda yuborilsin' : 'Ha, yuborilsin'}
                    </button>
                    <button type="button" className="btn btn-ghost btn-sm" disabled={pending} onClick={() => setSora(null)}>Bekor qilish</button>
                  </>
                ) : (
                  <>
                    {!h.ketmoqda && !h.reja && ochiq && (
                      <button type="button" className="btn btn-primary btn-sm" disabled={pending || !h.tayyor} onClick={() => setSora({ g: g.v, tur: 'hozir' })}>{h.yetdi ? 'Davom ettirish' : 'Yuborish'}</button>
                    )}
                    {!h.ketmoqda && !h.reja && !tugagan && (
                      <button type="button" className="btn btn-ghost btn-sm" disabled={pending || !h.tayyor} onClick={() => setSora({ g: g.v, tur: 'reja' })}>Vaqtini belgilash</button>
                    )}
                    {h.xato > 0 && ochiq && h.tayyor && <button type="button" className="btn btn-ghost btn-sm" disabled={pending} onClick={() => setSora({ g: g.v, tur: 'qayta' })}>Yetmaganlarga qayta yuborish</button>}
                    {(h.ketmoqda || h.reja) && <button type="button" className="btn btn-ghost btn-sm" disabled={pending} onClick={() => bajar(() => tabrikToxta(bayram, g.v))}>{h.reja ? 'Rejani bekor qilish' : 'To‘xtatish'}</button>}
                  </>
                )}
              </div>
            </div>
          </section>
        )
      })}
    </div>
  )
}
