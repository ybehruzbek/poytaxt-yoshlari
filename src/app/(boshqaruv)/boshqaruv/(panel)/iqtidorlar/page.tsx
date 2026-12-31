import Link from 'next/link'
import { redirect } from 'next/navigation'

import { KopXabar, Yoqish } from '@/components/boshqaruv/anketa/Amallar'
import { Filtrlar } from '@/components/boshqaruv/azolar/Filtrlar'
import { Tanlov } from '@/components/boshqaruv/azolar/Tanlov'
import { Icon } from '@/components/boshqaruv/Icon'
import { SearchBox } from '@/components/boshqaruv/inbox/SearchBox'
import { Top } from '@/components/boshqaruv/Shell'
import { IQTIDOR_KALIT, iqtidorlar, type IqtidorSorov } from '@/lib/boshqaruv/anketa'
import { requireUser } from '@/lib/boshqaruv/auth'
import { bosqichTanlovi } from '@/lib/boshqaruv/azolar'
import { darajaNomi } from '@/lib/guvohnoma/daraja'

import '@/components/boshqaruv/anketa/anketa.css'

export const metadata = { title: 'Iqtidorlar bazasi' }

/** Anketasini to‘ldirgan Faol, Tashabbuskor va Peshqadam a’zolar: ko‘nikmasi, tili, yashash joyi va vaqti bo‘yicha topiladi */
export default async function Iqtidorlar({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireUser()
  if (user.role !== 'admin' && user.role !== 'operator') redirect('/boshqaruv')
  const xom = await searchParams
  const s: IqtidorSorov = Object.fromEntries(IQTIDOR_KALIT.flatMap((k) => (typeof xom[k] === 'string' && xom[k] ? [[k, xom[k]]] : [])))
  const r = await iqtidorlar(s)
  const admin = user.role === 'admin'
  const href = (p: IqtidorSorov, asos = '/boshqaruv/iqtidorlar') => {
    const q = new URLSearchParams(Object.entries({ ...s, ...p }).filter((x): x is [string, string] => !!x[1])).toString()
    return `${asos}${q ? `?${q}` : ''}`
  }
  const saralangan = IQTIDOR_KALIT.some((k) => k !== 'sahifa' && s[k])
  return (
    <>
      <Top title="Iqtidorlar bazasi" crumbs={[{ t: 'Odamlar va tashkilotlar' }, { t: 'Iqtidorlar bazasi' }]}>
        {admin && r.jami > 0 && (
          <a className="btn btn-primary" href={href({ sahifa: undefined }, '/api/iqtidorlar')} download>
            <Icon name="arrowdown" size={18} />
            <span>Excel’ga yuklash</span>
          </a>
        )}
      </Top>
      <div className="content iq">
        {admin && <Yoqish on={r.yoqilgan} />}
        <aside className="card iq__f" aria-label="Saralash">
          <SearchBox q={s.q ?? ''} placeholder="Ism yoki istalgan so‘z" />
          <Filtrlar soni={IQTIDOR_KALIT.filter((k) => k !== 'q' && k !== 'sahifa' && s[k]).length}>
            <Tanlov nom="konikma" hammasi="Ko‘nikmasi" qiymat={s.konikma ?? ''} variantlar={r.tanlov.konikma} />
            <Tanlov nom="til" hammasi="Tili" qiymat={s.til ?? ''} variantlar={r.tanlov.til} />
            <Tanlov nom="yonalish" hammasi="Qiziqqan yo‘nalishi" qiymat={s.yonalish ?? ''} variantlar={r.tanlov.yonalish} />
            <Tanlov nom="tuman" hammasi="Toshkentdagi tumani" qiymat={s.tuman ?? ''} variantlar={r.tanlov.tuman} />
            <Tanlov nom="viloyat" hammasi="Qaysi viloyatdan" qiymat={s.viloyat ?? ''} variantlar={r.tanlov.viloyat} />
            <Tanlov nom="ott" hammasi="O‘qish yoki ish joyi" qiymat={s.ott ?? ''} variantlar={r.tanlov.ott} />
            <Tanlov nom="safar" hammasi="Safarga chiqishi" qiymat={s.safar ?? ''} variantlar={[{ v: 'ha', t: 'Safarga chiqa oladi' }]} />
            <Tanlov nom="bosqich" hammasi="Bosqichi" qiymat={s.bosqich ?? ''} variantlar={bosqichTanlovi.filter((b) => b.v !== 'azo')} />
          </Filtrlar>
          {saralangan && (
            <Link className="btn btn-ghost btn-sm" href="/boshqaruv/iqtidorlar">
              Tozalash
            </Link>
          )}
        </aside>
        <div className="iq__o">
          <div className="iq__t">
            <h2>{saralangan ? `${r.jami} nafar a’zo topildi` : `Anketasi to‘liq a’zolar: ${r.jami}`}</h2>
            {r.umumiy.kutmoqda > 0 && <span className="pill no-dot t-yellow">Anketa kutilmoqda: {r.umumiy.kutmoqda}</span>}
            {admin && r.jami > 0 && <KopXabar key={href({})} s={s} />}
          </div>
          {r.qatorlar.length === 0 ? (
            <div className="card empty-state">
              <Icon name="star" size={32} />
              <b>{saralangan ? 'Bu shartlar bo‘yicha hech kim topilmadi' : 'Hali hech kim anketa to‘ldirmagan'}</b>
            </div>
          ) : (
            <ul className="card iq__l">
              {r.qatorlar.map((x) => (
                <li key={x.id}>
                  <Link href={`/boshqaruv/azolar/${x.id}`} prefetch={false}>
                    <span>
                      <b>{x.ism}</b>
                      <small>{[darajaNomi(x.bosqich), x.yosh !== null && `${x.yosh} yosh`].filter(Boolean).join(', ')}</small>
                    </span>
                    <span>
                      {x.joy}
                      <small>{[x.kurs, x.tuman].filter(Boolean).join(', ')}</small>
                    </span>
                    <span className="iq__ch">
                      {x.konikma.slice(0, 5).map((k) => (
                        <i key={k}>{k}</i>
                      ))}
                      {x.konikma.length > 5 && <i>+{x.konikma.length - 5}</i>}
                    </span>
                    <span>{x.vaqt}</span>
                  </Link>
                </li>
              ))}
            </ul>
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
          <p className="iq__izoh">Pasport, JSHSHIR, millat va yaqinlarining telefoni bu ro‘yxatda ham, Excel faylda ham chiqmaydi.</p>
        </div>
      </div>
    </>
  )
}
