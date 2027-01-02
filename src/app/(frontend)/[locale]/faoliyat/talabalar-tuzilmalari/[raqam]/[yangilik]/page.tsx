import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { More } from '@/components/site/MoreBtn'
import { PageCrumbs } from '@/components/site/PageCrumbs'
import type { Locale } from '@/i18n/config'
import { nuqtali } from '@/lib/guvohnoma/muddat'
import { raqamBoyicha, yangiliklari } from '@/lib/tuzilma/baza'
import { joyi, toliqNomi } from '@/lib/tuzilma/tur'

import '@/components/tuzilma/tuzilma-sayt.css'

export const dynamic = 'force-dynamic'
type P = { params: Promise<{ locale: Locale; raqam: string; yangilik: string }> }
const ol = async (p: P['params']) => {
  const { raqam, yangilik } = await p
  const o = await raqamBoyicha(raqam.toUpperCase())
  const x = o && (await yangiliklari(o.id)).find((v) => String(v.id) === yangilik)
  return o && x ? { o, x } : null
}
export const generateMetadata = async (props: P): Promise<Metadata> => ({ title: (await ol(props.params))?.x.title ?? 'Talabalar tuzilmalari', robots: { index: false, follow: false } })

/** Tuzilmaning bitta yangiligi: matni va hamma suratlari */
export default async function TuzilmaYangiligi(props: P) {
  const { locale, raqam } = await props.params
  const r = await ol(props.params)
  if (!r) notFound()
  const { o, x } = r
  const asos = '/faoliyat/talabalar-tuzilmalari'
  return (
    <div className="ts">
      <header className="pg-head">
        <div className="wrap">
          <PageCrumbs locale={locale} path={asos} extra={[{ label: 'Faoliyat' }, { label: 'Talabalar tuzilmalari', href: asos }, { label: toliqNomi(o), href: `${asos}/${raqam.toLowerCase()}` }, { label: x.title }]} />
          <h1 className="h2 pg-title" data-asl="">{x.title}</h1>
        </div>
      </header>
      <section className="sec" style={{ paddingTop: 0 }}>
        <div className="wrap">
          <article className="ts-maqola">
            <p><time dateTime={x.day}>{nuqtali(x.day)}</time>. <Link href={`/${locale}${asos}/${raqam.toLowerCase()}`} data-asl="">{toliqNomi(o)}</Link>, {joyi(o)}</p>
            <div className={`ts-maqola__r n${x.suratlar.length}`}>
              {/* eslint-disable-next-line @next/next/no-img-element -- tayyor kichraytirilgan WEBP */}
              {x.suratlar.map((s) => <img key={s} src={`/api/tuzilma/rasm/${s}`} alt="" />)}
            </div>
            <p className="ts-matn" data-asl="">{x.text}</p>
            {x.link && <a className="more-btn" href={x.link} target="_blank" rel="noopener noreferrer nofollow"><More /></a>}
          </article>
        </div>
      </section>
    </div>
  )
}
