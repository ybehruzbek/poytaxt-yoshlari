import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { notFound } from 'next/navigation'

import { Belgi, BOLIMLAR } from '@/components/kabinet/bolimlar'
import { PageCrumbs } from '@/components/site/PageCrumbs'
import type { Locale } from '@/i18n/config'
import { nuqtali } from '@/lib/guvohnoma/muddat'
import { ochiqMalumot } from '@/lib/kabinet/ochiq'
import { YUTUQ_GURUHI, YUTUQ_HOLATI, yutuqGuruhi, yutuqIzohi } from '@/lib/kabinet/yutuq-turi'
import { clientIp, rateLimited } from '@/lib/rate-limit'

import '../../../kabinet.css'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: { absolute: 'Shaxsiy portfolio' }, robots: { index: false, follow: false }, referrer: 'no-referrer' }

const son = (n: number) => String(n).replace('.', ',')

/** QR kod orqali ochiladigan sahifa: egasi yoqadi va nima ko‘rinishini o‘zi tanlaydi. Telefon raqami va tug‘ilgan sana hech qachon chiqmaydi */
export default async function PortfolioRoute(props: { params: Promise<{ locale: Locale; token: string }> }) {
  const { locale, token } = await props.params
  if (rateLimited(clientIp(await headers()), 'tekshiruv')) notFound()
  const m = await ochiqMalumot(token)
  if (!m) notFound()
  const g = m.guvohnomalar
  const kodlar = [g?.azo, g?.vol, g?.rahbar].filter((x) => !!x)
  return (
    <div className="kbn">
      <header className="pg-head">
        <div className="wrap">
          <PageCrumbs locale={locale} path="/portfolio" extra={[{ label: 'Shaxsiy portfolio' }]} />
          <h1 className="h2 pg-title">Shaxsiy portfolio</h1>
        </div>
      </header>
      <section className="sec">
        <div className="wrap kbn-och">
          <section className="kbn-k kbn-shaxs">
            {/* eslint-disable-next-line @next/next/no-img-element -- shaxsiy rasm, umumiy rasm keshiga tushmasin */}
            {m.suratId ? <img src={`/api/portfolio/${token}`} width={112} height={149} alt="" /> : <span className="kbn-bosh" aria-hidden="true">{[...m.ism][0]}</span>}
            <div>
              <h2>{m.ism}</h2>
              {m.joy && <p>{m.joy}</p>}
              <div className="kbn-nlar">
                {m.unvon.map((u) => (
                  <span key={u.t} className={`kbn-n is-${u.c}`}>
                    {u.t}
                  </span>
                ))}
              </div>
              {kodlar.length > 0 && (
                <div className="kbn-nlar">
                  {kodlar.map((x) => (
                    <a key={x.id + (x.certNo ?? '')} className="kbn-kich" href={`/${locale}/tekshiruv/${x.certCode}`}>
                      {x.certNo} raqamini tekshirish
                    </a>
                  ))}
                </div>
              )}
            </div>
          </section>
          {YUTUQ_GURUHI.map((gr) => {
            const l = m.guruh.has(gr.v) ? m.yutuqlar.filter((y) => yutuqGuruhi(y.kind) === gr.v) : []
            return (
              l.length > 0 && (
                <section key={gr.v} className="kbn-k">
                  <h3>{gr.t}</h3>
                  <ul className="kbn-l">
                    {l.map((y) => (
                      <li key={y.id}>
                        <span className="kbn-ic">
                          <Belgi d={BOLIMLAR[4].d} />
                        </span>
                        <div>
                          <b>{y.title}</b>
                          <small>{yutuqIzohi(y)}</small>
                          {y.status === 'qabul' && y.link && (
                            <small className="kbn-amal">
                              <a href={y.link} target="_blank" rel="noopener noreferrer nofollow">
                                Dalilni ochish
                              </a>
                            </small>
                          )}
                        </div>
                        <span className={`kbn-n is-${YUTUQ_HOLATI[y.status].c}`}>{YUTUQ_HOLATI[y.status].t}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )
            )
          })}
          {m.soatlar.length > 0 && (
            <section className="kbn-k">
              <h3>Volontyorlik: {son(m.jami)} soat</h3>
              <ul className="kbn-l">
                {m.soatlar.map((s) => (
                  <li key={s.id}>
                    <span className="kbn-ic">
                      <Belgi d={BOLIMLAR[3].d} />
                    </span>
                    <div>
                      <b>{s.title}</b>
                      <small>{[nuqtali(s.date), s.task].filter(Boolean).join(', ')}</small>
                    </div>
                    <strong>{son(s.hours)} soat</strong>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <p className="kbn-ishonch">“Tasdiqlangan” belgisi bor ma’lumotning dalilini Toshkent shahar hududiy Kengashi tekshirgan. Sahifada nima ko‘rinishini egasi tanlaydi.</p>
        </div>
      </section>
    </div>
  )
}
