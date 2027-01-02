import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { PageCrumbs } from '@/components/site/PageCrumbs'
import { TuzilmaBelgisi } from '@/components/tuzilma/Belgi'
import type { Locale } from '@/i18n/config'
import { azolarim, raqamBoyicha } from '@/lib/tuzilma/baza'
import { joyi, toliqNomi, turi, yonalish } from '@/lib/tuzilma/tur'

import '@/components/tuzilma/tuzilma.css'

export const dynamic = 'force-dynamic'
type P = { params: Promise<{ locale: Locale; raqam: string }> }
export async function generateMetadata(props: P): Promise<Metadata> {
  const o = await raqamBoyicha((await props.params).raqam.toUpperCase())
  return { title: o ? toliqNomi(o) : 'Talabalar tuzilmalari', robots: { index: false, follow: false } }
}

/** Tuzilmaning ochiq sahifasi. Rahbar ismi faqat o‘zi rozi bo‘lsa ko‘rinadi, a’zolar ro‘yxati ko‘rsatilmaydi */
export default async function TuzilmaRoute(props: P) {
  const { locale, raqam } = await props.params
  const o = await raqamBoyicha(raqam.toUpperCase())
  if (!o) notFound()
  const asos = `/${locale}/faoliyat/talabalar-tuzilmalari`
  const nom = toliqNomi(o)
  const azo = (await azolarim(o.id, ['qabul'])).length
  const q: [string, React.ReactNode, boolean?][] = [
    ['Reyestr raqami', o.certNo],
    ['Turi', turi(o.kind).t],
    ['Yo‘nalishi', yonalish(o.direction).t],
    ['Tashkil topgan yili', o.founded],
    ['Rahbari', o.headPublic ? o.headName : '', true],
    ['Guvohnomali a’zolari', `${azo} nafar`],
    ['Uchrashuvlari', o.meeting, true],
    ['Telegram', o.telegram && <a href={`https://t.me/${o.telegram}`} target="_blank" rel="noopener noreferrer">@{o.telegram}</a>, true],
    ['Instagram', o.instagram && <a href={`https://instagram.com/${o.instagram}`} target="_blank" rel="noopener noreferrer">@{o.instagram}</a>, true],
  ]
  return (
    <>
      <header className="pg-head">
        <div className="wrap">
          <PageCrumbs locale={locale} path="/faoliyat/talabalar-tuzilmalari" extra={[{ label: 'Faoliyat' }, { label: 'Talabalar tuzilmalari', href: '/faoliyat/talabalar-tuzilmalari' }, { label: nom }]} />
          <div className="tz-bosh">
            <TuzilmaBelgisi id={o.id} logo={!!o.logo} direction={o.direction} v={o.updatedAt} k={88} />
            <div>
              <h1 className="h2 pg-title" data-asl="">{nom}</h1>
              <p>{joyi(o)}</p>
            </div>
          </div>
        </div>
      </header>
      <section className="sec" style={{ paddingTop: 0 }}>
        <div className="wrap tz-ikki">
          <div className="tz-quti">
            <h2>Maqsadi</h2>
            <p data-asl="" style={{ whiteSpace: 'pre-line' }}>{o.goal}</p>
            <h2>Qilgan ishlari</h2>
            <ol data-asl="">{o.works.split('\n').map((x) => <li key={x}>{x}</li>)}</ol>
          </div>
          <aside className="tz-quti">
            <dl className="tz-dl">
              {q.filter(([, v]) => v).map(([t, v, asl]) => <div key={t}><dt>{t}</dt><dd {...(asl ? { 'data-asl': '' } : {})}>{v}</dd></div>)}
            </dl>
            {o.open ? <Link className="btn btn-primary" href={`/${locale}/kabinet/tuzilmam/a${o.id}`}>A’zo bo‘lish</Link> : <p>Hozircha yangi a’zo qabul qilinmaydi.</p>}
            <p style={{ marginTop: 14 }}><Link href={asos}>Barcha tuzilmalar</Link></p>
          </aside>
        </div>
      </section>
    </>
  )
}
