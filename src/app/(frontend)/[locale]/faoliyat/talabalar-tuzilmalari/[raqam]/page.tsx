import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { PageCrumbs } from '@/components/site/PageCrumbs'
import { TuzilmaBelgisi } from '@/components/tuzilma/Belgi'
import { TuzilmaKartalari } from '@/components/tuzilma/Kartalar'
import type { Locale } from '@/i18n/config'
import { bugunSana, nuqtali } from '@/lib/guvohnoma/muddat'
import { raqamBoyicha, reyestr } from '@/lib/tuzilma/baza'
import ikon from '@/lib/tuzilma/ikon.json'
import { ishlar, joyi, oyNomi, RANG, toliqNomi, turi, yonalish } from '@/lib/tuzilma/tur'

import '@/components/tuzilma/tuzilma.css'

export const dynamic = 'force-dynamic'
type P = { params: Promise<{ locale: Locale; raqam: string }> }
export async function generateMetadata(props: P): Promise<Metadata> {
  const o = await raqamBoyicha((await props.params).raqam.toUpperCase())
  return { title: o ? toliqNomi(o) : 'Talabalar tuzilmalari', robots: { index: false, follow: false } }
}

/** Tuzilmaning ochiq sahifasi. Rahbar ismi faqat o‘zi rozi bo‘lsa ko‘rinadi, telefoni va faollik bahosi ko‘rsatilmaydi */
export default async function TuzilmaRoute(props: P) {
  const { locale, raqam } = await props.params
  const o = await raqamBoyicha(raqam.toUpperCase())
  if (!o) notFound()
  const asos = `/${locale}/faoliyat/talabalar-tuzilmalari`
  const nom = toliqNomi(o)
  const d = yonalish(o.direction)
  const [c, c2] = RANG[d.c]
  const l = [...ishlar(o.works)].sort((a, b) => b.oy.localeCompare(a.oy))
  const boshqa = o.place ? (await reyestr()).filter((x) => x.id !== o.id && x.place === o.place).sort((a, b) => b.f.ball - a.f.ball || b.size - a.size) : []
  const q: [string, React.ReactNode, boolean?][] = [
    ['Yo‘nalishi', [d.t, o.direction2 && yonalish(o.direction2).t].filter(Boolean).map((t) => <span key={String(t)} style={{ display: 'block' }}>{t}</span>)],
    ['Turi', turi(o.kind).t],
    ['Tashkil topgan yili', o.founded || ''],
    ['Faol a’zolari', o.size ? `${o.size} nafar` : ''],
    ['Yig‘ilishi', o.often],
    ['Rahbari', o.headPublic ? o.headName : '', true],
  ]
  return (
    <>
      <header className="pg-head">
        <div className="wrap">
          <PageCrumbs locale={locale} path="/faoliyat/talabalar-tuzilmalari" extra={[{ label: 'Faoliyat' }, { label: 'Talabalar tuzilmalari', href: '/faoliyat/talabalar-tuzilmalari' }, { label: nom }]} />
          <div className="tz-hero" style={{ background: `linear-gradient(120deg, ${c}, ${c2})` }}>
            <svg className="tz-hero__b" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ikon[d.v] }} />
            {o.logo && <TuzilmaBelgisi id={o.id} logo direction={o.direction} v={o.updatedAt} k={112} />}
            <div>
              <h1 data-asl="">{nom}</h1>
              <p>{joyi(o)}</p>
              <span className="tz-tasdiq"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>{`Ro‘yxatdan o‘tgan, ${o.certNo}`}</span>
            </div>
          </div>
        </div>
      </header>
      <section className="sec" style={{ paddingTop: 0 }}>
        <div className="wrap tz-ikki">
          <div className="tz-quti">
            <h2>Nima bilan shug‘ullanadi</h2>
            <p data-asl="" style={{ whiteSpace: 'pre-line' }}>{o.goal}</p>
            {l.length > 0 && (
              <>
                <h2>Qilgan ishlari</h2>
                <ol className="tz-vaqt">
                  {l.map((x) => (
                    <li key={x.t + x.oy}>
                      <time>{oyNomi(x.oy)}</time>
                      <div><b data-asl="">{x.t}</b><small>{x.soni > 0 && <span>{`${x.soni} kishi qatnashgan`}</span>}{x.link && <a href={x.link} target="_blank" rel="noopener noreferrer nofollow">Batafsil</a>}</small></div>
                    </li>
                  ))}
                </ol>
              </>
            )}
            {o.results && <><h2>Yutuq va natijalari</h2><p data-asl="" style={{ whiteSpace: 'pre-line' }}>{o.results}</p></>}
          </div>
          <aside className="tz-quti">
            <dl className="tz-dl">
              {q.filter(([, v]) => v && !(Array.isArray(v) && !v.length)).map(([t, v, asl]) => <div key={t}><dt>{t}</dt><dd {...(asl ? { 'data-asl': '' } : {})}>{v}</dd></div>)}
            </dl>
            {(o.telegram || o.instagram) && (
              <div className="tz-tugma">
                {o.telegram && <a className="btn btn-primary" href={`https://t.me/${o.telegram}`} target="_blank" rel="noopener noreferrer">Telegram orqali bog‘lanish</a>}
                {o.instagram && <a className="btn" href={`https://instagram.com/${o.instagram}`} target="_blank" rel="noopener noreferrer">Instagram</a>}
              </div>
            )}
            <p className="tz-yangi">{`Ma’lumot yangilangan: ${nuqtali(bugunSana(new Date(o.updatedAt)))}`}</p>
          </aside>
        </div>
        {boshqa.length > 0 && (
          <div className="wrap tz-boshqa">
            <h2 className="h3">Shu oliy ta’lim tashkilotidagi boshqa tuzilmalar</h2>
            <TuzilmaKartalari l={boshqa.slice(0, 6)} asos={asos} />
            {boshqa.length > 6 && <p><Link href={`${asos}?joy=${encodeURIComponent(o.place!)}`}>{`Hammasini ko‘rish: ${boshqa.length + 1}`}</Link></p>}
          </div>
        )}
      </section>
    </>
  )
}
