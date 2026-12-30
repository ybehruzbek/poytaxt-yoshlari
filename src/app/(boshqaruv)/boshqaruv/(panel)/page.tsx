import Link from 'next/link'
import type { Payload, Where } from 'payload'

import { Icon } from '@/components/boshqaruv/Icon'
import { InboxCard, type InboxItem, type InboxTab } from '@/components/boshqaruv/InboxCard'
import { Top } from '@/components/boshqaruv/Shell'
import { NEWS_CATEGORIES } from '@/collections/News'
import type { Media } from '@/payload-types'
import { getPayloadClient, requireUser } from '@/lib/boshqaruv/auth'
import { getCounts } from '@/lib/boshqaruv/counts'
import { kutSharti } from '@/lib/boshqaruv/inbox'
import { inboxHref, type InboxSlug } from '@/lib/boshqaruv/inbox-config'
import type { Role } from '@/lib/boshqaruv/menu'
import { bugunBoshi, bugunSarlavha, kunOldin, oyChegaralari, oyNomi, qisqaVaqt, sanaVaqt } from '@/lib/boshqaruv/vaqt'
import { lavozim } from '@/lib/guvohnoma/lavozim'

export const metadata = { title: { absolute: 'Boshqaruv paneli' } }

const CAT = Object.fromEntries(NEWS_CATEGORIES.map((c) => [c.value, c.label])) as Record<string, string>
const APPEAL_TYPE: Record<string, { t: string; c: string }> = {
  ariza: { t: 'Ariza', c: 't-orange' },
  taklif: { t: 'Taklif', c: 't-blue' },
  shikoyat: { t: 'Shikoyat', c: 't-pink' },
}

const thumb = (img: unknown) => {
  const m = img as Media | null | undefined
  return m && typeof m === 'object' ? (m.sizes?.thumb?.url ?? m.url ?? null) : null
}
const safeCount = (p: Promise<{ totalDocs: number }>) => p.then((r) => r.totalDocs).catch(() => 0)

/** Kiruvçi xabarlar: har bir tur böyiça oxirgi 5 ta javob kutayotgani. Sonlar yon menyudagi bilan bir manbadan (getCounts) */
async function inbox(payload: Payload, role: Role): Promise<{ tabs: InboxTab[]; today: number }> {
  const q = (slug: InboxSlug) => ({ where: kutSharti(slug), sort: '-createdAt', limit: 5, depth: 0, overrideAccess: true, pagination: false }) as const
  const [son, a, m, o, b, v, y, e, t, today] = await Promise.all([
    getCounts(role),
    payload.find({ collection: 'appeals', ...q('appeals'), select: { name: true, type: true, message: true, createdAt: true } }),
    payload.find({ collection: 'memberships', ...q('memberships'), select: { name: true, place: true, status: true, createdAt: true } }),
    payload.find({ collection: 'officers', ...q('officers'), select: { name: true, post: true, place: true, createdAt: true } }),
    payload.find({ collection: 'level-requests', ...q('level-requests'), select: { name: true, place: true, createdAt: true } }),
    payload.find({ collection: 'volunteers', ...q('volunteers'), select: { name: true, dirs: true, createdAt: true } }),
    payload.find({ collection: 'achievements', ...q('achievements'), select: { name: true, title: true, createdAt: true } }),
    payload.find({ collection: 'text-errors', ...q('text-errors'), select: { text: true, page: true, createdAt: true } }),
    payload.find({ collection: 'tg-chats', where: { and: [{ kutAt: { exists: true } }, { closed: { not_equals: true } }] }, sort: 'kutAt', limit: 5, depth: 0, overrideAccess: true, pagination: false, select: { name: true, username: true, lastText: true, lastAt: true, createdAt: true } }),
    safeCount(payload.count({ collection: 'appeals', where: { and: [{ status: { equals: 'yangi' } }, { createdAt: { greater_than_equal: bugunBoshi() } }] }, overrideAccess: true })),
  ])
  const tab = <D extends { id: number; createdAt: string }>(slug: InboxSlug, t: string, docs: D[], f: (d: D) => Pick<InboxItem, 'name' | 'text' | 'tag' | 'noAva'>): InboxTab => ({
    key: slug,
    t,
    total: son[slug] ?? 0,
    href: inboxHref(slug),
    items: docs.map((d) => ({ id: d.id, when: qisqaVaqt(d.createdAt), href: inboxHref(slug, d.id), ...f(d) })),
  })
  return {
    today,
    tabs: [
      tab('appeals', 'Murojaatlar', a.docs, (d) => ({ name: d.name, text: d.message, tag: APPEAL_TYPE[d.type] })),
      tab('memberships', 'A’zolik', m.docs, (d) => ({ name: d.name, text: d.place, tag: d.status === 'tekshir' ? { t: 'Tekshirish kerak', c: 't-yellow' } : undefined })),
      tab('officers', 'Yetakchilar', o.docs, (d) => ({ name: d.name, text: `${lavozim(d.post).t}, ${d.place}` })),
      tab('level-requests', 'Bosqichlar', b.docs, (d) => ({ name: d.name, text: d.place })),
      {
        key: 'tg-chats',
        t: 'Telegram',
        total: son['tg-chats'] ?? 0,
        href: '/boshqaruv/suhbatlar',
        items: t.docs.map((d) => ({ id: d.id, name: d.name || (d.username ? `@${d.username}` : 'Nomsiz'), text: d.lastText, when: qisqaVaqt(d.lastAt ?? d.createdAt), href: `/boshqaruv/suhbatlar?id=${d.id}` })),
      },
      tab('volunteers', 'Volontyorlik', v.docs, (d) => ({ name: d.name, text: d.dirs })),
      tab('achievements', 'Yutuqlar', y.docs, (d) => ({ name: d.name, text: d.title })),
      tab('text-errors', 'Matn xatolari', e.docs, (d) => ({ name: `“${d.text.slice(0, 60)}”`, text: d.page, noAva: true })),
    ],
  }
}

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
  const isInbox = user.role === 'admin' || user.role === 'operator'
  const isContent = user.role === 'admin' || user.role === 'muharrir'
  const [ib, ct] = await Promise.all([isInbox ? inbox(payload, user.role) : null, isContent ? content(payload) : null])

  const first = user.name.split(/\s+/)[0]
  const son = (k: string) => ib?.tabs.find((t) => t.key === k)?.total ?? 0
  const pending = ib ? ib.tabs.reduce((s, t) => s + t.total, 0) : 0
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
        sub={ib ? `${bugunSarlavha()} · ${pending > 0 ? `javob kutayotgan ${pending} ta xabar bor` : 'barcha xabarlar ko‘rib chiqilgan'}` : bugunSarlavha()}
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
        <div className="stats">
          {ib && (
            <>
              <Link className="stat" href="/boshqaruv/kiruvchi/murojaatlar" prefetch={false}>
                <span className="stat__ic ic-orange">
                  <Icon name="inbox" size={24} />
                </span>
                <div>
                  <b>{son('appeals')}</b>
                  <span>Javob kutayotgan murojaatlar</span>
                  <small>{ib.today > 0 ? <em>+{ib.today} bugun</em> : 'bugun yangi murojaat yo‘q'}</small>
                </div>
              </Link>
              <Link className="stat" href="/boshqaruv/kiruvchi/azolik" prefetch={false}>
                <span className="stat__ic ic-blue">
                  <Icon name="user-plus" size={24} />
                </span>
                <div>
                  <b>{son('memberships') + son('officers') + son('level-requests') + son('volunteers')}</b>
                  <span>Ko‘rib chiqilmagan arizalar</span>
                  <small>
                    A’zolik: {son('memberships')}, yetakchi: {son('officers')}, bosqich: {son('level-requests')}, volontyorlik: {son('volunteers')}
                  </small>
                </div>
              </Link>
            </>
          )}
          {ct && (
            <>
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
            </>
          )}
          {ib && !ct && (
            <>
              <Link className="stat" href="/boshqaruv/kiruvchi/volontyorlik" prefetch={false}>
                <span className="stat__ic ic-green">
                  <Icon name="heart" size={24} />
                </span>
                <div>
                  <b>{son('volunteers')}</b>
                  <span>Volontyorlik arizalari</span>
                  <small>holati “yangi”</small>
                </div>
              </Link>
              <Link className="stat" href="/boshqaruv/kiruvchi/matn-xatolari" prefetch={false}>
                <span className="stat__ic ic-yellow">
                  <Icon name="type" size={24} />
                </span>
                <div>
                  <b>{son('text-errors')}</b>
                  <span>Saytdagi matn xatolari</span>
                  <small>foydalanuvchilar xabar bergan</small>
                </div>
              </Link>
            </>
          )}
        </div>

        <div className={ib && ct ? 'grid-dash' : 'stack'}>
          <div className="stack">
            {ib && <InboxCard tabs={ib.tabs} />}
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
