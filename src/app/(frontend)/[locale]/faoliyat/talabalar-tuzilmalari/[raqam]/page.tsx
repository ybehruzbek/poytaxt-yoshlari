import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { More } from '@/components/site/MoreBtn'
import { PageCrumbs } from '@/components/site/PageCrumbs'
import { TuzilmaBelgisi } from '@/components/tuzilma/Belgi'
import { son, TuzilmaKartalari, YonalishIkoni } from '@/components/tuzilma/Kartalar'
import { Matn } from '@/components/tuzilma/Matn'
import type { Locale } from '@/i18n/config'
import { bugunSana, nuqtali } from '@/lib/guvohnoma/muddat'
import { idsi, kartaQatori, raqamBoyicha, reyestr, shaxsOl, yangiliklari } from '@/lib/tuzilma/baza'
import { ishlar, joyi, oyNomi, qatorlari, tarkib, toliqNomi, turi, yonalish } from '@/lib/tuzilma/tur'

import '@/components/tuzilma/tuzilma-sayt.css'

export const dynamic = 'force-dynamic'
type P = { params: Promise<{ locale: Locale; raqam: string }> }
// tuzilma sahifasida rahbar va jamoa a’zolarining ismi bor: qidiruv tizimlariga faqat umumiy ro‘yxat ochiq
export async function generateMetadata(props: P): Promise<Metadata> {
  const o = await raqamBoyicha((await props.params).raqam.toUpperCase())
  return { title: o ? toliqNomi(o) : 'Talabalar tuzilmalari', robots: { index: false, follow: false } }
}
const boshHarf = (s: string) => s.split(' ').slice(0, 2).map((x) => x.match(/^(Sh|Ch|O‘|G‘|.)/)?.[0] ?? '').join('')

/**
 * Tuzilmaning ochiq sahifasi. Rahbar va boshqaruv tarkibi faqat roziligi bo‘lsa ko‘rinadi, telefonlar va faollik bahosi ko‘rsatilmaydi.
 * To‘ldirilmagan bo‘lim umuman chiqmaydi: sahifada bo‘sh joy qolmaydi.
 */
export default async function TuzilmaRoute(props: P) {
  const { locale, raqam } = await props.params
  const o = await raqamBoyicha(raqam.toUpperCase())
  if (!o) notFound()
  const asos = `/${locale}/faoliyat/talabalar-tuzilmalari`
  const men = `${asos}/${raqam.toLowerCase()}`
  const nom = toliqNomi(o)
  const l = [...ishlar(o.works)].sort((a, b) => b.oy.localeCompare(a.oy))
  const [yangilik, bosh, hammasi] = await Promise.all([yangiliklari(o.id), o.headPublic && idsi(o.head) ? shaxsOl(idsi(o.head)!).then((x) => x ?? { surat: null }) : null, o.place ? reyestr() : []])
  const boshqa = hammasi.filter((x) => x.id !== o.id && x.place === o.place).sort((a, b) => b.f.ball - a.f.ball || b.size - a.size)
  const yutuq = qatorlari(o.results)
  const foyda = qatorlari(o.gives)
  const jamoa = tarkib(o.team).filter((x) => x.och)
  // bosh surat yangilik kartasida ko‘ringanidan boshqasi bo‘lsin, bo‘lmasa oxirgi yangilikniki
  const surat = yangilik.find((x) => x.suratlar.length > 1)?.suratlar[1] ?? yangilik.find((x) => x.suratlar.length)?.suratlar[0]
  // maqsadi bilan bir xil yozilgan tarix takrorlanmaydi
  const tarix = o.history?.trim() && o.history.trim() !== o.goal.trim() ? o.history.trim() : ''
  // faqat “har hafta” degan bitta qator alohida karta bo‘lmaydi: u pastdagi ma’lumotlarga o‘tadi
  const yozilsa = !!(o.meet || o.meetPlace || o.join || o.telegram)
  const qoshilish = ([['Yig‘ilishi', o.often], ['Mashg‘ulot vaqti', o.meet, true], ['Mashg‘ulot joyi', o.meetPlace, true], ['Qanday qo‘shiladi', o.join, true]] as [string, string | null | undefined, boolean?][]).filter(([, v]) => v && yozilsa)
  return (
    <div className="ts">
      <header className="pg-head">
        <div className="wrap">
          <PageCrumbs locale={locale} path="/faoliyat/talabalar-tuzilmalari" extra={[{ label: nom }]} />
          <div className="ts-shapka">
            <span className={`ts-shapka__l ${o.logo ? 'is-logo' : ''}`}>{o.logo ? <TuzilmaBelgisi id={o.id} logo direction={o.direction} v={o.updatedAt} k={112} /> : <YonalishIkoni d={o.direction} k={60} />}</span>
            <div>
              <h1 data-asl="">{nom}</h1>
              <p>{joyi(o)}</p>
              <ul className="ts-teg">
                {[o.direction, o.direction2].filter(Boolean).map((d) => <li key={d}>{yonalish(d).t}</li>)}
                <li className="is-tasdiq"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg><span className="nb">{`Reyestrda: ${o.certNo}`}</span></li>
              </ul>
              {(o.telegram || o.instagram) && (
                <div className="ts-shapka__t">
                  {o.telegram && <a className="more-btn" href={`https://t.me/${o.telegram}`} target="_blank" rel="noopener noreferrer"><More>Telegram sahifasi</More></a>}
                  {o.instagram && <a className="more-btn" href={`https://instagram.com/${o.instagram}`} target="_blank" rel="noopener noreferrer"><More>Instagram sahifasi</More></a>}
                </div>
              )}
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element -- tayyor kichraytirilgan WEBP */}
            {surat && <img className="ts-shapka__r" src={`/api/tuzilma/rasm/${surat}`} alt="" />}
          </div>
        </div>
      </header>

      <section className="sec">
        <div className="wrap ts-sahifa">
          <div className="ts-asosiy">
            <section className="is-1">
              <h2>Tuzilma haqida</h2>
              <p className="ts-matn" data-asl=""><Matn m={o.goal} /></p>
              {foyda.length > 0 && <><h3>Qatnashganlar nimaga ega bo‘ladi</h3><ul className="ts-foyda">{foyda.map((x) => <li key={x} data-asl="">{x}</li>)}</ul></>}
            </section>
            {l.length > 0 && (
              <section className="is-3">
                <h2>Qilgan ishlari</h2>
                <ol className="ts-ish">
                  {l.map((x) => (
                    <li key={x.t + x.oy}>
                      <time>{oyNomi(x.oy)}</time>
                      <div><b data-asl="">{x.t}</b><small>{x.soni > 0 && <span>{`${x.soni} kishi qatnashgan`}</span>}{x.link && <a href={x.link} target="_blank" rel="noopener noreferrer nofollow">Tadbir haqida</a>}</small></div>
                    </li>
                  ))}
                </ol>
              </section>
            )}
            {yangilik.length > 0 && (
              <section className="is-4">
                <h2>Yangiliklari</h2>
                <ul className={`ts-yang n${Math.min(yangilik.length, 2)}`}>
                  {yangilik.slice(0, 6).map((x) => (
                    <li key={x.id}>
                      <Link href={`${men}/${x.id}`}>
                        {/* eslint-disable-next-line @next/next/no-img-element -- tayyor kichraytirilgan WEBP */}
                        {x.suratlar[0] && <img src={`/api/tuzilma/rasm/${x.suratlar[0]}`} alt="" loading="lazy" />}
                        <div><time dateTime={x.day}>{nuqtali(x.day)}</time><h3 data-asl="">{x.title}</h3><p data-asl="">{x.text}</p></div>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {yutuq.length > 0 && (
              <section className="is-5">
                <h2>Yutuqlari</h2>
                <ul className="ts-yutuq">{yutuq.map((x) => <li key={x}><YonalishIkoni d="sport" k={24} /><span data-asl=""><Matn m={x} /></span></li>)}</ul>
              </section>
            )}
            {tarix && (
              <section className="is-7">
                <h2>Tarixi</h2>
                <p className="ts-matn" data-asl=""><Matn m={tarix} /></p>
              </section>
            )}
          </div>
          <div className="ts-yon">
            {qoshilish.length > 0 && (
              <section className="ts-quti is-rangli is-2">
                <h2>Qo‘shilmoqchi bo‘lsangiz</h2>
                <dl>{qoshilish.map(([t, v, asl]) => <div key={t}><dt>{t}</dt><dd {...(asl ? { 'data-asl': '' } : {})}><Matn m={v ?? ''} /></dd></div>)}</dl>
              </section>
            )}
            {(bosh || jamoa.length > 0) && (
              <section className="ts-quti is-6">
                <h2>{bosh ? 'Rahbari' : 'Boshqaruv tarkibi'}</h2>
                {bosh && (
                  <div className="ts-rahbar">
                    {/* eslint-disable-next-line @next/next/no-img-element -- rahbar roziligi bilan, o‘zining guvohnoma surati */}
                    {bosh.surat ? <img src={`/api/tuzilma/rahbar/${o.id}`} width={90} height={120} alt="" /> : <span className="ts-harf">{boshHarf(o.headName)}</span>}
                    <div>
                      <b data-asl="">{o.headName}</b>
                      <small><span data-asl="">{o.headRole}</span>{!!o.headSince && <span className="nb">{`${o.headSince}-yildan beri`}</span>}</small>
                    </div>
                  </div>
                )}
                {bosh && o.headAbout && <details><summary>O‘zi haqida</summary><p data-asl="">{o.headAbout}</p></details>}
                {jamoa.length > 0 && <ul className="ts-jamoa">{jamoa.map((x) => <li key={x.n + x.v}><span className="ts-harf" aria-hidden="true">{boshHarf(x.n)}</span><div><b data-asl="">{x.n}</b><small data-asl="">{x.v}</small></div></li>)}</ul>}
              </section>
            )}
            <section className="ts-quti is-8">
              <h2>Umumiy ma’lumot</h2>
              <dl className="is-qator">
                {([['Turi', turi(o.kind).t], ['Faol a’zolari', o.size ? `${son(o.size)} kishi` : ''], ['Tashkil etilgan', o.founded ? `${o.founded}-yil` : ''], ['Asoschisi', o.founder, true], ['Yig‘ilishi', yozilsa ? '' : o.often], ['Ro‘yxatdan o‘tgan', o.certIssuedAt ? nuqtali(bugunSana(new Date(o.certIssuedAt))) : '']] as [string, string | null | undefined, boolean?][]).filter(([, v]) => v).map(([t, v, asl]) => <div key={t}><dt>{t}</dt><dd {...(asl ? { 'data-asl': '' } : {})}>{v}</dd></div>)}
              </dl>
            </section>
          </div>
        </div>
      </section>

      {boshqa.length > 0 && (
        <section className="sec">
          <div className="wrap">
            <div className="ts-ust ts-h">
              <h2 className="h2">Shu oliy ta’lim tashkilotidagi boshqa tuzilmalar</h2>
              {boshqa.length > 3 && <Link className="more-btn" href={`${asos}?joy=${encodeURIComponent(o.place!)}`}><More>{`Hammasi: ${boshqa.length + 1}`}</More></Link>}
            </div>
            <TuzilmaKartalari l={boshqa.slice(0, 3).map(kartaQatori)} asos={asos} joysiz />
          </div>
        </section>
      )}
    </div>
  )
}
