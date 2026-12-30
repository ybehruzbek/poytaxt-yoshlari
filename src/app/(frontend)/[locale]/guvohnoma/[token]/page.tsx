import { tilOqi } from '@/lib/til/til-server'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { Amallar } from '@/components/guvohnoma/Amallar'
import { BosqichHolati } from '@/components/guvohnoma/BosqichHolati'
import { MalumotTuzatish } from '@/components/guvohnoma/MalumotTuzatish'
import { RahbarSahifa } from '@/components/guvohnoma/RahbarSahifa'
import { VolontyorSahifa } from '@/components/guvohnoma/VolontyorSahifa'
import { SuratQoshish } from '@/components/guvohnoma/SuratQoshish'
import { PageCrumbs } from '@/components/site/PageCrumbs'
import type { Locale } from '@/i18n/config'
import { DARAJALAR, guvohnomaHolati, HOLAT } from '@/lib/guvohnoma/daraja'
import { tokenBoyicha } from '@/lib/guvohnoma/hujjat'
import { bugunSana } from '@/lib/guvohnoma/muddat'
import { ottlarRoyxati } from '@/lib/guvohnoma/ottlar'
import { malumotOl } from '@/lib/guvohnoma/tahrir-matn'

import '../../../azolik.css'
import '../../../guvohnoma.css'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: { absolute: 'Guvohnoma' },
  robots: { index: false, follow: false },
  // sahifadan chiqilganda shaxsiy havola boshqa saytlarga uzatilmaydi
  referrer: 'no-referrer',
}

/** A’zoning shaxsiy sahifasi: guvohnoma, yuklab olish va a’zolik bosqichi. Manzildagi kalitni faqat a’zo biladi. */
export default async function GuvohnomaRoute(props: { params: Promise<{ locale: Locale; token: string }> }) {
  const { locale, token } = await props.params
  const h = await tokenBoyicha(token)
  if (!h) notFound()
  if (h.tur === 'rahbar') return <RahbarSahifa locale={locale} token={token} m={h.m} />
  if (h.tur === 'volontyor') return <VolontyorSahifa locale={locale} token={token} m={h.m} />
  const m = h.m
  const holat = guvohnomaHolati(m, bugunSana())
  const asos = `/api/guvohnoma/${token}`
  const ru = (await tilOqi()) === 'ru'
  const bosqich = Math.max(0, DARAJALAR.findIndex((d) => d.v === m.level))
  return (
    <div className="gv">
      <header className="pg-head">
        <div className="wrap">
          <PageCrumbs locale={locale} path="/boglanish/azo-bolish" extra={[{ label: 'Guvohnoma' }]} />
          <h1 className="h2 pg-title">A’zolik guvohnomasi</h1>
        </div>
      </header>
      <section className="sec gv-sec">
        <div className="wrap">
          <p className={`gv-holat is-${holat}`}>
            <b>{HOLAT[holat].t}</b>
            <span>
              Guvohnoma raqami: <span className="gv-nb">{m.certNo}</span>
            </span>
          </p>
          {holat === 'bekor' ? (
            <p>Guvohnomangiz bekor qilingan. Batafsil ma’lumot olish uchun Kengashga murojaat qiling.</p>
          ) : (
            <>
              <div className="gv-karta">
                {/* eslint-disable-next-line @next/next/no-img-element -- shaxsiy rasm, umumiy rasm keshiga tushmasin */}
                <img src={`${asos}/old.webp${ru ? '?til=ru' : ''}`} width={1712} height={1080} alt="Guvohnomaning old tomoni" />
                {/* eslint-disable-next-line @next/next/no-img-element -- shaxsiy rasm, umumiy rasm keshiga tushmasin */}
                <img src={`${asos}/orqa.webp${ru ? '?til=ru' : ''}`} width={1712} height={1080} alt="Guvohnomaning orqa tomoni" />
              </div>
              <Amallar ru={ru} asos={asos} raqam={m.certNo ?? ''} />
              {holat === 'haqiqiy' && (
                <div className="gv-qosh">
                  {!m.photo && <h2 className="h2">Guvohnomaga surat qo‘shish</h2>}
                  <SuratQoshish token={token} bor={!!m.photo} />
                  <MalumotTuzatish token={token} m={{ ...malumotOl(m), email: '' }} ottlar={await ottlarRoyxati()} />
                </div>
              )}
            </>
          )}
        </div>
      </section>
      {holat !== 'bekor' && (
        <section className="sec gv-sec" id="bosqich">
          <div className="wrap">
            <div>
              <h2 className="h2">A’zolik bosqichingiz</h2>
              <ol className="gv-yol">
                {DARAJALAR.map((d, i) => (
                  <li key={d.v} className={i < bosqich ? 'is-otgan' : i === bosqich ? 'is-joriy' : undefined} aria-current={i === bosqich ? 'step' : undefined}>
                    <b>{d.t}</b>
                    <p>{d.d}</p>
                  </li>
                ))}
              </ol>
              {holat === 'haqiqiy' && <BosqichHolati token={token} m={m} />}
            </div>
          </div>
        </section>
      )}
    </div>
  )
}
