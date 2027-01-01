import Link from 'next/link'
import { redirect } from 'next/navigation'

import { Filtrlar } from '@/components/boshqaruv/azolar/Filtrlar'
import { Tanlov } from '@/components/boshqaruv/azolar/Tanlov'
import { Icon } from '@/components/boshqaruv/Icon'
import { SearchBox } from '@/components/boshqaruv/inbox/SearchBox'
import { Top } from '@/components/boshqaruv/Shell'
import { requireUser } from '@/lib/boshqaruv/auth'
import { azolar, type AzoSorov, bandTanlovi, bosqichTanlovi, holatTanlovi, jinsTanlovi } from '@/lib/boshqaruv/azolar'
import { HOLAT } from '@/lib/guvohnoma/daraja'

export const metadata = { title: 'A’zolar' }

const TEL = 'Telefon va Telegram'
const KALIT = ['guruh', 'q', 'ott', 'bosqich', 'holat', 'jins', 'band', 'sahifa'] as const

/** A’zolar bazasi: jami sonlar, qidiruv, OTT, bosqich va holat bo‘yicha saralash, Excel */
export default async function Azolar({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireUser()
  if (user.role !== 'admin' && user.role !== 'operator') redirect('/boshqaruv')
  const xom = await searchParams
  const sp: AzoSorov = Object.fromEntries(KALIT.flatMap((k) => (typeof xom[k] === 'string' && xom[k] ? [[k, xom[k]]] : [])))
  const r = await azolar(sp)
  const ariza = sp.guruh === 'arizalar'
  const href = (patch: AzoSorov, asos = '/boshqaruv/azolar') => {
    const q = new URLSearchParams()
    for (const [k, v] of Object.entries({ ...sp, ...patch })) if (v) q.set(k, v)
    const s = q.toString()
    return `${asos}${s ? `?${s}` : ''}`
  }
  const saralangan = !!(sp.q || sp.ott || sp.bosqich || sp.holat || sp.jins || sp.band)
  const son = (n: number) => n.toLocaleString('ru-RU')
  const ustunlar = ariza ? ['O‘qish yoki ish joyi', TEL, 'Ariza sanasi'] : ['O‘qish yoki ish joyi', TEL, 'Bosqich', 'Raqami', 'Berilgan', 'Holati']

  return (
    <>
      <Top title="A’zolar" crumbs={[{ t: 'Odamlar va tashkilotlar' }, { t: 'A’zolar' }]}>
        {user.role === 'admin' && r.topildi > 0 && (
          <a className="btn btn-primary" href={href({ sahifa: undefined }, '/api/azolar')} download aria-label="Excel’ga yuklash">
            <Icon name="arrowdown" size={18} />
            <span>Excel’ga yuklash</span>
          </a>
        )}
      </Top>
      <div className="content">
        <div className="stats">
          <div className="stat">
            <span className="stat__ic">
              <Icon name="users" size={24} />
            </span>
            <div>
              <b>{son(r.jami.azo)}</b>
              <span>Guvohnomali a’zolar</span>
              <small>
                Erkak: {son(r.jami.erkak)}, ayol: {son(r.jami.ayol)}
              </small>
              {r.jami.berilgan > r.jami.azo && <small>Guvohnomasi amalda emas: {son(r.jami.berilgan - r.jami.azo)}</small>}
              <small>{r.jami.bugun > 0 ? <em>+{son(r.jami.bugun)} bugun</em> : 'bugun yangi a’zo yo‘q'}</small>
            </div>
          </div>
          <div className="stat">
            <span className="stat__ic">
              <Icon name="calendar" size={24} />
            </span>
            <div>
              <b>{son(r.jami.oy)}</b>
              <span>Shu oyda qo‘shilgan a’zolar</span>
            </div>
          </div>
          <div className="stat">
            <span className="stat__ic">
              <Icon name="flag" size={24} />
            </span>
            <div>
              <b>{son(r.jami.ott)}</b>
              <span>A’zosi bor ta’lim muassasalari va tashkilotlar</span>
            </div>
          </div>
          <div className="stat">
            <span className="stat__ic">
              <Icon name="star" size={24} />
            </span>
            <div>
              <b>{son(r.jami.yuqori)}</b>
              <span>Faol, Tashabbuskor va Peshqadam a’zolar</span>
            </div>
          </div>
        </div>

        <div className="toolbar">
          <nav className="seg" aria-label="Guruh">
            <Link href="/boshqaruv/azolar" className={ariza ? undefined : 'is-act'}>
              A’zolar <em>{son(r.jami.berilgan)}</em>
            </Link>
            <Link href="/boshqaruv/azolar?guruh=arizalar" className={ariza ? 'is-act' : undefined}>
              Guvohnomasiz arizalar <em>{son(r.jami.ariza)}</em>
            </Link>
          </nav>
          <div className="filters azolar__f">
            <SearchBox key={sp.guruh ?? ''} q={sp.q ?? ''} placeholder="Ism, telefon, username yoki raqam" />
            <Filtrlar soni={[sp.ott, sp.jins, sp.band, sp.bosqich, sp.holat].filter(Boolean).length}>
              <Tanlov nom="ott" hammasi="Barcha o‘qish joylari" qiymat={sp.ott ?? ''} variantlar={r.ottlar.map((o) => ({ v: o.t, t: o.t, hint: `${o.n} ta` }))} />
              <Tanlov nom="jins" hammasi="Jinsi: barchasi" qiymat={sp.jins ?? ''} variantlar={jinsTanlovi} />
              <Tanlov nom="band" hammasi="O‘qishi yoki ishi" qiymat={sp.band ?? ''} variantlar={bandTanlovi} />
              {!ariza && (
                <>
                  <Tanlov nom="bosqich" hammasi="Barcha bosqichlar" qiymat={sp.bosqich ?? ''} variantlar={bosqichTanlovi} />
                  <Tanlov nom="holat" hammasi="Barcha holatlar" qiymat={sp.holat ?? ''} variantlar={holatTanlovi} />
                </>
              )}
            </Filtrlar>
            {saralangan && (
              <Link className="btn btn-ghost btn-sm" href={ariza ? '/boshqaruv/azolar?guruh=arizalar' : '/boshqaruv/azolar'}>
                Tozalash
              </Link>
            )}
            <span className="count-note">Topildi: {son(r.topildi)}</span>
          </div>
        </div>

        {r.qatorlar.length === 0 ? (
          <div className="card empty-state">
            <Icon name="users" size={32} />
            <b>{saralangan ? 'Bu shartlar bo‘yicha hech kim topilmadi' : ariza ? 'Guvohnomasiz ariza yo‘q' : 'Hozircha a’zo yo‘q'}</b>
          </div>
        ) : (
          <div className={ariza ? 'table dtable azolar is-ariza' : 'table dtable azolar'} role="table" aria-label="A’zolar">
            <div className="drow thead" role="row">
              <span role="columnheader">Familiya, ism</span>
              {ustunlar.map((u) => (
                <span key={u} role="columnheader">
                  {u}
                </span>
              ))}
            </div>
            {r.qatorlar.map((m) => {
              const qiymat = ariza ? [m.ott, m.telefon, m.sana] : [m.ott, m.telefon, m.bosqich, m.raqam, m.sana]
              return (
                <Link key={m.id} href={`/boshqaruv/kiruvchi/azolik?holat=all&id=${m.id}`} className="drow" role="row" prefetch={false}>
                  <b role="cell" className="azolar__kim">
                    {/* eslint-disable-next-line @next/next/no-img-element -- maxfiy fayl, faqat xodim sessiyasi bilan ochiladi */}
                    {m.surat ? <img src={m.surat} alt="" width={36} height={48} loading="lazy" /> : <span className="azolar__harf" aria-hidden="true">{m.ism.trim()[0]?.toUpperCase()}</span>}
                    <span>{m.ism}</span>
                  </b>
                  {qiymat.map((v, i) => (
                    <span key={ustunlar[i]} role="cell" className={i === 0 ? 'dcell' : 'dcell is-nb'} data-t={ustunlar[i]}>
                      {v}
                      {ustunlar[i] === TEL && m.username && <small>{m.username}</small>}
                    </span>
                  ))}
                  {m.holat && (
                    <span role="cell" className="dcell" data-t="Holati">
                      <span className={`pill t-${m.holat === 'haqiqiy' ? 'green' : 'pink'}`}>{HOLAT[m.holat].t}</span>
                    </span>
                  )}
                </Link>
              )
            })}
          </div>
        )}
        {r.sahifalar > 1 && (
          <div className="pager">
            <span>
              {r.sahifa} / {r.sahifalar} sahifa
            </span>
            <nav className="pages">
              {[r.sahifa - 1, r.sahifa + 1].map((n, i) =>
                n >= 1 && n <= r.sahifalar ? (
                  <Link key={i} href={href({ sahifa: String(n) })} aria-label={i ? 'Keyingi sahifa' : 'Oldingi sahifa'}>
                    <Icon name="chev" size={16} className={i ? undefined : 'flip'} />
                  </Link>
                ) : (
                  <span key={i} className="is-off">
                    <Icon name="chev" size={16} className={i ? undefined : 'flip'} />
                  </span>
                ),
              )}
            </nav>
          </div>
        )}
      </div>
    </>
  )
}
