import Link from 'next/link'

import { odamSonlari, suratTanlovi, tartibTanlovi } from '@/lib/boshqaruv/odamlar'
import { rahbarHolati, rahbarlar, type RahbarSorov } from '@/lib/boshqaruv/rahbarlar'
import type { User } from '@/payload-types'

import { Icon } from '../Icon'
import { SearchBox } from '../inbox/SearchBox'
import { Top } from '../Shell'
import { Filtrlar } from './Filtrlar'
import { manzil, OdamJadvali, OdamlarBolimi, type OdamQatori, Sahifalash, Sonlar } from './Royxat'
import { Tanlov } from './Tanlov'

const KALIT = ['q', 'tur', 'ott', 'yonalish', 'fakultet', 'holat', 'surat', 'tartib', 'sahifa'] as const
/** Yoshlar yetakchilari va koordinatorlar: bitta jadvaldan ikki ro‘yxat. Koordinatorlar turi bo‘yicha alohida varaqlarda, har birining o‘z ustunlari bor */
export async function RahbarRoyxati({ kim, xom, user }: { kim: 'yetakchilar' | 'koordinatorlar'; xom: Record<string, string | string[] | undefined>; user: Pick<User, 'role'> }) {
  const yet = kim === 'yetakchilar'
  const asos = `/boshqaruv/${kim}`
  const sp: RahbarSorov = Object.fromEntries(KALIT.flatMap((k) => (typeof xom[k] === 'string' && xom[k] ? [[k, xom[k]]] : [])))
  const s = { ...sp, lavozim: yet ? 'yetakchi' : ['yonalish', 'fakultet', 'fakyonalish', 'hududiy'].includes(sp.tur ?? '') ? sp.tur : 'koordinator' }
  const [r, n] = await Promise.all([rahbarlar(s), odamSonlari()])
  const tur = yet ? 'yetakchi' : s.lavozim
  const j = r.jami
  const shartlar = [sp.ott, sp.yonalish, sp.fakultet, sp.holat, sp.surat].filter(Boolean).length
  const varaq = [['', 'Hammasi', n.yonalish + n.fakultet + n.fakyonalish + n.hududiy], ['yonalish', 'Universitet yo‘nalishlari', n.yonalish], ['fakultet', 'Fakultet bosh koordinatorlari', n.fakultet], ['fakyonalish', 'Fakultet yo‘nalishlari', n.fakyonalish], ...(n.hududiy ? [['hududiy', 'Hududiy', n.hududiy]] : [])] as [string, string, number][]
  const nom = yet ? 'Yoshlar yetakchilari' : 'Koordinatorlar'
  const ustun = (m: (typeof r.qatorlar)[number]): OdamQatori['l'] => {
    const ott = { t: 'Oliy ta’lim tashkiloti', v: m.ott }
    const yon = { t: 'Yo‘nalishi', v: m.yonalish || (tur === 'koordinator' && m.post === 'fakultet' ? 'Barcha yo‘nalishlar' : m.birlik) }
    const fak = { t: 'Fakulteti', v: m.fakultet }
    return [
      ...(yet ? [ott, { t: 'Koordinatorlari', v: r.tarkib.get(m.ott)?.koord ?? 0, nb: true }, { t: 'A’zolari', v: r.tarkib.get(m.ott)?.azo ?? 0, nb: true }]
        : tur === 'yonalish' ? [yon, ott] : tur === 'fakultet' ? [fak, ott] : tur === 'fakyonalish' ? [yon, { ...fak, izoh: m.ott }] : tur === 'hududiy' ? [{ t: 'Guruhi', v: m.birlik }, ott]
        : [{ t: 'Faoliyat turi', v: m.lavozim, izoh: m.birlik }, ott]),
      { t: 'Telefon va Telegram', v: m.telefon, izoh: m.username, nb: true },
      { t: 'Raqami', v: m.raqam, izoh: m.muddat && `${m.muddat} gacha`, nb: true },
    ]
  }
  const ENI: Record<string, string> = { yetakchi: 'minmax(170px, 1.5fr) 118px 84px 150px 124px', fakyonalish: 'minmax(140px, 1fr) minmax(180px, 1.5fr) 150px 124px' }
  return (
    <>
      <Top title={nom} crumbs={[{ t: 'Odamlar ro‘yxati' }, { t: nom }]}>
        {user.role === 'admin' && r.topildi > 0 && <a className="btn btn-primary" href={manzil('/api/rahbarlar', s, { sahifa: undefined, tur: undefined })} download aria-label="Excel’ga yuklash"><Icon name="arrowdown" size={18} /><span>Excel’ga yuklash</span></a>}
      </Top>
      <div className="content">
        <OdamlarBolimi ochiq={kim} />
        <Sonlar l={[
          ...(yet ? [{ n: j.ott - j.yetakchisiz, t: 'tashkilotda yetakchi bor', s: `jami ${j.ott} ta` }] : []),
          { n: j.suratsiz, t: 'surati yo‘q', href: manzil(asos, {}, { tur: sp.tur, surat: 'yoq' }) },
          { n: j.yaqin, t: 'guvohnoma muddati 60 kunda tugaydi', href: manzil(asos, {}, { tur: sp.tur, holat: 'yaqin' }) },
        ]} />
        <div className="toolbar">
          {yet ? (
            <nav className="seg" aria-label="Guruh">
              <Link href={asos} className="is-act">Yetakchilar</Link>
              <Link href="/boshqaruv/tashkilotlar?tur=yetakchisiz">Yetakchisi ro‘yxatdan o‘tmagan tashkilotlar <em>{j.yetakchisiz}</em></Link>
            </nav>
          ) : <nav className="seg" aria-label="Koordinator turi">{varaq.map(([v, t, k]) => <Link key={v} href={v ? `${asos}?tur=${v}` : asos} className={(sp.tur ?? '') === v ? 'is-act' : undefined}>{t} <em>{k}</em></Link>)}</nav>}
          <div className="filters azolar__f">
            <SearchBox key={sp.tur ?? ''} q={sp.q ?? ''} placeholder="Ism, telefon, tashkilot yoki raqam" />
            <Filtrlar soni={shartlar}>
              <Tanlov nom="ott" hammasi="Barcha tashkilotlar" qiymat={sp.ott ?? ''} variantlar={r.joylar.map((o) => ({ v: o.t, t: o.t, hint: `${o.n} ta` }))} />
              {!yet && tur !== 'fakultet' && tur !== 'hududiy' && <Tanlov nom="yonalish" hammasi="Barcha yo‘nalishlar" qiymat={sp.yonalish ?? ''} variantlar={r.yonalishlar.map((o) => ({ v: o.t, t: o.t, hint: `${o.n} ta` }))} />}
              {!yet && sp.ott && r.fakultetlar.length > 0 && tur !== 'yonalish' && <Tanlov nom="fakultet" hammasi="Barcha fakultetlar" qiymat={sp.fakultet ?? ''} variantlar={r.fakultetlar.map((o) => ({ v: o.t, t: o.t, hint: `${o.n} ta` }))} />}
              <Tanlov nom="surat" hammasi="Surati: barchasi" qiymat={sp.surat ?? ''} variantlar={suratTanlovi} />
              <Tanlov nom="holat" hammasi="Barcha holatlar" qiymat={sp.holat ?? ''} variantlar={rahbarHolati} />
              <Tanlov nom="tartib" hammasi="Yangisi avval" qiymat={sp.tartib ?? ''} variantlar={tartibTanlovi} />
            </Filtrlar>
            {(shartlar > 0 || sp.q || sp.tartib) && <Link className="btn btn-ghost btn-sm" href={sp.tur ? `${asos}?tur=${sp.tur}` : asos}>Tozalash</Link>}
            <span className="count-note">Topildi: {r.topildi}</span>
          </div>
        </div>
        {r.qatorlar.length ? (
          <OdamJadvali nom={nom} ustunlar={ENI[tur ?? ''] ?? 'minmax(160px, 1.3fr) minmax(160px, 1.3fr) 150px 124px'} l={r.qatorlar.map((m) => ({ id: m.id, ism: m.ism, surat: m.surat, holat: m.holat, href: `/boshqaruv/kiruvchi/yetakchilar?holat=all&id=${m.id}`, l: ustun(m) }))} />
        ) : <div className="card empty-state"><Icon name="flag" size={32} /><b>{shartlar || sp.q ? 'Bu shartlar bo‘yicha hech kim topilmadi' : 'Bu ro‘yxat hozircha bo‘sh'}</b></div>}
        <Sahifalash sahifa={r.sahifa} sahifalar={r.sahifalar} href={(k) => manzil(asos, sp, { sahifa: String(k) })} />
      </div>
    </>
  )
}
