import Link from 'next/link'
import type { Payload, Where } from 'payload'

import { HisobotBlok } from '@/components/boshqaruv/Hisobot'
import { Icon } from '@/components/boshqaruv/Icon'
import { OsishChizigi, Papka } from '@/components/boshqaruv/Papka'
import { Top } from '@/components/boshqaruv/Shell'
import { NEWS_CATEGORIES } from '@/collections/News'
import type { Media } from '@/payload-types'
import { getPayloadClient, requireUser } from '@/lib/boshqaruv/auth'
import { hisobot } from '@/lib/hisobot'
import { logError } from '@/lib/log-error'
import { kuni } from '@/lib/tadbir/xabar'
import { bugungiIshlar } from '@/lib/boshqaruv/bugun'
import { navbatXavfsiz } from '@/lib/boshqaruv/navbat'
import { tadbirlar } from '@/lib/boshqaruv/tadbir'
import { son } from '@/lib/hisobot-turi'
import { bugunSarlavha, kunOldin, kutgani, soatDaqiqa, oyChegaralari, oyNomi, qisqaVaqt, sanaVaqt } from '@/lib/boshqaruv/vaqt'

export const metadata = { title: { absolute: 'Boshqaruv paneli' } }

const CAT = Object.fromEntries(NEWS_CATEGORIES.map((c) => [c.value, c.label])) as Record<string, string>
const thumb = (img: unknown) => {
  const m = img as Media | null | undefined
  return m && typeof m === 'object' ? (m.sizes?.thumb?.url ?? m.url ?? null) : null
}
const harfi = (s: string) => ([...s.replace(/^[^\p{L}\d]+/u, '')][0] ?? '?').toLocaleUpperCase('uz')
const safeCount = (p: Promise<{ totalDocs: number }>) => p.then((r) => r.totalDocs).catch(() => 0)

async function content(payload: Payload) {
  const { oy, prevOy, kun, start, prev, prevSame } = oyChegaralari()
  // sanasi hali kelmagan (rejalashtirilgan) yangilik saytda yo‘q — “e’lon qilingan” hisobiga kirmaydi
  const pub: Where = { and: [{ _status: { equals: 'published' } }, { publishedAt: { less_than_equal: new Date().toISOString() } }] }
  const card = { title: true, category: true, publishedAt: true, updatedAt: true, image: true, _status: true } as const
  const [thisMonth, lastMonth, drafts, recent, draftList, changed] = await Promise.all([
    safeCount(payload.count({ collection: 'news', where: { and: [pub, { publishedAt: { greater_than_equal: start } }] }, overrideAccess: true })),
    safeCount(
      payload.count({
        collection: 'news',
        where: { and: [pub, { publishedAt: { greater_than_equal: prev } }, { publishedAt: { less_than: prevSame } }] },
        overrideAccess: true,
      }),
    ),
    safeCount(payload.count({ collection: 'news', where: { _status: { equals: 'draft' } }, overrideAccess: true })),
    payload.find({ collection: 'news', where: pub, sort: '-publishedAt', limit: 4, depth: 1, select: card, overrideAccess: true }),
    payload.find({ collection: 'news', where: { _status: { equals: 'draft' } }, sort: 'updatedAt', limit: 3, depth: 1, select: card, overrideAccess: true }),
    payload.find({ collection: 'news', sort: '-updatedAt', limit: 4, depth: 0, select: { title: true, updatedAt: true, createdAt: true, publishedAt: true, _status: true }, overrideAccess: true }),
  ])
  return { oy, prevOy, kun, thisMonth, lastMonth, drafts, recent: recent.docs, draftList: draftList.docs, changed: changed.docs }
}

export default async function Dashboard() {
  const user = await requireUser()
  const payload = await getPayloadClient()
  const isContent = user.role === 'admin' || user.role === 'muharrir'
  // hisobot faqat a’zolar bilan ishlaydigan xodimlarga; u ochilmasa ham bugungi ishlar ko‘rinadi
  const hisobotli = user.role === 'admin' || user.role === 'operator'
  const [ishlar, navbat, yaqin, ct, h] = await Promise.all([
    bugungiIshlar(user.role),
    navbatXavfsiz(user.role),
    hisobotli ? tadbirlar().then((l) => l.filter((x) => x.start > new Date().toISOString() && x.status !== 'bekor').reverse().slice(0, 2)).catch(() => []) : [],
    isContent ? content(payload) : null,
    hisobotli ? hisobot(14).catch((e) => (logError('hisobot', e), null)) : null,
  ])

  const jami = ishlar.reduce((n, x) => n + x.n, 0)
  const hozir = new Date().toISOString()
  // eng muhim to‘rttasi papka bo‘lib turadi, qolgani bitta qatorda
  const [asosiy, boshqa] = [ishlar.slice(0, 4), ishlar.slice(4)]
  const diff = ct ? ct.thisMonth - ct.lastMonth : 0

  return (
    <>
      <Top title="Bugungi ishlar" sub={`${bugunSarlavha()}. ${jami > 0 ? `${jami} ta ish kutmoqda` : 'Kutayotgan ish yo‘q'}`}>
        <a className="btn btn-ghost" href="/uz" target="_blank" rel="noopener noreferrer">
          <Icon name="ext" size={18} />
          Saytni ochish
        </a>
        {isContent && (
          <Link className="btn btn-primary" href="/boshqaruv/yangiliklar/yangi" prefetch={false}>
            <Icon name="plus" size={18} />
            <span>Yangilik qo‘shish</span>
          </Link>
        )}
      </Top>

      <div className="content">
        {asosiy.length > 0 && (
          <div className="papkalar">
            {asosiy.map((x, i) => (
              <Papka key={x.kalit} href={x.href} n={x.n} t={x.q} izoh={x.izoh} asosiy={i === 0} yuzlar={navbat.filter((y) => y.kalit === x.kalit).map((y) => ({ id: y.id, surat: y.surat, harf: harfi(y.kim) }))} />
            ))}
          </div>
        )}
        {boshqa.length > 0 && (
          <ul className="boshqa" aria-label="Boshqa ishlar">
            {boshqa.map((x) => (
              <li key={x.kalit}>
                <Link href={x.href} title={x.izoh || undefined} prefetch={false}>
                  {x.q}
                  <b>{x.n}</b>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <div className={h ? 'ustun' : undefined}>
          <section className="nvb" aria-labelledby="nvb-t">
            <h2 id="nvb-t">Navbat</h2>
            {navbat.length === 0 ? (
              <div className="empty-state">
                <Icon name="check" size={32} />
                <b>Kutayotgan ish yo‘q</b>
              </div>
            ) : (
              <ul>
                {navbat.map((x) => {
                  const kech = kunOldin(x.vaqt) >= 3
                  return (
                    <li key={x.id}>
                      <Link href={x.href} prefetch={false}>
                        {x.surat ? <img src={x.surat} alt="" width={46} height={46} loading="lazy" /> : <span className="ava" aria-hidden="true">{harfi(x.kim)}</span>}
                        <span className="nvb__k">
                          <b>{x.kim}</b>
                          <small>{x.joy}</small>
                        </span>
                        <span className="nvb__m">
                          {x.mazmun}
                          <small>{x.tur}</small>
                        </span>
                        <time dateTime={x.vaqt} className={kech ? 'is-kech' : undefined}>
                          {kutgani(x.vaqt)}
                        </time>
                        <span className="btn btn-sm btn-ghost">{x.amal}</span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
          {h && (
            <aside className="yon" aria-label="Umumiy holat">
              <Link className="yon__k" href="/boshqaruv/azolar?holat=haqiqiy" prefetch={false}>
                <h2>A’zolar</h2>
                <b className="yon__n">{son(h.jami.azo)}</b>
                <small>{`bugun ${son(h.jami.bugun)}, oxirgi ${h.davr} kunda ${son(h.azoKun.reduce((a, x) => a + x.n, 0))} nafar`}</small>
                <OsishChizigi l={h.azoKun.map((x) => x.n)} />
              </Link>
              <Link className="yon__k" href="/boshqaruv/tashkilotlar?tur=yetakchisiz" prefetch={false}>
                <h2>Yetakchisi bor OTTlar</h2>
                <span className="yon__q">
                  <b className="yon__n">{son(h.jami.yetakchi)}</b>
                  <small>{`${son(h.jami.ott)} tadan`}</small>
                </span>
                <span className="yon__u" aria-hidden="true">
                  <i style={{ width: `${Math.round((h.jami.yetakchi / Math.max(1, h.jami.ott)) * 100)}%` }} />
                </span>
              </Link>
              {yaqin.length > 0 && (
                <section className="yon__k">
                  <h2>Yaqin tadbirlar</h2>
                  <ul className="yon__t">
                    {yaqin.map((x) => (
                      <li key={x.id}>
                        <Link href={`/boshqaruv/tadbirlar/${x.id}`} prefetch={false}>
                          <span className="ava">{Number(kuni(x.start).slice(0, 2))}</span>
                          <span>
                            <b>{x.title}</b>
                            <small>{`${soatDaqiqa(x.start)}, ${x.boradi} kishi yozilgan`}</small>
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </aside>
          )}
        </div>
        {h && <HisobotBlok h={h} />}
        <div className={ct ? 'grid-dash' : 'stack'}>
          <div className="stack">
            {ct && (
        <div className="stats">
              <Link className="stat" href="/boshqaruv/yangiliklar" prefetch={false}>
                <span className="stat__ic ic-green">
                  <Icon name="news" size={24} />
                </span>
                <div>
                  <b>{ct.thisMonth}</b>
                  <span>{`${oyNomi(ct.oy)[0].toLocaleUpperCase('uz')}${oyNomi(ct.oy).slice(1)}da e’lon qilingan yangiliklar`}</span>
                  <small>
                    {diff === 0 ? (
                      `1–${ct.kun}-${oyNomi(ct.prevOy)} bilan teng`
                    ) : (
                      <>
                        <em className={diff < 0 ? 'down' : undefined}>
                          {diff > 0 ? '+' : '−'}
                          {Math.abs(diff)}
                        </em>{' '}
                        <span className="nb">{ct.kun === 1 ? `1-${oyNomi(ct.prevOy)}ga` : `1–${ct.kun}-${oyNomi(ct.prevOy)}ga`}</span> nisbatan
                      </>
                    )}
                  </small>
                </div>
              </Link>
              <Link className="stat" href="/boshqaruv/yangiliklar?holat=draft" prefetch={false}>
                <span className="stat__ic ic-yellow">
                  <Icon name="pen" size={24} />
                </span>
                <div>
                  <b>{ct.drafts}</b>
                  <span>Tugallanmagan qoralamalar</span>
                  <small>
                    {ct.draftList[0] ? `eng eskisi ${kunOldin(ct.draftList[0].updatedAt)} kun oldin` : 'qoralama yo‘q'}
                  </small>
                </div>
              </Link>
        </div>
            )}
            {ct && (
              <section className="card">
                <div className="card__head">
                  <h2>Oxirgi yangiliklar</h2>
                  <Link className="more" href="/boshqaruv/yangiliklar" prefetch={false}>
                    Barchasi
                    <Icon name="chev" size={16} />
                  </Link>
                </div>
                <ul className="list">
                  {ct.recent.map((n) => (
                    <li key={n.id}>
                      <Link className="news" href={`/boshqaruv/yangiliklar/${n.id}`} prefetch={false}>
                        {thumb(n.image) ? <img src={thumb(n.image)!} alt="" loading="lazy" /> : <span className="ph" />}
                        <div>
                          <b>{n.title}</b>
                          <small>
                            {CAT[n.category] ?? n.category} · {sanaVaqt(n.publishedAt)}
                          </small>
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>

          {ct && (
            <div className="stack">
              <section className="card">
                <div className="card__head">
                  <h2>Tezkor amallar</h2>
                </div>
                <div className="quick">
                  <Link href="/boshqaruv/yangiliklar/yangi" prefetch={false}>
                    <span className="stat__ic ic-green">
                      <Icon name="news" size={18} />
                    </span>
                    Yangilik qo‘shish
                  </Link>
                  <Link href="/boshqaruv/bolim/events/yangi" prefetch={false}>
                    <span className="stat__ic ic-blue">
                      <Icon name="calendar" size={18} />
                    </span>
                    Tadbir e’lon qilish
                  </Link>
                  <Link href="/boshqaruv/bolim/grants/yangi" prefetch={false}>
                    <span className="stat__ic ic-yellow">
                      <Icon name="star" size={18} />
                    </span>
                    Grant qo‘shish
                  </Link>
                  <Link href="/boshqaruv/bolim/kengash-docs/yangi" prefetch={false}>
                    <span className="stat__ic ic-orange">
                      <Icon name="upload" size={18} />
                    </span>
                    Hujjat yuklash
                  </Link>
                </div>
              </section>

              <section className="card">
                <div className="card__head">
                  <h2>Qoralamalar</h2>
                  {ct.drafts > 0 && (
                    <Link className="more" href="/boshqaruv/yangiliklar?holat=draft" prefetch={false}>
                      Barchasi
                      <Icon name="chev" size={16} />
                    </Link>
                  )}
                </div>
                {ct.draftList.length === 0 ? (
                  <p className="empty">Tugallanmagan qoralama yo‘q</p>
                ) : (
                  <ul className="list">
                    {ct.draftList.map((n) => (
                      <li key={n.id}>
                        <Link className="news" href={`/boshqaruv/yangiliklar/${n.id}`} prefetch={false}>
                          {thumb(n.image) ? <img src={thumb(n.image)!} alt="" loading="lazy" /> : <span className="ph" />}
                          <div>
                            <b>{n.title || 'Sarlavhasiz qoralama'}</b>
                            <small>Oxirgi tahrir: {qisqaVaqt(n.updatedAt)}</small>
                          </div>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="card">
                <div className="card__head">
                  <h2>Oxirgi o‘zgarishlar</h2>
                </div>
                <ul className="log">
                  {ct.changed.map((n) => (
                    <li key={n.id}>
                      <div>
                        <p>
                          {n._status === 'draft' ? 'Qoralama saqlandi' : n.publishedAt > hozir ? 'Yangilik rejalashtirildi' : n.createdAt === n.updatedAt ? 'Yangilik e’lon qilindi' : 'Yangilik tahrirlandi'}:{' '}
                          <b>{n.title}</b>
                        </p>
                        <small>{qisqaVaqt(n.updatedAt)}</small>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          )}
        </div>
      </div>
    </>
  )
}
