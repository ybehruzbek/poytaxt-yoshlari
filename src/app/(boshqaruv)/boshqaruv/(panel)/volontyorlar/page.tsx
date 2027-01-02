import Link from 'next/link'
import { redirect } from 'next/navigation'

import { Filtrlar } from '@/components/boshqaruv/azolar/Filtrlar'
import { manzil, OdamJadvali, OdamlarBolimi, Sahifalash, Sonlar } from '@/components/boshqaruv/azolar/Royxat'
import { Tanlov } from '@/components/boshqaruv/azolar/Tanlov'
import { Icon } from '@/components/boshqaruv/Icon'
import { SearchBox } from '@/components/boshqaruv/inbox/SearchBox'
import { Top } from '@/components/boshqaruv/Shell'
import { requireUser } from '@/lib/boshqaruv/auth'
import { holatTanlovi } from '@/lib/boshqaruv/azolar'
import { suratTanlovi, tartibTanlovi } from '@/lib/boshqaruv/odamlar'
import { volBosqichTanlovi, volontyorlar, type VolSorov } from '@/lib/boshqaruv/volontyorlar'
import { JINS } from '@/lib/shaxs'

export const metadata = { title: 'Volontyorlar' }
const KALIT = ['guruh', 'q', 'ott', 'yonalish', 'bosqich', 'jins', 'holat', 'surat', 'tartib', 'sahifa'] as const
const ASOS = '/boshqaruv/volontyorlar'

/** Volontyorlar ro‘yxati: yo‘nalishi, darajasi va ishlagan soati bilan */
export default async function Volontyorlar({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireUser()
  if (user.role !== 'admin' && user.role !== 'operator') redirect('/boshqaruv')
  const xom = await searchParams
  const sp: VolSorov = Object.fromEntries(KALIT.flatMap((k) => (typeof xom[k] === 'string' && xom[k] ? [[k, xom[k]]] : [])))
  const r = await volontyorlar(sp)
  const kutadi = sp.guruh === 'guvohnomasiz'
  const shartlar = [sp.ott, sp.yonalish, sp.bosqich, sp.jins, sp.holat, sp.surat].filter(Boolean).length
  return (
    <>
      <Top title="Volontyorlar" crumbs={[{ t: 'Odamlar ro‘yxati' }, { t: 'Volontyorlar' }]}>
        {user.role === 'admin' && r.topildi > 0 && <a className="btn btn-primary" href={manzil('/api/volontyorlar', sp, { sahifa: undefined })} download aria-label="Excel’ga yuklash"><Icon name="arrowdown" size={18} /><span>Excel’ga yuklash</span></a>}
      </Top>
      <div className="content">
        <OdamlarBolimi ochiq="volontyorlar" />
        <Sonlar l={[
          { n: r.jami.oy, t: 'shu oyda qo‘shilgan' },
          { n: r.jami.rahbar, t: 'lider va bosh volontyor' },
          { n: r.jami.soat, t: 'tasdiqlangan soat', s: `${r.jami.qatnashgan} kishi` },
          { n: r.jami.suratsiz, t: 'surati yo‘q', href: `${ASOS}?surat=yoq` },
        ]} />
        <div className="toolbar">
          <nav className="seg" aria-label="Guruh">
            <Link href={ASOS} className={kutadi ? undefined : 'is-act'}>Guvohnoma olganlar <em>{r.jami.berilgan}</em></Link>
            <Link href={`${ASOS}?guruh=guvohnomasiz`} className={kutadi ? 'is-act' : undefined}>Guvohnomasi yo‘qlar <em>{r.jami.guvohnomasiz}</em></Link>
          </nav>
          <div className="filters azolar__f">
            <SearchBox key={sp.guruh ?? ''} q={sp.q ?? ''} placeholder="Ism, telefon, jamoa yoki raqam" />
            <Filtrlar soni={shartlar}>
              <Tanlov nom="ott" hammasi="Barcha tashkilotlar" qiymat={sp.ott ?? ''} variantlar={r.joylar.map((o) => ({ v: o.t, t: o.t, hint: `${o.n} ta` }))} />
              <Tanlov nom="yonalish" hammasi="Barcha yo‘nalishlar" qiymat={sp.yonalish ?? ''} variantlar={r.yonalishlar.map((o) => ({ v: o.t, t: o.t, hint: `${o.n} ta` }))} />
              {!kutadi && <Tanlov nom="bosqich" hammasi="Barcha darajalar" qiymat={sp.bosqich ?? ''} variantlar={volBosqichTanlovi} />}
              <Tanlov nom="jins" hammasi="Jinsi: barchasi" qiymat={sp.jins ?? ''} variantlar={JINS.map((x) => ({ v: x.v, t: x.t }))} />
              <Tanlov nom="surat" hammasi="Surati: barchasi" qiymat={sp.surat ?? ''} variantlar={suratTanlovi} />
              {!kutadi && <Tanlov nom="holat" hammasi="Barcha holatlar" qiymat={sp.holat ?? ''} variantlar={holatTanlovi} />}
              <Tanlov nom="tartib" hammasi="Yangisi avval" qiymat={sp.tartib ?? ''} variantlar={tartibTanlovi} />
            </Filtrlar>
            {(shartlar > 0 || sp.q || sp.tartib) && <Link className="btn btn-ghost btn-sm" href={kutadi ? `${ASOS}?guruh=guvohnomasiz` : ASOS}>Tozalash</Link>}
            <span className="count-note">Topildi: {r.topildi}</span>
          </div>
        </div>
        {r.qatorlar.length ? (
          <OdamJadvali nom="Volontyorlar" ustunlar={kutadi ? 'minmax(150px, 1.4fr) minmax(130px, 1fr) 150px minmax(150px, 1.2fr)' : 'minmax(140px, 1.3fr) minmax(120px, 1fr) 150px 120px 124px'} l={r.qatorlar.map((m) => ({
            id: m.id, ism: m.ism, surat: m.surat, holat: m.holat, href: `/boshqaruv/kiruvchi/volontyorlik?holat=all&id=${m.id}`,
            l: [
              { t: 'O‘qish yoki ish joyi', v: m.joy },
              { t: 'Yo‘nalishi', v: m.yonalish, izoh: m.jamoa && `jamoa: ${m.jamoa}` },
              { t: 'Telefon va Telegram', v: m.telefon, izoh: m.username, nb: true },
              ...(kutadi ? [{ t: 'Nima yetishmaydi', v: m.kerak || 'Hammasi bor, guvohnoma berish mumkin' }] : [{ t: 'Darajasi', v: m.bosqich, izoh: `${m.soat.toLocaleString('ru-RU')} soat` }, { t: 'Raqami', v: m.raqam, izoh: m.muddat && `${m.muddat} gacha`, nb: true }]),
            ],
          }))} />
        ) : <div className="card empty-state"><Icon name="heart" size={32} /><b>{shartlar || sp.q ? 'Bu shartlar bo‘yicha hech kim topilmadi' : 'Bu ro‘yxat hozircha bo‘sh'}</b></div>}
        <Sahifalash sahifa={r.sahifa} sahifalar={r.sahifalar} href={(n) => manzil(ASOS, sp, { sahifa: String(n) })} />
      </div>
    </>
  )
}
