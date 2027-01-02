import Link from 'next/link'
import { redirect } from 'next/navigation'

import { Filtrlar } from '@/components/boshqaruv/azolar/Filtrlar'
import { OdamJadvali, OdamlarBolimi, Sahifalash, Sonlar } from '@/components/boshqaruv/azolar/Royxat'
import { Tanlov } from '@/components/boshqaruv/azolar/Tanlov'
import { Icon } from '@/components/boshqaruv/Icon'
import { SearchBox } from '@/components/boshqaruv/inbox/SearchBox'
import { Top } from '@/components/boshqaruv/Shell'
import { requireUser } from '@/lib/boshqaruv/auth'
import { azolar, type AzoSorov, bandTanlovi, bosqichTanlovi, holatTanlovi, jinsTanlovi } from '@/lib/boshqaruv/azolar'
import { suratTanlovi, tartibTanlovi } from '@/lib/boshqaruv/odamlar'

export const metadata = { title: 'A’zolar' }

const KALIT = ['guruh', 'q', 'ott', 'bosqich', 'holat', 'jins', 'band', 'hudud', 'surat', 'tartib', 'sahifa'] as const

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
  const saralangan = !!(sp.q || sp.ott || sp.bosqich || sp.holat || sp.jins || sp.band || sp.hudud || sp.surat || sp.tartib)
  const son = (n: number) => n.toLocaleString('ru-RU')

  return (
    <>
      <Top title="A’zolar" crumbs={[{ t: 'Odamlar ro‘yxati' }, { t: 'A’zolar' }]}>
        {user.role === 'admin' && r.topildi > 0 && (
          <a className="btn btn-primary" href={href({ sahifa: undefined }, '/api/azolar')} download aria-label="Excel’ga yuklash">
            <Icon name="arrowdown" size={18} />
            <span>Excel’ga yuklash</span>
          </a>
        )}
      </Top>
      <div className="content">
        <OdamlarBolimi ochiq="azolar" />
        <Sonlar l={[
          { n: r.jami.bugun, t: 'bugun qo‘shilgan', s: `shu oyda ${son(r.jami.oy)}` },
          { n: r.jami.ott, t: 'tashkilotda', s: `erkak ${son(r.jami.erkak)}, ayol ${son(r.jami.ayol)}` },
          { n: r.jami.yuqori, t: 'Faol va undan yuqori' },
          { n: r.jami.suratsiz, t: 'surati yo‘q', href: '/boshqaruv/azolar?surat=yoq' },
        ]} />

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
            <Filtrlar soni={[sp.ott, sp.jins, sp.band, sp.bosqich, sp.holat, sp.hudud, sp.surat].filter(Boolean).length}>
              <Tanlov nom="ott" hammasi="Barcha o‘qish joylari" qiymat={sp.ott ?? ''} variantlar={r.ottlar.map((o) => ({ v: o.t, t: o.t, hint: `${o.n} ta` }))} />
              <Tanlov nom="jins" hammasi="Jinsi: barchasi" qiymat={sp.jins ?? ''} variantlar={jinsTanlovi} />
              <Tanlov nom="band" hammasi="O‘qishi yoki ishi" qiymat={sp.band ?? ''} variantlar={bandTanlovi} />
              <Tanlov nom="hudud" hammasi="Barcha hududlar" qiymat={sp.hudud ?? ''} variantlar={r.hududlar.map((o) => ({ v: o.t, t: o.t, hint: `${o.n} ta` }))} />
              <Tanlov nom="surat" hammasi="Surati: barchasi" qiymat={sp.surat ?? ''} variantlar={suratTanlovi} />
              {!ariza && (
                <>
                  <Tanlov nom="bosqich" hammasi="Barcha bosqichlar" qiymat={sp.bosqich ?? ''} variantlar={bosqichTanlovi} />
                  <Tanlov nom="holat" hammasi="Barcha holatlar" qiymat={sp.holat ?? ''} variantlar={holatTanlovi} />
                </>
              )}
              <Tanlov nom="tartib" hammasi="Yangisi avval" qiymat={sp.tartib ?? ''} variantlar={tartibTanlovi} />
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
          <OdamJadvali nom="A’zolar" ustunlar={ariza ? 'minmax(180px, 1.8fr) 170px 110px' : 'minmax(170px, 1.6fr) 150px 110px 124px'} l={r.qatorlar.map((m) => ({
            id: m.id, ism: m.ism, surat: m.surat, holat: m.holat, href: `/boshqaruv/kiruvchi/azolik?holat=all&id=${m.id}`,
            l: [
              { t: 'O‘qish yoki ish joyi', v: m.ott },
              { t: 'Telefon va Telegram', v: m.telefon, izoh: m.username, nb: true },
              ...(ariza ? [{ t: 'Ariza sanasi', v: m.sana, nb: true }] : [{ t: 'Bosqichi', v: m.bosqich }, { t: 'Raqami', v: m.raqam, izoh: m.sana && `${m.sana} da`, nb: true }]),
            ],
          }))} />
        )}
        <Sahifalash sahifa={r.sahifa} sahifalar={r.sahifalar} href={(n) => href({ sahifa: String(n) })} />
      </div>
    </>
  )
}
