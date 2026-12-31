import Link from 'next/link'
import { redirect } from 'next/navigation'

import { kartaHref, KunGrafik, Son } from '@/components/boshqaruv/Hisobot'
import { Icon } from '@/components/boshqaruv/Icon'
import { SearchBox } from '@/components/boshqaruv/inbox/SearchBox'
import { Top } from '@/components/boshqaruv/Shell'
import { requireUser } from '@/lib/boshqaruv/auth'
import { hisobot } from '@/lib/hisobot'
import { DAVRLAR, davrOl, isSara, type OttQator, SARA, type Sara, son, type YonQator } from '@/lib/hisobot-turi'
import { mosmi, qisqartma } from '@/lib/qidir'

export const metadata = { title: 'Hisobot' }

const TURLAR = [
  { v: 'hammasi', t: 'Hammasi', f: () => true },
  { v: 'bor', t: 'Yetakchisi bor', f: (x: OttQator) => !!x.yetakchi },
  { v: 'yoq', t: 'Yetakchisi yo‘q', f: (x: OttQator) => !x.yetakchi },
] as const
const USTUN = Object.keys(SARA) as Sara[]
const yig = (l: { n: number }[]) => l.reduce((s, x) => s + x.n, 0)

function Yonalish({ x, eng }: { x: YonQator; eng: number }) {
  return (
    <tr>
      <th scope="row">{x.nom}</th>
      <td data-t="Universitet">{son(x.uni)}</td>
      <td data-t="Fakultet">{son(x.fak)}</td>
      <td data-t="Jami">
        <b>{son(x.uni + x.fak)}</b>
      </td>
      <td className="hs-ulush" aria-hidden="true">
        <span>
          {x.uni > 0 && <i className="u" style={{ width: `${(x.uni / eng) * 100}%` }} />}
          {x.fak > 0 && <i className="f" style={{ width: `${(x.fak / eng) * 100}%` }} />}
        </span>
      </td>
    </tr>
  )
}

/** A’zolar va yoshlar kengashlari hisoboti: umumiy sonlar, kunlik dinamika, yo‘nalishlar va har bir OTT kesimi */
export default async function HisobotSahifasi({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireUser()
  if (user.role !== 'admin' && user.role !== 'operator') redirect('/boshqaruv')
  const sp = await searchParams
  const davr = davrOl(sp.davr)
  const sara: Sara = isSara(sp.sara) ? sp.sara : 'azo'
  const tur = TURLAR.find((x) => x.v === sp.tur) ?? TURLAR[0]
  const q = typeof sp.q === 'string' ? sp.q.slice(0, 80) : ''
  const h = await hisobot(davr)
  const { jami } = h
  const l = h.l.filter((x) => tur.f(x) && (mosmi(q, x.ott, x.yetakchi) || qisqartma(q, x.ott))).sort((a, b) => b[sara] - a[sara] || b.azo - a.azo || a.ott.localeCompare(b.ott, 'uz'))
  const havola = (o: { davr?: number; sara?: string; tur?: string }, langar = '') => {
    const p = { davr: String(davr), sara: sara as string, tur: tur.v as string, q, ...Object.fromEntries(Object.entries(o).map(([k, v]) => [k, String(v)])) }
    const s = new URLSearchParams({ ...(p.davr !== '30' && { davr: p.davr }), ...(p.sara !== 'azo' && { sara: p.sara }), ...(p.tur !== 'hammasi' && { tur: p.tur }), ...(q && { q }) }).toString()
    return `/boshqaruv/hisobot${s ? `?${s}` : ''}${langar}`
  }
  const asosiy = h.yonalishlar.filter((x) => x.asosiy)
  const boshqa = h.yonalishlar.filter((x) => !x.asosiy)
  const boshqaJami: YonQator = { nom: 'Boshqa yo‘nalishlar', uni: boshqa.reduce((s, x) => s + x.uni, 0), fak: boshqa.reduce((s, x) => s + x.fak, 0), asosiy: false }
  const eng = Math.max(1, ...[...asosiy, boshqaJami].map((x) => x.uni + x.fak))
  return (
    <>
      <Top keng title="Hisobot" crumbs={[{ t: 'Odamlar va tashkilotlar' }, { t: 'Hisobot' }]}>
        {user.role === 'admin' && (
          <a className="btn btn-primary" href={`/api/hisobot?davr=${davr}`} download>
            <Icon name="arrowdown" size={18} />
            Excel’ga yuklash
          </a>
        )}
      </Top>
      <div className="content">
        <div className="stats hs-son">
          <Son ic="flag" rang="yellow" n={jami.yetakchi} dan={jami.ott} t="Guvohnomali yoshlar yetakchilari" izoh={`yetakchisi yo‘q: ${son(jami.ott - jami.yetakchi)}`} href="/boshqaruv/tashkilotlar?tur=yetakchisiz" />
          <Son ic="lock" rang="green" n={jami.kabinet} t="Ochilgan yetakchi kabinetlari" izoh="tizimda ro‘yxatdan o‘tgan" />
          <Son ic="users" rang="blue" n={jami.azo} t="Guvohnomali a’zolar" izoh={`shu OTTlarda: ${son(jami.azoOtt)}`} href="/boshqaruv/azolar?holat=haqiqiy" />
          <Son ic="folder" rang="orange" n={jami.fakultetlar} t="Koordinatori bor fakultetlar" izoh="koordinatorlar yozgan nom bo‘yicha" />
          <Son ic="shield" rang="yellow" n={jami.kengash} t="Yoshlar kengashlari tarkibi" izoh="yetakchi va koordinatorlar" />
          <Son ic="star" rang="green" n={jami.yonalish} t="Universitet yo‘nalish koordinatorlari" />
          <Son ic="user-plus" rang="blue" n={jami.fakultet} t="Fakultet bosh koordinatorlari" />
          <Son ic="list" rang="orange" n={jami.fakyonalish} t="Fakultet yo‘nalish koordinatorlari" />
        </div>

        <div className="toolbar" id="dinamika">
          <h2 className="hs-h">Dinamika</h2>
          <nav className="seg" aria-label="Davr">
            {DAVRLAR.map((d) => (
              <Link key={d} href={havola({ davr: d }, '#dinamika')} scroll={false} className={d === davr ? 'is-act' : undefined} aria-current={d === davr ? 'true' : undefined} prefetch={false}>
                {`${d}\u00a0kun`}
              </Link>
            ))}
          </nav>
        </div>
        <div className="st-grid hs-juft">
          <section className="card">
            <div className="card__head">
              <h2>Yangi a’zolar</h2>
              <span className="st-unit">{`jami ${son(yig(h.azoKun))}\u00a0nafar`}</span>
            </div>
            <KunGrafik l={h.azoKun} birlik="nafar" />
          </section>
          <section className="card">
            <div className="card__head">
              <h2>Guvohnoma olgan koordinatorlar</h2>
              <span className="st-unit">{`jami ${son(yig(h.koordKun))}\u00a0nafar`}</span>
            </div>
            <KunGrafik l={h.koordKun} birlik="nafar" />
          </section>
        </div>

        <section className="card hs-yon">
          <div className="card__head st-head">
            <h2>Koordinatorlar yo‘nalishlar bo‘yicha</h2>
            <div className="st-legend" aria-hidden="true">
              <span className="t">Universitet darajasida</span>
              <span className="k">Fakultet darajasida</span>
            </div>
          </div>
          <table className="hs-t is-yon">
            <thead>
              <tr>
                <th scope="col">Yo‘nalish</th>
                <th scope="col">Universitet</th>
                <th scope="col">Fakultet</th>
                <th scope="col">Jami</th>
                <th aria-hidden="true" />
              </tr>
            </thead>
            <tbody>
              {asosiy.map((x) => (
                <Yonalish key={x.nom} x={x} eng={eng} />
              ))}
              {boshqa.length > 0 && <Yonalish x={boshqaJami} eng={eng} />}
            </tbody>
          </table>
          {boshqa.length > 0 && (
            <details className="hs-boshqa">
              <summary>{`Boshqa yo‘nalishlar ro‘yxati: ${son(boshqa.length)}`}</summary>
              <ul>
                {boshqa.map((x) => (
                  <li key={x.nom}>
                    {x.nom} <b>{son(x.uni + x.fak)}</b>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </section>

        <div className="toolbar" id="ottlar">
          <h2 className="hs-h">OTTlar kesimida</h2>
          <nav className="seg" aria-label="Saralash">
            {TURLAR.map((x) => (
              <Link key={x.v} href={havola({ tur: x.v }, '#ottlar')} scroll={false} className={x.v === tur.v ? 'is-act' : undefined} aria-current={x.v === tur.v ? 'true' : undefined} prefetch={false}>
                {x.t} <em>{h.l.filter(x.f).length}</em>
              </Link>
            ))}
          </nav>
          <div className="filters">
            <SearchBox q={q} placeholder="OTT yoki yetakchi nomi" />
          </div>
        </div>
        {l.length === 0 ? (
          <div className="card empty-state">
            <b>Hech narsa topilmadi</b>
          </div>
        ) : (
          <div className="card hs-ott">
            <table className="hs-t">
              <thead>
                <tr>
                  <th scope="col">Oliy ta’lim tashkiloti</th>
                  {USTUN.map((k) => (
                    <th key={k} scope="col" aria-sort={k === sara ? 'descending' : undefined}>
                      <Link href={havola({ sara: k }, '#ottlar')} scroll={false} prefetch={false}>
                        {SARA[k]}
                        {k === sara && <Icon name="down" size={14} />}
                      </Link>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {l.map((x) => (
                  <tr key={x.ott}>
                    <th scope="row">
                      <Link href={kartaHref(x.ott)} prefetch={false}>
                        {x.ott}
                      </Link>
                      <small>{x.yetakchi ? `${x.yetakchi}${x.kabinet ? '' : ', kabineti ochilmagan'}` : 'Yetakchisi guvohnoma olmagan'}</small>
                    </th>
                    {USTUN.map((k) => (
                      <td key={k} data-t={SARA[k]} className={x[k] ? undefined : 'is-nol'}>
                        {son(x[k])}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row">{`Jami: ${son(l.length)}\u00a0ta OTT`}</th>
                  {USTUN.map((k) => (
                    <td key={k} data-t={SARA[k]}>
                      {son(l.reduce((s, x) => s + x[k], 0))}
                    </td>
                  ))}
                </tr>
              </tfoot>
            </table>
          </div>
        )}
        <p className="st-note">
          Hisobga faqat amaldagi guvohnoma egalari kiradi. Yoshlar kengashi tarkibi: yetakchi, yo‘nalish koordinatorlari, fakultet bosh koordinatorlari va fakultet yo‘nalish koordinatorlari. Kunlar guvohnoma berilgan sana bo‘yicha hisoblanadi.
        </p>
      </div>
    </>
  )
}
