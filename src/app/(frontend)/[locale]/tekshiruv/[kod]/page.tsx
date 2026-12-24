import type { Metadata } from 'next'
import { headers } from 'next/headers'

import { PageCrumbs } from '@/components/site/PageCrumbs'
import type { Locale } from '@/i18n/config'
import { toJoriyAlifbo } from '@/lib/alifbo'
import { darajaNomi, guvohnomaHolati, HOLAT } from '@/lib/guvohnoma/daraja'
import { kodBoyicha } from '@/lib/guvohnoma/hujjat'
import { bugunSana, nuqtali } from '@/lib/guvohnoma/muddat'
import { clientIp, rateLimited } from '@/lib/rate-limit'

import '../../../guvohnoma.css'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: { absolute: 'Guvohnomani tekshirish' },
  robots: { index: false, follow: false },
}

/**
 * QR kod ochadigan ochiq sahifa. Eng kam ma’lumot: holat, raqam, familiya va ismning bosh harfi, bosqich, muddat.
 * Tug‘ilgan sana, telefon, surat, o‘qish joyi KO‘RSATILMAYDI.
 */
export default async function TekshiruvRoute(props: { params: Promise<{ locale: Locale; kod: string }> }) {
  const { locale, kod } = await props.params
  const cheklov = rateLimited(clientIp(await headers()), 'tekshiruv')
  const m = cheklov ? null : await kodBoyicha(kod.toUpperCase())
  const holat = m ? guvohnomaHolati(m, bugunSana()) : null
  const qator: [string, string][] = m
    ? [
        ['Guvohnoma raqami', m.certNo ?? ''],
        ['Egasi', `${toJoriyAlifbo(m.lastName ?? '')} ${[...(m.firstName ?? '')][0]?.toUpperCase() ?? ''}.`],
        ['A’zolik bosqichi', darajaNomi(m.level)],
        ['Berilgan sana', nuqtali(m.certIssuedAt)],
        ['Amal qilish muddati', nuqtali(m.certValidUntil)],
      ]
    : []
  return (
    <div className="gv">
      <header className="pg-head">
        <div className="wrap">
          <PageCrumbs locale={locale} path="/boglanish/azo-bolish" extra={[{ label: 'Guvohnomani tekshirish' }]} />
          <h1 className="h2 pg-title">Guvohnomani tekshirish</h1>
        </div>
      </header>
      <section className="sec gv-sec">
        <div className="wrap">
          <div className={`gv-tek is-${holat ?? 'yoq'}`} role="status">
            <h2>{cheklov ? 'So‘rovlar soni oshib ketdi' : holat ? HOLAT[holat].t : 'Guvohnoma topilmadi'}</h2>
            <p>
              {cheklov
                ? 'Iltimos, birozdan keyin qayta urinib ko‘ring.'
                : holat
                  ? HOLAT[holat].d
                  : 'Bunday kodli guvohnoma ro‘yxatda mavjud emas.'}
            </p>
            {m && holat !== 'bekor' && (
              <dl>
                {qator.map(([k, v]) => (
                  <div key={k}>
                    <dt>{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
              </dl>
            )}
            {m && holat === 'bekor' && (
              <dl>
                <div>
                  <dt>Guvohnoma raqami</dt>
                  <dd>{m.certNo}</dd>
                </div>
              </dl>
            )}
          </div>
        </div>
      </section>
    </div>
  )
}
