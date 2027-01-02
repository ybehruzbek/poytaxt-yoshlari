import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { PageCrumbs } from '@/components/site/PageCrumbs'
import { TuzilmaBelgisi } from '@/components/tuzilma/Belgi'
import { TuzilmaKartalari } from '@/components/tuzilma/Kartalar'
import type { Locale } from '@/i18n/config'
import { bugunSana, nuqtali } from '@/lib/guvohnoma/muddat'
import { idsi, raqamBoyicha, reyestr, shaxsOl, yangiliklari } from '@/lib/tuzilma/baza'
import ikon from '@/lib/tuzilma/ikon.json'
import { ishlar, joyi, oyNomi, RANG, toliqNomi, turi, yonalish, yutuqlari } from '@/lib/tuzilma/tur'

import '@/components/tuzilma/tuzilma.css'

export const dynamic = 'force-dynamic'
type P = { params: Promise<{ locale: Locale; raqam: string }> }
export async function generateMetadata(props: P): Promise<Metadata> {
  const o = await raqamBoyicha((await props.params).raqam.toUpperCase())
  return { title: o ? toliqNomi(o) : 'Talabalar tuzilmalari', robots: { index: false, follow: false } }
}

/** Tuzilmaning ochiq sahifasi. Rahbar haqidagi ma’lumot faqat o‘zi rozi bo‘lsa ko‘rinadi, telefoni va faollik bahosi ko‘rsatilmaydi */
export default async function TuzilmaRoute(props: P) {
  const { locale, raqam } = await props.params
  const o = await raqamBoyicha(raqam.toUpperCase())
  if (!o) notFound()
  const asos = `/${locale}/faoliyat/talabalar-tuzilmalari`
  const men = `${asos}/${raqam.toLowerCase()}`
  const nom = toliqNomi(o)
  const d = yonalish(o.direction)
  const [c, c2] = RANG[d.c]
  const l = [...ishlar(o.works)].sort((a, b) => b.oy.localeCompare(a.oy))
  const [yangilik, bosh, hammasi] = await Promise.all([yangiliklari(o.id), o.headPublic && idsi(o.head) ? shaxsOl(idsi(o.head)!) : null, o.place ? reyestr() : []])
  const boshqa = hammasi.filter((x) => x.id !== o.id && x.place === o.place).sort((a, b) => b.f.ball - a.f.ball || b.size - a.size)
  const yutuq = yutuqlari(o.results)
  const qatnashgan = l.reduce((s, x) => s + x.soni, 0)
  const yosh = o.founded ? Number(bugunSana().slice(0, 4)) - o.founded : 0
  // sonlar rahbar kiritgan va tasdiqlangan yozuvlardan: nol bo‘lgani ko‘rsatilmaydi
  const raqamlar = ([
    [yosh, 'yildan beri faoliyat yuritadi'],
    [o.size, 'faol a’zo'],
    [l.length + yangilik.length, 'tadbir va loyiha'],
    [qatnashgan, 'kishi tadbirlarida qatnashgan'],
    [yutuq.length, 'yutuq'],
  ] as [number, string][]).filter(([n]) => n > 0)
  const q: [string, React.ReactNode, boolean?][] = [
    ['Yo‘nalishi', [d.t, o.direction2 && yonalish(o.direction2).t].filter(Boolean).map((t) => <span key={String(t)} style={{ display: 'block' }}>{t}</span>)],
    ['Turi', turi(o.kind).t],
    ['Asos solingan', o.founded ? `${o.founded}-yil` : ''],
    ['Asos solgan', o.founder, true],
    ['Yig‘ilishi', o.often],
    ['Reyestr raqami', o.certNo],
  ]
  return (
    <>
      <header className="pg-head">
        <div className="wrap">
          <PageCrumbs locale={locale} path="/faoliyat/talabalar-tuzilmalari" extra={[{ label: 'Faoliyat' }, { label: 'Talabalar tuzilmalari', href: '/faoliyat/talabalar-tuzilmalari' }, { label: nom }]} />
          <div className="tz-hero" style={{ background: `linear-gradient(120deg, ${c}, ${c2})` }}>
            <svg className="tz-hero__b" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ikon[d.v] }} />
            {o.logo && <span className="tz-hero__l"><TuzilmaBelgisi id={o.id} logo direction={o.direction} v={o.updatedAt} k={132} /></span>}
            <div>
              <h1 data-asl="">{nom}</h1>
              <p>{joyi(o)}</p>
              <span className="tz-tasdiq"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>{`Ro‘yxatdan o‘tgan, ${o.certNo}`}</span>
            </div>
          </div>
        </div>
      </header>
      {raqamlar.length > 1 && (
        <section className="sec tz-raqam-sec">
          <div className="wrap">
            <h2 className="sr-only">Faoliyati raqamlarda</h2>
            <dl className="tz-raqam">{raqamlar.map(([n, t]) => <div key={t}><dt>{t}</dt><dd style={{ color: c }}>{n.toLocaleString('ru-RU')}</dd></div>)}</dl>
          </div>
        </section>
      )}
      <section className="sec" style={{ paddingTop: 0 }}>
        <div className="wrap tz-ikki">
          <div className="tz-ustun">
            <div className="tz-quti">
              <h2>Nima bilan shug‘ullanadi</h2>
              <p data-asl="" style={{ whiteSpace: 'pre-line' }}>{o.goal}</p>
            </div>
            {yangilik.length > 0 && (
              <div className="tz-quti">
                <h2>Yangiliklari</h2>
                <ul className="tz-news">
                  {yangilik.slice(0, 5).map((x) => (
                    <li key={x.id}>
                      <Link href={`${men}/${x.id}`}>
                        {/* eslint-disable-next-line @next/next/no-img-element -- tayyor kichraytirilgan WEBP */}
                        {x.suratlar[0] && <img src={`/api/tuzilma/rasm/${x.suratlar[0]}?k=480`} alt="" loading="lazy" />}
                        <div><time dateTime={x.day}>{nuqtali(x.day)}</time><b data-asl="">{x.title}</b><span data-asl="">{x.text.slice(0, 150)}</span></div>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {yutuq.length > 0 && (
              <div className="tz-quti">
                <h2>Yutuqlari</h2>
                <ul className="tz-yutuq">{yutuq.map((x) => <li key={x}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ikon.sport }} /><span data-asl="">{x}</span></li>)}</ul>
              </div>
            )}
            {l.length > 0 && (
              <div className="tz-quti">
                <h2>Qilgan ishlari</h2>
                <ol className="tz-vaqt">
                  {l.map((x) => (
                    <li key={x.t + x.oy}>
                      <time>{oyNomi(x.oy)}</time>
                      <div><b data-asl="">{x.t}</b><small>{x.soni > 0 && <span>{`${x.soni} kishi qatnashgan`}</span>}{x.link && <a href={x.link} target="_blank" rel="noopener noreferrer nofollow">Batafsil</a>}</small></div>
                    </li>
                  ))}
                </ol>
              </div>
            )}
            {o.history && <div className="tz-quti"><h2>Tarixi</h2><p data-asl="" style={{ whiteSpace: 'pre-line' }}>{o.history}</p></div>}
          </div>
          <aside className="tz-ustun">
            {bosh && (
              <div className="tz-quti tz-bosh-k">
                <h2>Rahbari</h2>
                <div>
                  {/* eslint-disable-next-line @next/next/no-img-element -- rahbar roziligi bilan, o‘zining guvohnoma surati */}
                  {bosh.surat && <img src={`/api/tuzilma/rahbar/${o.id}`} width={120} height={160} alt="" />}
                  <div><b data-asl="">{o.headName}</b><span data-asl="">{o.headRole}</span><small>{`${o.headSince}-yildan beri`}</small></div>
                </div>
                {o.headAbout && <p data-asl="" style={{ whiteSpace: 'pre-line' }}>{o.headAbout}</p>}
              </div>
            )}
            <div className="tz-quti">
              <h2>Tuzilma haqida</h2>
              <dl className="tz-dl">{q.filter(([, v]) => v && !(Array.isArray(v) && !v.length)).map(([t, v, asl]) => <div key={t}><dt>{t}</dt><dd {...(asl ? { 'data-asl': '' } : {})}>{v}</dd></div>)}</dl>
              {(o.telegram || o.instagram) && (
                <div className="tz-tugma">
                  {o.telegram && <a className="btn btn-primary" href={`https://t.me/${o.telegram}`} target="_blank" rel="noopener noreferrer">Telegram orqali bog‘lanish</a>}
                  {o.instagram && <a className="btn" href={`https://instagram.com/${o.instagram}`} target="_blank" rel="noopener noreferrer">Instagram</a>}
                </div>
              )}
              <p className="tz-yangi">{`Ma’lumot yangilangan: ${nuqtali(bugunSana(new Date(o.updatedAt)))}`}</p>
            </div>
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
