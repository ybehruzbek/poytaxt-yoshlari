import Link from 'next/link'
import type { Payload, Where } from 'payload'

import { HisobotBlok } from '@/components/boshqaruv/Hisobot'
import { Icon } from '@/components/boshqaruv/Icon'
import { Top } from '@/components/boshqaruv/Shell'
import { NEWS_CATEGORIES } from '@/collections/News'
import type { Media } from '@/payload-types'
import { getPayloadClient, requireUser } from '@/lib/boshqaruv/auth'
import { hisobot } from '@/lib/hisobot'
import { logError } from '@/lib/log-error'
import { bugungiIshlar } from '@/lib/boshqaruv/bugun'
import { bugunSarlavha, kunOldin, oyChegaralari, oyNomi, qisqaVaqt, sanaVaqt } from '@/lib/boshqaruv/vaqt'

export const metadata = { title: { absolute: 'Boshqaruv paneli' } }

const CAT = Object.fromEntries(NEWS_CATEGORIES.map((c) => [c.value, c.label])) as Record<string, string>
const thumb = (img: unknown) => {
  const m = img as Media | null | undefined
  return m && typeof m === 'object' ? (m.sizes?.thumb?.url ?? m.url ?? null) : null
}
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
  const [ishlar, ct, h] = await Promise.all([
    bugungiIshlar(user.role),
    isContent ? content(payload) : null,
    hisobotli ? hisobot(14).catch((e) => (logError('hisobot', e), null)) : null,
  ])

  const first = user.name.split(/\s+/)[0]
  const jami = ishlar.reduce((n, x) => n + x.n, 0)
  const hozir = new Date().toISOString()
  const diff = ct ? ct.thisMonth - ct.lastMonth : 0

  return (
    <>
      <Top
        title={
          <>
            Xush kelibsiz, <span>{first}</span>
          </>
        }
        sub={`${bugunSarlavha()}, ${jami > 0 ? `kutayotgan ishlar: ${jami}` : 'kutayotgan ish yo‘q'}`}
      >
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
        {h && <HisobotBlok h={h} />}
        <div className={ct ? 'grid-dash' : 'stack'}>
          <div className="stack">
            <section className="card">
              <div className="card__head">
                <h2>Bugungi ishlar</h2>
              </div>
              {ishlar.length === 0 ? (
                <p className="empty">Kutayotgan ish yo‘q</p>
              ) : (
                <ul className="ish">
                  {ishlar.map((x) => (
                    <li key={x.kalit}>
                      <Link href={x.href} prefetch={false}>
                        <span className="ish__n">{x.n}</span>
                        <span>
                          <b>{x.t}</b>
                          {x.izoh && <small>{x.izoh}</small>}
                        </span>
                        {x.shoshilinch ? <span className="pill no-dot t-pink">Shoshilinch</span> : <Icon name="chev" size={16} />}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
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
