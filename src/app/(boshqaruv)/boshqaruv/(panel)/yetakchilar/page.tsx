import Link from 'next/link'
import { redirect } from 'next/navigation'

import { Filtrlar } from '@/components/boshqaruv/azolar/Filtrlar'
import { Tanlov } from '@/components/boshqaruv/azolar/Tanlov'
import { Icon } from '@/components/boshqaruv/Icon'
import { SearchBox } from '@/components/boshqaruv/inbox/SearchBox'
import { Top } from '@/components/boshqaruv/Shell'
import { requireUser } from '@/lib/boshqaruv/auth'
import { lavozimTanlovi, rahbarHolati, rahbarlar, type RahbarSorov } from '@/lib/boshqaruv/rahbarlar'
import { HOLAT } from '@/lib/guvohnoma/daraja'

export const metadata = { title: 'Yetakchilar' }

const KALIT = ['guruh', 'q', 'lavozim', 'ott', 'holat', 'sahifa'] as const
const USTUN = ['Faoliyat turi', 'Oliy ta’lim tashkiloti', 'Telefon va Telegram', 'Raqami', 'Muddati']

/** Yetakchi va koordinatorlar bazasi: guvohnoma olganlar hamda guvohnomaga ega yetakchisi yo‘q OTTlar */
export default async function Yetakchilar({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireUser()
  if (user.role !== 'admin' && user.role !== 'operator') redirect('/boshqaruv')
  const xom = await searchParams
  const sp: RahbarSorov = Object.fromEntries(KALIT.flatMap((k) => (typeof xom[k] === 'string' && xom[k] ? [[k, xom[k]]] : [])))
  const r = await rahbarlar(sp)
  const ottlar = sp.guruh === 'yetakchisiz'
  const href = (patch: RahbarSorov, asos = '/boshqaruv/yetakchilar') => {
    const q = new URLSearchParams()
    for (const [k, v] of Object.entries({ ...sp, ...patch })) if (v) q.set(k, v)
    const s = q.toString()
    return `${asos}${s ? `?${s}` : ''}`
  }
  const saralangan = !!(sp.q || sp.lavozim || sp.ott || sp.holat)
  const j = r.jami
  const koord = j.fakultet + j.yonalish + j.hududiy
  const stat = [
    { ic: 'orange', icon: 'flag', n: j.yetakchi, t: 'Yoshlar yetakchilari', s: `${j.ott} ta OTTdan ${j.ott - j.yetakchisiz} tasida` },
    { ic: 'green', icon: 'users', n: koord, t: 'Koordinatorlar', s: `Fakultet: ${j.fakultet}, yo‘nalish: ${j.yonalish}, hududiy: ${j.hududiy}` },
    { ic: 'blue', icon: 'alert', n: j.yetakchisiz, t: 'Guvohnomali yetakchisi yo‘q OTTlar', s: '' },
    { ic: 'orange', icon: 'calendar', n: j.yaqin, t: 'Muddati 60 kun ichida tugaydi', s: '' },
  ] as const

  return (
    <>
      <Top title="Yetakchilar" crumbs={[{ t: 'Odamlar va tashkilotlar' }, { t: 'Yetakchilar' }]}>
        {user.role === 'admin' && !ottlar && r.topildi > 0 && (
          <a className="btn btn-primary" href={href({ sahifa: undefined }, '/api/rahbarlar')} download aria-label="Excel’ga yuklash">
            <Icon name="arrowdown" size={18} />
            <span>Excel’ga yuklash</span>
          </a>
        )}
      </Top>
      <div className="content">
        <div className="stats">
          {stat.map((x) => (
            <div className="stat" key={x.t}>
              <span className={`stat__ic ic-${x.ic}`}>
                <Icon name={x.icon} size={24} />
              </span>
              <div>
                <b>{x.n}</b>
                <span>{x.t}</span>
                {x.s && <small>{x.s}</small>}
              </div>
            </div>
          ))}
        </div>

        <div className="toolbar">
          <nav className="seg" aria-label="Guruh">
            <Link href="/boshqaruv/yetakchilar" className={ottlar ? undefined : 'is-act'}>
              Guvohnoma olganlar
            </Link>
            <Link href="/boshqaruv/tashkilotlar?tur=yetakchisiz" className={ottlar ? 'is-act' : undefined}>
              Yetakchisi yo‘q OTTlar <em>{j.yetakchisiz}</em>
            </Link>
          </nav>
          <div className="filters azolar__f">
            <SearchBox key={sp.guruh ?? ''} q={sp.q ?? ''} placeholder={ottlar ? 'OTT nomi' : 'Ism, telefon, OTT yoki raqam'} />
            {!ottlar && (
              <Filtrlar soni={[sp.ott, sp.lavozim, sp.holat].filter(Boolean).length}>
                <Tanlov nom="ott" hammasi="Barcha OTTlar" qiymat={sp.ott ?? ''} variantlar={r.joylar.map((o) => ({ v: o.t, t: o.t, hint: `${o.n} ta` }))} />
                <Tanlov nom="lavozim" hammasi="Barcha faoliyat turlari" qiymat={sp.lavozim ?? ''} variantlar={lavozimTanlovi} />
                <Tanlov nom="holat" hammasi="Barcha holatlar" qiymat={sp.holat ?? ''} variantlar={rahbarHolati} />
              </Filtrlar>
            )}
            {saralangan && (
              <Link className="btn btn-ghost btn-sm" href={ottlar ? '/boshqaruv/yetakchilar?guruh=yetakchisiz' : '/boshqaruv/yetakchilar'}>
                Tozalash
              </Link>
            )}
            <span className="count-note">Topildi: {ottlar ? r.yetakchisiz.length : r.topildi}</span>
          </div>
        </div>

        {ottlar ? (
          r.yetakchisiz.length === 0 ? (
            <div className="card empty-state">
              <Icon name="check" size={32} />
              <b>{sp.q ? 'Hech narsa topilmadi' : 'Hamma OTTda guvohnomaga ega yetakchi bor'}</b>
            </div>
          ) : (
            <ul className="card yoqlar">
              {r.yetakchisiz.map((o) => (
                <li key={o}>{o}</li>
              ))}
            </ul>
          )
        ) : r.qatorlar.length === 0 ? (
          <div className="card empty-state">
            <Icon name="flag" size={32} />
            <b>{saralangan ? 'Bu shartlar bo‘yicha hech kim topilmadi' : 'Hozircha guvohnoma olgan yetakchi yoki koordinator yo‘q'}</b>
            {!saralangan && (
              <Link className="btn btn-ghost" href="/boshqaruv/kiruvchi/yetakchilar">
                Arizalarni ko‘rish
              </Link>
            )}
          </div>
        ) : (
          <div className="table dtable azolar is-rahbar" role="table" aria-label="Yetakchi va koordinatorlar">
            <div className="drow thead" role="row">
              {['Familiya, ism', ...USTUN, 'Holati'].map((u) => (
                <span key={u} role="columnheader">
                  {u}
                </span>
              ))}
            </div>
            {r.qatorlar.map((m) => (
              <Link key={m.id} href={`/boshqaruv/kiruvchi/yetakchilar?holat=all&id=${m.id}`} className="drow" role="row" prefetch={false}>
                <b role="cell" className="azolar__kim">
                  {/* eslint-disable-next-line @next/next/no-img-element -- maxfiy fayl, faqat xodim sessiyasi bilan ochiladi */}
                  {m.surat ? <img src={m.surat} alt="" width={36} height={48} loading="lazy" /> : <span className="azolar__harf" aria-hidden="true">{m.ism.trim()[0]?.toUpperCase()}</span>}
                  <span>{m.ism}</span>
                </b>
                <span role="cell" className="dcell" data-t={USTUN[0]}>
                  {m.lavozim}
                  {m.birlik && <small>{m.birlik}</small>}
                </span>
                <span role="cell" className="dcell" data-t={USTUN[1]}>
                  {m.ott}
                </span>
                <span role="cell" className="dcell is-nb" data-t={USTUN[2]}>
                  {m.telefon}
                  {m.username && <small>{m.username}</small>}
                </span>
                <span role="cell" className="dcell is-nb" data-t={USTUN[3]}>
                  {m.raqam}
                </span>
                <span role="cell" className="dcell is-nb" data-t={USTUN[4]}>
                  {m.muddat}
                </span>
                <span role="cell" className="dcell" data-t="Holati">
                  <span className={`pill t-${m.holat === 'haqiqiy' ? 'green' : 'pink'}`}>{HOLAT[m.holat].t}</span>
                </span>
              </Link>
            ))}
          </div>
        )}
        {!ottlar && r.sahifalar > 1 && (
          <div className="pager">
            <span>
              {r.sahifa} / {r.sahifalar} sahifa
            </span>
            <nav className="pages">
              {r.sahifa > 1 && (
                <Link href={href({ sahifa: String(r.sahifa - 1) })} aria-label="Oldingi sahifa">
                  <Icon name="chev" size={16} className="flip" />
                </Link>
              )}
              {r.sahifa < r.sahifalar && (
                <Link href={href({ sahifa: String(r.sahifa + 1) })} aria-label="Keyingi sahifa">
                  <Icon name="chev" size={16} />
                </Link>
              )}
            </nav>
          </div>
        )}
      </div>
    </>
  )
}
