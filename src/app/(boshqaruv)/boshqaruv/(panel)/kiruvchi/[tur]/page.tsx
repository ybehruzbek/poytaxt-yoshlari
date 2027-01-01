import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'

import { Icon } from '@/components/boshqaruv/Icon'
import { Tanlov } from '@/components/boshqaruv/azolar/Tanlov'
import { BirdanRad } from '@/components/boshqaruv/inbox/BirdanRad'
import { GuruhBlok } from '@/components/boshqaruv/inbox/GuruhBlok'
import { InboxDetail } from '@/components/boshqaruv/inbox/InboxDetail'
import { Royxat } from '@/components/boshqaruv/inbox/Royxat'
import { SearchBox } from '@/components/boshqaruv/inbox/SearchBox'
import { Top } from '@/components/boshqaruv/Shell'
import { requireUser } from '@/lib/boshqaruv/auth'
import { getInboxItem, kutayotgan, listInbox, tavsiyasizlar } from '@/lib/boshqaruv/inbox'
import { kindByPath } from '@/lib/boshqaruv/inbox-config'
import { isLavozim, LAVOZIMLAR } from '@/lib/guvohnoma/lavozim'
import { BAND, JINS } from '@/lib/shaxs'
import { botYoqilgan } from '@/lib/tgchat/api'
import { guruhHolati } from '@/lib/tgchat/guruh'

type SP = { faoliyat?: string; korik?: string; tartib?: string; jins?: string; band?: string; holat?: string; q?: string; sahifa?: string; id?: string }
type P = { params: Promise<{ tur: string }>; searchParams: Promise<SP> }

export async function generateMetadata({ params }: P) {
  return { title: kindByPath((await params).tur)?.t ?? 'Kiruvchi xabarlar' }
}

/**
 * Kiruvçi xabarlar: çapda röyxat, öngda tanlangan xabar (poçta qutisi kabi).
 * Sukut böyiça javob kutayotganlar körsatiladi: “yangi”, aʼzolikda “tekshirish kerak” ham (yon menyudagi son bilan bir xil). Telefonda röyxat va xabar alohida oçiladi.
 */
export default async function Kiruvchi({ params, searchParams }: P) {
  const user = await requireUser()
  if (user.role !== 'admin' && user.role !== 'operator') redirect('/boshqaruv')
  const kind = kindByPath((await params).tur)
  if (!kind) notFound()
  const sp = await searchParams
  // murojaatlar suhbat oynasida: bot, xat va eski yorliqlardagi havolalar shu yerdan o‘tadi
  if (kind.slug === 'appeals') redirect(`/boshqaruv/suhbatlar${Number(sp.id) > 0 ? `?murojaat=${Number(sp.id)}` : ''}`)
  const kut = kutayotgan(kind.slug)
  const p = { ...sp, holat: sp.holat ?? 'kut' }
  const id = Number(sp.id)
  const volontyorTuri = kind.slug === 'volunteers'
  const volontyorlik = volontyorTuri && botYoqilgan()
  const [list, guruh, item, tavsiyasiz] = await Promise.all([listInbox(kind, p), volontyorlik ? guruhHolati() : null, Number.isInteger(id) && id > 0 ? getInboxItem(kind, id, user.role === 'admin') : null, kind.slug === 'level-requests' && user.role === 'admin' ? tavsiyasizlar() : null])

  const yozuv = kind.slug === 'text-errors' ? 'xabar' : kind.slug === 'achievements' ? 'yutuq' : 'ariza'
  const base = `/boshqaruv/kiruvchi/${kind.path}`
  const href = (patch: Partial<SP>) => {
    const q = new URLSearchParams()
    for (const [k, v] of Object.entries({ ...sp, ...patch })) if (v) q.set(k, v)
    const s = q.toString()
    return `${base}${s ? `?${s}` : ''}`
  }
  // kutayotgan holat bitta bo‘lsa, birinchi varaq shu holatning o‘zi; bir nechta bo‘lsa — ular birga, keyin alohida
  const bir = kind.statuses.find((s) => s.v === kut[0])!
  const tabs = [
    kut.length > 1 ? { v: 'kut', t: 'Qaror kutmoqda' } : { v: 'kut', t: bir.t },
    ...kind.statuses.filter((s) => (kut.length > 1 || !kut.includes(s.v)) && (s.v === p.holat || list.counts[s.v] > 0)),
    ...(list.counts.yetakchisiz > 0 || p.holat === 'yetakchisiz' ? [{ v: 'yetakchisiz', t: 'Yetakchisi yo‘q' }] : []),
    ...(list.counts.muddat > 0 || p.holat === 'muddat' ? [{ v: 'muddat', t: 'Muddati tugayapti' }] : []),
    { v: 'all', t: 'Barchasi' },
  ]
  const { faoliyat: turlar } = list
  const turSoni = turlar ? Object.values(turlar).reduce((a, b) => a + b, 0) : 0
  // koordinator turi tanlansa ham “Koordinatorlar” yoqilgan turadi
  const guruhi = !sp.faoliyat ? '' : sp.faoliyat === 'yetakchi' ? 'yetakchi' : 'koordinator'
  const ochiq = list.holat === kut[0] && kut.length === 1 ? 'kut' : list.holat
  // holati o‘zgargan yozuv varaqdan chiqsa, shu qator ochiladi: keyingisi, u bo‘lmasa oldingisi
  const orni = list.rows.findIndex((r) => r.id === id)
  const keyingi = orni < 0 ? list.rows[0] : (list.rows[orni + 1] ?? list.rows[orni - 1])

  return (
    <>
      <Top title={kind.t} crumbs={[{ t: 'Ish navbati' }, { t: kind.t }]} />
      <div className={item ? 'content inbox has-item' : 'content inbox'}>
        <section className="inbox__list card">
          {volontyorlik && <GuruhBlok guruh={guruh} isAdmin={user.role === 'admin'} />}
          {tavsiyasiz && <BirdanRad l={tavsiyasiz} />}
          <nav className="seg" aria-label="Holat">
            {tabs.map((t) => (
              <Link key={t.v} href={href({ holat: t.v === 'kut' ? undefined : t.v, korik: undefined, sahifa: undefined, id: undefined })} className={ochiq === t.v ? 'is-act' : undefined} scroll={false}>
                {t.t} <em>{list.counts[t.v]}</em>
              </Link>
            ))}
          </nav>
          {turlar && (
            <nav className="seg ix__tur" aria-label="Faoliyat turi">
              {[
                { v: '', t: 'Hammasi', n: turSoni },
                { v: 'yetakchi', t: 'Yetakchilar', n: turlar.yetakchi },
                { v: 'koordinator', t: 'Koordinatorlar', n: turSoni - turlar.yetakchi },
              ].map((x) => (
                <Link key={x.v} href={href({ faoliyat: x.v || undefined, korik: undefined, sahifa: undefined, id: undefined })} className={guruhi === x.v ? 'is-act' : undefined} aria-current={guruhi === x.v ? 'true' : undefined} scroll={false}>
                  {x.t} <em>{x.n}</em>
                </Link>
              ))}
            </nav>
          )}
          {list.javoblar && guruhi !== 'yetakchi' && Object.values(list.javoblar).some(Boolean) && (
            <nav className="ix__korik" aria-label="OTT yetakchisining javobi">
              {([['ha', 'Yetakchi tasdiqlagan'], ['yoq', 'Yetakchi rad etgan'], ['kim', 'Yetakchisi yo‘q']] as const)
                .filter(([v]) => list.javoblar![v] > 0 || sp.korik === v)
                .map(([v, t]) => (
                  <Link key={v} href={href({ korik: sp.korik === v ? undefined : v, sahifa: undefined, id: undefined })} className={`is-${v}`} aria-current={sp.korik === v ? 'true' : undefined} scroll={false}>
                    {t} <em>{list.javoblar![v]}</em>
                  </Link>
                ))}
            </nav>
          )}
          <SearchBox q={sp.q ?? ''} placeholder={kind.searchHint} />
          {(list.totalDocs > 1 || sp.tartib) && (
            <div className="ix__shaxs">
              <Tanlov nom="tartib" hammasi="Yangisi avval" qiymat={sp.tartib ?? ''} variantlar={[{ v: 'eski', t: 'Eng eskisi avval' }]} />
            </div>
          )}
          {turlar && guruhi === 'koordinator' && (
            <div className="ix__shaxs">
              <Tanlov nom="faoliyat" boshsiz hammasi="Koordinator turi" qiymat={sp.faoliyat === 'koordinator' || !isLavozim(sp.faoliyat) ? 'koordinator' : sp.faoliyat} variantlar={[{ v: 'koordinator', t: 'Barcha koordinatorlar' }, ...LAVOZIMLAR.filter((l) => l.v !== 'yetakchi').map((l) => ({ v: l.v, t: `${l.t} (${turlar[l.v]})` }))]} />
            </div>
          )}
          {volontyorTuri && (
            <div className="ix__shaxs">
              <Tanlov nom="jins" hammasi="Jinsi" qiymat={sp.jins ?? ''} variantlar={JINS.map((x) => ({ v: x.v, t: x.t }))} />
              <Tanlov nom="band" hammasi="O‘qishi, ishi" qiymat={sp.band ?? ''} variantlar={BAND.map((x) => ({ v: x.v, t: x.t }))} />
            </div>
          )}

          {list.rows.length === 0 ? (
            <div className="empty-state">
              <Icon name="inbox" size={32} />
              <b>{sp.q ? (list.counts.all > 0 ? 'Bu varaqda topilmadi, boshqa holatdagi yozuvlarda bor' : 'Qidiruv bo‘yicha hech narsa topilmadi') : ochiq === 'kut' ? `Qaror kutayotgan ${yozuv} yo‘q` : `Bu holatda ${yozuv} yo‘q`}</b>
              {ochiq !== 'all' && (sp.q || ochiq === 'kut') && list.counts.all > 0 && (
                <Link className="btn btn-ghost" href={href({ holat: 'all', id: undefined })}>
                  Barchasini ko‘rsatish
                </Link>
              )}
            </div>
          ) : (
            <Royxat key={`${p.holat}-${list.page}-${sp.tartib ?? ''}-${sp.faoliyat ?? ''}-${sp.korik ?? ''}`} slug={kind.slug} rows={list.rows.map((r) => ({ ...r, href: href({ id: String(r.id) }) }))} id={id} statuses={kind.statuses} isAdmin={user.role === 'admin'} />
          )}

          {list.totalPages > 1 && (
            <div className="pager">
              <span>
                {list.page} / {list.totalPages} sahifa
              </span>
              <nav className="pages">
                {list.page > 1 ? (
                  <Link href={href({ sahifa: String(list.page - 1), id: undefined })} aria-label="Oldingi sahifa">
                    <Icon name="chev" size={16} className="flip" />
                  </Link>
                ) : (
                  <span className="is-off">
                    <Icon name="chev" size={16} className="flip" />
                  </span>
                )}
                {list.page < list.totalPages ? (
                  <Link href={href({ sahifa: String(list.page + 1), id: undefined })} aria-label="Keyingi sahifa">
                    <Icon name="chev" size={16} />
                  </Link>
                ) : (
                  <span className="is-off">
                    <Icon name="chev" size={16} />
                  </span>
                )}
              </nav>
            </div>
          )}
        </section>

        <section className="inbox__view">
          {item ? (
            <InboxDetail key={`${item.slug}-${item.id}`} item={item} statuses={kind.statuses} isAdmin={user.role === 'admin'} backHref={href({ id: undefined })} varaq={list.holat === 'all' ? null : list.holat === 'kut' ? kut : [list.holat]} nextHref={keyingi && keyingi.id !== id ? href({ id: String(keyingi.id) }) : null} />
          ) : sp.id ? (
            <div className="card empty-state">
              <Icon name="alert" size={32} />
              <b>Yozuv topilmadi yoki o‘chirilgan</b>
            </div>
          ) : (
            <div className="card empty-state inbox__pick">
              <Icon name="inbox" size={32} />
              <b>{list.rows.length ? 'Ro‘yxatdan birini tanlang' : `Bu yerda ${yozuv} yo‘q`}</b>
              {list.rows.length > 0 && <Link className="btn btn-primary btn-sm" href={href({ id: String(list.rows[0].id) })} scroll={false}>Birinchisini ochish</Link>}
            </div>
          )}
        </section>
      </div>
    </>
  )
}
