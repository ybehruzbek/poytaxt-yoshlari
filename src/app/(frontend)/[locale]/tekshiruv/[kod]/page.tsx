import type { Metadata } from 'next'
import { headers } from 'next/headers'

import { PageCrumbs } from '@/components/site/PageCrumbs'
import type { Locale } from '@/i18n/config'
import { toJoriyAlifbo } from '@/lib/alifbo'
import { darajaNomi, guvohnomaHolati, HOLAT } from '@/lib/guvohnoma/daraja'
import { kodBoyicha } from '@/lib/guvohnoma/hujjat'
import { lavozim } from '@/lib/guvohnoma/lavozim'
import { bugunSana, nuqtali } from '@/lib/guvohnoma/muddat'
import { jamiSoat, volDarajaNomi } from '@/lib/guvohnoma/volontyor-daraja'
import { clientIp, rateLimited } from '@/lib/rate-limit'
import { kodBoyicha as tuzilmaKodi } from '@/lib/tuzilma/baza'

import '../../../guvohnoma.css'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: { absolute: 'Guvohnomani tekshirish' },
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
}

/**
 * QR kod ochadigan ochiq sahifa. Eng kam ma’lumot: holat, raqam, familiya va ismning bosh harfi, bosqich, muddat.
 * Tug‘ilgan sana, telefon, surat, a’zoning o‘qish joyi KO‘RSATILMAYDI. Yetakchi va koordinatorda lavozim va OTT
 * ko‘rsatiladi: guvohnomaning o‘zi shu vakolatni tasdiqlaydi.
 */
export default async function TekshiruvRoute(props: { params: Promise<{ locale: Locale; kod: string }> }) {
  const { locale, kod } = await props.params
  const cheklov = rateLimited(clientIp(await headers()), 'tekshiruv')
  const h = cheklov ? null : await kodBoyicha(kod.toUpperCase())
  const m = h?.m
  const tz = h || cheklov ? null : await tuzilmaKodi(kod.toUpperCase())
  const holat = m ? guvohnomaHolati(m, bugunSana()) : (tz?.holat ?? null)
  const raqam = m?.certNo ?? tz?.no
  const qator: [string, string][] = h && m
    ? [
        ['Guvohnoma raqami', m.certNo ?? ''],
        ['Egasi', `${toJoriyAlifbo(m.lastName ?? '')} ${[...(m.firstName ?? '')][0]?.toUpperCase() ?? ''}.`],
        ...(h.tur === 'azo'
          ? [['A’zolik bosqichi', darajaNomi(h.m.level)] as [string, string]]
          : h.tur === 'volontyor'
            ? ([
                ['Volontyorlik darajasi', volDarajaNomi(h.m.level)],
                ...(h.m.level === 'lider' && h.m.team ? [['Jamoasi', toJoriyAlifbo(h.m.team)]] : []),
                ...(h.m.direction ? [['Yo‘nalishi', toJoriyAlifbo(h.m.direction)]] : []),
                ['Tasdiqlangan soatlari', `${jamiSoat(h.m.hours)} soat`],
              ] as [string, string][])
            : ([
              ['Faoliyat turi', lavozim(h.m.post).t],
              ['Oliy ta’lim tashkiloti', toJoriyAlifbo(h.m.place)],
              ...(h.m.unit ? [[lavozim(h.m.post).maydon, toJoriyAlifbo(h.m.unit)]] : []),
            ] as [string, string][])),
        ['Berilgan sana', nuqtali(m.certIssuedAt)],
        ['Amal qilish muddati', nuqtali(m.certValidUntil)],
      ]
    : tz
      ? [['Guvohnoma raqami', tz.no], ...tz.qator.map(([k, v]) => [k, /^\d{4}-\d\d-\d\d$/.test(v) ? nuqtali(v) : v] as [string, string])]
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
            {raqam && holat !== 'bekor' && (
              <dl>
                {qator.map(([k, v]) => (
                  <div key={k}>
                    <dt>{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
              </dl>
            )}
            {raqam && holat === 'bekor' && (
              <dl>
                <div>
                  <dt>Guvohnoma raqami</dt>
                  <dd>{raqam}</dd>
                </div>
              </dl>
            )}
          </div>
        </div>
      </section>
    </div>
  )
}
