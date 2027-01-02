import Link from 'next/link'
import { redirect } from 'next/navigation'

import { Top } from '@/components/boshqaruv/Shell'
import { YangilikKartasi } from '@/components/tuzilma/YangilikKartasi'
import { YangilikQarori } from '@/components/tuzilma/Yangiliklar'
import { yangilikPaneldan } from '@/lib/boshqaruv/tuzilma-actions'
import { requireUser } from '@/lib/boshqaruv/auth'
import { sanaVaqt } from '@/lib/boshqaruv/vaqt'
import { kengashOttlari } from '@/lib/guvohnoma/rahbar'
import { hammaTakliflar, hammaTuzilmalar, kutayotganYangiliklar, type Taklif, type TuzilmaQator } from '@/lib/tuzilma/baza'
import { DARAJA } from '@/lib/tuzilma/faollik'
import { joyi, rasmiyNomi, turi, TOIFA, toifasi, TUZILMA_HOLATI, TUZILMA_TURI, XATLOV, type TuzilmaHolati, xatlovi, YONALISH, yonalish, YORDAM } from '@/lib/tuzilma/tur'

import '@/components/boshqaruv/tadbir.css'
import '@/components/tuzilma/tuzilma.css'

export const metadata = { title: 'Talabalar tuzilmalari' }

const EXCEL = '/api/xodim/tuzilmalar'
const BOLIM: { k: string; t: string; s: TuzilmaHolati[] }[] = [
  { k: '', t: 'Qaror kutmoqda', s: ['kengashda'] },
  { k: 'yetakchida', t: 'Yetakchida', s: ['yetakchida', 'tuzatish'] },
  { k: 'reyestr', t: 'Reyestr', s: ['qabul'] },
  { k: 'yakunlangan', t: 'Rad etilgan', s: ['rad', 'bekor'] },
]
const Baho = ({ x }: { x: TuzilmaQator }) => <span className={`pill no-dot t-${DARAJA[x.f.daraja].tone}`}>{x.f.daraja === 'malumotsiz' ? '' : `${x.f.ball}: `}{DARAJA[x.f.daraja].t}</span>

/** Guruh bo‘yicha sanoq: nechta tuzilma, nechta faol a’zo, nechtasi haqiqatan ishlayapti */
function Jadval({ t, l, guruh }: { t: string; l: TuzilmaQator[]; guruh: (x: TuzilmaQator) => string }) {
  const m = new Map<string, { n: number; azo: number; faol: number }>()
  for (const x of l) {
    const g = m.get(guruh(x)) ?? { n: 0, azo: 0, faol: 0 }
    m.set(guruh(x), { n: g.n + 1, azo: g.azo + x.size, faol: g.faol + (x.f.daraja === 'faol' ? 1 : 0) })
  }
  return (
    <div className="card tb__k tb__j is-karta">
      <h2>{t}</h2>
      <table>
        <thead><tr><th>Nomi</th><th>Tuzilma</th><th>Faol ishlayapti</th><th>A’zolari</th></tr></thead>
        <tbody>{[...m].sort((a, b) => b[1].n - a[1].n || b[1].azo - a[1].azo).map(([k, v]) => <tr key={k}><td><b>{k}</b></td><td data-t="Tuzilma">{v.n}</td><td data-t="Faol ishlayapti">{v.faol}</td><td data-t="A’zolari">{v.azo}</td></tr>)}</tbody>
      </table>
    </div>
  )
}

const JAVOB = { '': ['Javob bermagan', 'yellow'], ariza: ['Ariza yuborgan', 'green'], ishlamaydi: ['Endi ishlamaydi', 'pink'], rahbar_emas: ['Rahbar emas', 'brown'] } as const
type Saralash = { q?: string; toifa?: string; joy?: string; yet?: string; guruh?: string }
const TOPILMADI = 'Hech narsa topilmadi.'
/** Guruhlab ko‘rsatish: universitet yoki toifa kesimida. Har bir guruh yig‘ilgan holda turadi, soni ko‘rinadi */
function guruhla<T>(l: T[], nom: (x: T) => string): [string, T[]][] {
  const m = new Map<string, T[]>()
  for (const x of l) m.set(nom(x), [...(m.get(nom(x)) ?? []), x])
  return [...m].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0], 'uz'))
}
/** Avvalgi xatlovda yozganlar: kim botga kirgan, kim javob bergan, yetakchisi nima degan. Javob bermaganlari oldinda */
function Takliflar({ l: hammasi, sp }: { l: Taklif[]; sp: Saralash }) {
  const k = (sp.q ?? '').trim().toLowerCase()
  const l = hammasi.filter((x) => (!k || `${x.name} ${x.place} ${x.person} ${x.username}`.toLowerCase().includes(k)) && (!sp.toifa || toifasi(x).v === sp.toifa) && (!sp.joy || x.place === sp.joy) && (!sp.yet || (sp.yet === 'yoqjavob' ? !x.yetakchi : x.yetakchi === sp.yet)))
  const n = (f: (x: Taklif) => boolean) => l.filter(f).length
  const guruhlar = sp.guruh === 'toifa' ? guruhla(l, (x) => toifasi(x).t) : sp.guruh === 'yoq' ? [['', l] as [string, Taklif[]]] : guruhla(l, (x) => x.place || 'Tashkiloti yozilmagan')
  return (
    <>
      <div className="tz-son is-olti">
        <div><b>{l.length}</b>Taklif qilinganlar</div>
        <div><b>{n((x) => x.bot)}</b>Botimizga kirgan</div>
        <div><b>{n((x) => x.javob === 'ariza')}</b>Ariza yuborgan</div>
        <div><b>{n((x) => x.javob === 'ishlamaydi' || x.javob === 'rahbar_emas')}</b>Ishlamaydi yoki rahbar emas</div>
        <div><b>{n((x) => !x.javob)}</b>Javob bermagan</div>
        <div><b>{n((x) => !!x.yetakchi)}</b>Yetakchisi javob bergan</div>
      </div>
      <form className="tz-saralash" role="search">
        <input type="hidden" name="bolim" value="taklif" />
        <input className="inp" type="search" name="q" defaultValue={sp.q} placeholder="Nomi, tashkiloti yoki yozgan kishi" aria-label="Qidirish" />
        <select className="inp" name="toifa" defaultValue={sp.toifa ?? ''} aria-label="Toifasi"><option value="">Barcha toifalar</option>{TOIFA.map((x) => [x, hammasi.filter((v) => toifasi(v).v === x.v).length] as const).filter(([, s]) => s).map(([x, s]) => <option key={x.v} value={x.v}>{`${x.t}: ${s}`}</option>)}</select>
        <select className="inp" name="joy" defaultValue={sp.joy ?? ''} aria-label="Oliy ta’lim tashkiloti"><option value="">Barcha tashkilotlar</option>{guruhla(hammasi.filter((x) => x.place), (x) => x.place).map(([t, v]) => <option key={t} value={t}>{`${t}: ${v.length}`}</option>)}</select>
        <select className="inp" name="yet" defaultValue={sp.yet ?? ''} aria-label="Yetakchi javobi"><option value="">Yetakchi javobi: hammasi</option><option value="yoqjavob">Hali javob bermagan</option>{XATLOV.map((x) => <option key={x.v} value={x.v}>{x.t}</option>)}</select>
        <select className="inp" name="guruh" defaultValue={sp.guruh ?? ''} aria-label="Guruhlash"><option value="">Universitet kesimida</option><option value="toifa">Toifa kesimida</option><option value="yoq">Guruhlamasdan</option></select>
        <button className="btn btn-sm btn-ghost">Saralash</button>
      </form>
      {!l.length && <div className="card empty-state">{TOPILMADI}</div>}
      {guruhlar.map(([t, gl]) => (
      <details key={t || 'hammasi'} className="card tb__k tb__j is-karta tz-guruh" open={guruhlar.length < 4}>
        <summary><b>{t || 'Hammasi'}</b><span>{gl.length} ta tuzilma</span></summary>
        <table>
          <thead><tr><th>Tuzilma</th><th>Toifasi</th><th>Yozgan kishi</th><th>Telegram</th><th>Yetakchisi</th><th>Javobi</th></tr></thead>
          <tbody>
            {[...gl].sort((a, b) => Number(!!a.javob) - Number(!!b.javob)).map((x) => (
              <tr key={x.id}>
                <td>{x.org ? <Link href={`/boshqaruv/tuzilmalar/${x.org}`}><b>{x.name}</b></Link> : <b>{x.name}</b>}<small>{x.place || 'Tashkiloti yozilmagan'}</small></td>
                <td data-t="Toifasi">{toifasi(x).t}</td>
                <td data-t="Yozgan kishi">{x.person}<small>{x.role}</small></td>
                <td data-t="Telegram">{x.username ? <a href={`https://t.me/${x.username}`} target="_blank" rel="noopener noreferrer">@{x.username}</a> : 'Yo‘q'}<small>{x.bot ? 'Botimizda bor' : 'Botimizga kirmagan'}</small></td>
                <td data-t="Yetakchisi">{xatlovi(x.yetakchi) ? <><span className={`pill no-dot t-${xatlovi(x.yetakchi)!.tone}`}>{xatlovi(x.yetakchi)!.t}</span><small>{x.yetakchiIsmi}</small></> : 'Javob bermagan'}</td>
                <td data-t="Javobi"><span className={`pill no-dot t-${JAVOB[x.javob][1]}`}>{JAVOB[x.javob][0]}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
      ))}
    </>
  )
}

/** Talabalar tuzilmalari inventarizatsiyasi: arizalar navbati, reyestr va tahlil. Faqat administrator */
export default async function Tuzilmalar({ searchParams }: { searchParams: Promise<Saralash & { bolim?: string; daraja?: string; tur?: string; yonalish?: string }> }) {
  const user = await requireUser()
  if (user.role !== 'admin') redirect('/boshqaruv')
  const sp = await searchParams
  const tahlil = sp.bolim === 'tahlil'
  const yangilikda = sp.bolim === 'yangilik'
  const yangilik = await kutayotganYangiliklar()
  const taklifda = sp.bolim === 'taklif'
  const takliflar = await hammaTakliflar()
  const b = BOLIM.find((x) => x.k === (sp.bolim ?? '')) ?? BOLIM[0]
  const hammasi = await hammaTuzilmalar()
  const k = (sp.q ?? '').trim().toLowerCase()
  const l = hammasi
    .filter((x) => b.s.includes(x.status) && (!k || `${x.toliq} ${x.place} ${x.rahbar} ${x.certNo}`.toLowerCase().includes(k)) && (!sp.daraja || x.f.daraja === sp.daraja) && (!sp.toifa || toifasi(x).v === sp.toifa) && (!sp.joy || x.place === sp.joy) && (!sp.tur || x.kind === sp.tur) && (!sp.yonalish || x.direction === sp.yonalish))
    .sort((a, c) => (b.k === 'reyestr' ? c.f.ball - a.f.ball || c.size - a.size : a.sana.localeCompare(c.sana)))
  const href = (x: string) => `/boshqaruv/tuzilmalar${x ? `?bolim=${x}` : ''}`
  const reyestrda = hammasi.filter((x) => x.status === 'qabul')
  const baholangan = reyestrda.filter((x) => x.f.daraja !== 'malumotsiz' && x.f.daraja !== 'yangi')
  const borOtt = new Set(hammasi.filter((x) => x.status !== 'rad' && x.status !== 'bekor').map((x) => x.place))
  const yoqOtt = tahlil ? (await kengashOttlari()).filter((x) => !borOtt.has(x)) : []
  return (
    <>
      <Top title="Talabalar tuzilmalari" crumbs={[{ t: 'Odamlar va tashkilotlar' }, { t: 'Talabalar tuzilmalari' }]}><a className="btn btn-sm btn-ghost" href={EXCEL} download>Excel yuklab olish</a></Top>
      <div className="content yks tb">
        <nav className="yks__n" aria-label="Bo‘limlar">
          {BOLIM.map((x) => <Link key={x.k} className={`btn btn-sm ${!tahlil && !yangilikda && !taklifda && b === x ? 'btn-primary' : 'btn-ghost'}`} aria-current={!tahlil && !yangilikda && !taklifda && b === x ? 'page' : undefined} href={href(x.k)}>{x.t}: {hammasi.filter((v) => x.s.includes(v.status)).length}</Link>)}
          <Link className={`btn btn-sm ${yangilikda ? 'btn-primary' : 'btn-ghost'}`} aria-current={yangilikda ? 'page' : undefined} href={href('yangilik')}>Yangiliklar: {yangilik.length}</Link>
          {takliflar.length > 0 && <Link className={`btn btn-sm ${taklifda ? 'btn-primary' : 'btn-ghost'}`} aria-current={taklifda ? 'page' : undefined} href={href('taklif')}>Taklif qilinganlar: {takliflar.length}</Link>}
          <Link className={`btn btn-sm ${tahlil ? 'btn-primary' : 'btn-ghost'}`} aria-current={tahlil ? 'page' : undefined} href={href('tahlil')}>Tahlil</Link>
        </nav>
        {taklifda ? <Takliflar l={takliflar} sp={sp} /> : yangilikda ? (
          yangilik.length ? <div className="card tb__k tz-yanglar">{yangilik.map((x) => <YangilikKartasi key={x.id} x={x} ust={<Link href={`/boshqaruv/tuzilmalar/${x.org}`}><b>{x.nom}</b></Link>}><YangilikQarori id={x.id} amal={yangilikPaneldan} panel /></YangilikKartasi>)}</div> : <div className="card empty-state">Tasdiq kutayotgan yangilik yo‘q.</div>
        ) : tahlil ? (
          reyestrda.length ? (
            <>
              <div className="tz-son is-besh">
                <div><b>{reyestrda.length}</b>Reyestrdagi tuzilmalar</div>
                <div><b>{new Set(reyestrda.map((x) => x.place).filter(Boolean)).size}</b>Oliy ta’lim tashkilotlari</div>
                <div><b>{reyestrda.reduce((s, x) => s + x.size, 0)}</b>Faol a’zolar (rahbarlar aytgan)</div>
                <div><b>{reyestrda.filter((x) => x.f.daraja === 'faol').length}</b>Faol ishlayapti</div>
                <div><b>{reyestrda.filter((x) => x.tarkib >= 2).length}</b>Boshqaruvida 3 va undan ko‘p kishi</div>
                <div><b>{reyestrda.filter((x) => x.f.daraja === 'nomiga' || x.f.daraja === 'sust').length}</b>Sust yoki nomiga</div>
              </div>
              {baholangan.length > 0 && <div className="card tb__k tb__j is-karta">
                <h2>Eng faol 10 ta tuzilma</h2>
                <table>
                  <thead><tr><th>Tuzilma</th><th>Yo‘nalishi</th><th>A’zolari</th><th>Bahosi</th></tr></thead>
                  <tbody>{[...baholangan].sort((a, c) => c.f.ball - a.f.ball || c.size - a.size).slice(0, 10).map((x) => <tr key={x.id}><td><Link href={`/boshqaruv/tuzilmalar/${x.id}`}><b>{x.toliq}</b></Link><small>{joyi(x)}</small></td><td data-t="Yo‘nalishi">{yonalish(x.direction).t}</td><td data-t="A’zolari">{x.size}</td><td data-t="Bahosi"><Baho x={x} /></td></tr>)}</tbody>
                </table>
              </div>}
              <Jadval t="Faolligi bo‘yicha" l={reyestrda} guruh={(x) => DARAJA[x.f.daraja].t} />
              <Jadval t="Universitet tan olganmi" l={reyestrda} guruh={(x) => rasmiyNomi(x.official) || 'Aytilmagan'} />
              <div className="card tb__k tb__j is-karta">
                <h2>Kengashdan qanday yordam so‘ralgan</h2>
                <table>
                  <thead><tr><th>Yordam turi</th><th>Nechta tuzilma so‘ragan</th></tr></thead>
                  <tbody>{YORDAM.map((t) => [t, reyestrda.filter((x) => x.needs.includes(t)).length] as const).sort((a, c) => c[1] - a[1]).map(([t, n]) => <tr key={t}><td><b>{t}</b></td><td data-t="Nechta tuzilma so‘ragan">{n}</td></tr>)}</tbody>
                </table>
              </div>
              <Jadval t="Toifalar bo‘yicha" l={reyestrda} guruh={(x) => toifasi(x).t} />
              <Jadval t="Yo‘nalishlar bo‘yicha" l={reyestrda} guruh={(x) => yonalish(x.direction).t} />
              <Jadval t="Turlari bo‘yicha" l={reyestrda} guruh={(x) => turi(x.kind).t} />
              <Jadval t="Oliy ta’lim tashkilotlari bo‘yicha" l={reyestrda} guruh={joyi} />
              {yoqOtt.length > 0 && <details className="card tb__k"><summary>Birorta ham tuzilma kiritilmagan oliy ta’lim tashkilotlari: {yoqOtt.length}</summary><ul className="yks__l">{yoqOtt.map((x) => <li key={x}>{x}</li>)}</ul></details>}
            </>
          ) : (
            <div className="card empty-state">Tahlil birinchi tuzilma ro‘yxatdan o‘tgach chiqadi.</div>
          )
        ) : (
          <>
            <form className="tz-saralash" role="search">
              {b.k && <input type="hidden" name="bolim" value={b.k} />}
              <input className="inp" type="search" name="q" defaultValue={sp.q} placeholder="Nomi, tashkiloti, rahbari yoki raqami" aria-label="Qidirish" />
              <select className="inp" name="toifa" defaultValue={sp.toifa ?? ''} aria-label="Toifasi"><option value="">Barcha toifalar</option>{TOIFA.map((x) => <option key={x.v} value={x.v}>{x.t}</option>)}</select>
              <select className="inp" name="joy" defaultValue={sp.joy ?? ''} aria-label="Oliy ta’lim tashkiloti"><option value="">Barcha tashkilotlar</option>{[...new Set(hammasi.map((x) => x.place).filter(Boolean))].sort((a, c) => a.localeCompare(c, 'uz')).map((x) => <option key={x}>{x}</option>)}</select>
              <select className="inp" name="tur" defaultValue={sp.tur ?? ''} aria-label="Turi"><option value="">Barcha turlar</option>{TUZILMA_TURI.map((x) => <option key={x.v} value={x.v}>{x.t}</option>)}</select>
              <select className="inp" name="yonalish" defaultValue={sp.yonalish ?? ''} aria-label="Yo‘nalishi"><option value="">Barcha yo‘nalishlar</option>{YONALISH.map((x) => <option key={x.v} value={x.v}>{x.t}</option>)}</select>
              <select className="inp" name="daraja" defaultValue={sp.daraja ?? ''} aria-label="Faolligi"><option value="">Har qanday faollik</option>{Object.entries(DARAJA).map(([v, x]) => <option key={v} value={v}>{x.t}</option>)}</select>
              <button className="btn btn-sm btn-ghost">Saralash</button>
            </form>
            {l.length ? (
              <div className="card tb__k tb__j is-karta">
                <table>
                  <thead><tr><th>Tuzilma</th><th>Turi va yo‘nalishi</th><th>Rahbari</th><th>A’zolari</th><th>Faolligi</th><th>{b.k === 'reyestr' ? 'Raqami' : 'Holati'}</th></tr></thead>
                  <tbody>
                    {l.map((x) => (
                      <tr key={x.id}>
                        <td><Link href={`/boshqaruv/tuzilmalar/${x.id}`}><b>{x.toliq}</b></Link><small>{joyi(x)}</small></td>
                        <td data-t="Turi va yo‘nalishi">{turi(x.kind).t}<small>{toifasi(x).t}</small></td>
                        <td data-t="Rahbari">{x.rahbar}<small>{x.tarkib ? `va yana ${x.tarkib} kishi` : 'yakka o‘zi'}</small></td>
                        <td data-t="A’zolari">{x.size}</td>
                        <td data-t="Faolligi"><Baho x={x} /></td>
                        <td data-t="Holati">{x.certNo && x.status === 'qabul' ? x.certNo : TUZILMA_HOLATI[x.status].t}<small>{sanaVaqt(x.sana)}</small></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="card empty-state">{k || sp.daraja || sp.tur || sp.yonalish || sp.toifa || sp.joy ? TOPILMADI : b.k === '' ? 'Qaror kutayotgan ariza yo‘q.' : 'Bu bo‘lim hozircha bo‘sh.'}</div>
            )}
          </>
        )}
      </div>
    </>
  )
}
