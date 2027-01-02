import Link from 'next/link'
import { redirect } from 'next/navigation'

import { Top } from '@/components/boshqaruv/Shell'
import { TuzilmaAmal } from '@/components/boshqaruv/TuzilmaAmal'
import { BirgaBerish, Eslatish } from '@/components/boshqaruv/TuzilmaTugmalar'
import { TuzilmaYoli } from '@/components/boshqaruv/TuzilmaYoli'
import { TuzilmaBelgisi } from '@/components/tuzilma/Belgi'
import { YangilikKartasi } from '@/components/tuzilma/YangilikKartasi'
import { YangilikQarori } from '@/components/tuzilma/Yangiliklar'
import { yangilikPaneldan } from '@/lib/boshqaruv/tuzilma-actions'
import { requireUser } from '@/lib/boshqaruv/auth'
import { sanaVaqt } from '@/lib/boshqaruv/vaqt'
import { amaldagiYetakchi, kengashOttlari } from '@/lib/guvohnoma/rahbar'
import { guvohnomasiYetgan, hammaTakliflar, hammaTuzilmalar, kutayotganYangiliklar, type Taklif, tasdiqTosigi, type TuzilmaQator } from '@/lib/tuzilma/baza'
import { DARAJA } from '@/lib/tuzilma/faollik'
import { joyi, rasmiyNomi, turi, TOIFA, toifasi, TUZILMA_HOLATI, TUZILMA_TURI, XATLOV, type TuzilmaHolati, xatlovi, xulosaNomi, YONALISH, yonalish, YORDAM } from '@/lib/tuzilma/tur'

import '@/components/boshqaruv/tadbir.css'
import '@/components/tuzilma/tuzilma.css'

export const metadata = { title: 'Talabalar tuzilmalari' }

const EXCEL = '/api/xodim/tuzilmalar'
const BOLIM: { k: string; t: string; s: TuzilmaHolati[] }[] = [
  { k: '', t: 'Guvohnoma kutmoqda', s: ['kengashda'] },
  { k: 'yetakchida', t: 'Yetakchi tekshiruvida', s: ['yetakchida'] },
  { k: 'reyestr', t: 'Guvohnoma berilgan', s: ['qabul'] },
  { k: 'tuzatish', t: 'Tuzatishga qaytarilgan', s: ['tuzatish'] },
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

/** Guvohnoma rahbarning Telegramiga yetganmi va rahbar bilan suhbat */
function Yetgani({ t }: { t?: { chat: number; yetdi: string | null; blok: boolean } }) {
  return (
    <td data-t="Guvohnoma Telegramda">
      <span className={`pill no-dot t-${t?.yetdi ? 'green' : t?.blok || !t ? 'pink' : 'yellow'}`}>{t?.yetdi ? 'Yetib borgan' : !t ? 'Telegrami ulanmagan' : t.blok ? 'Rahbar botni bloklagan' : 'Yuborilmoqda'}</span>
      {t?.yetdi && <small>{sanaVaqt(t.yetdi)}</small>}
      {t && <small><Link href={`/boshqaruv/suhbatlar?id=${t.chat}`}>Suhbatni ochish</Link></small>}
    </td>
  )
}

/** Kim qanday yordam so‘ragan: yordam turi bo‘yicha, muammosi bilan. Rahbar savolnomada yozgani, guvohnoma olmagan bo‘lsa ham ko‘rinadi */
function Yordamlar({ l }: { l: TuzilmaQator[] }) {
  if (!l.length) return <div className="card empty-state">Hali yordam so‘ralmagan.</div>
  const turlar = [...YORDAM.map((t) => [t as string, l.filter((x) => x.needs.includes(t))] as const), ['Yordam turi belgilanmagan, muammosi yozilgan', l.filter((x) => !x.needs.length)] as const].filter(([, v]) => v.length).sort((a, c) => c[1].length - a[1].length)
  return (
    <>
      {turlar.map(([t, v]) => (
        <details key={t} className="card tb__k tb__j is-karta tz-guruh" open={turlar.length < 4}>
          <summary><b>{t}</b><span>{`${v.length} ta tuzilma`}</span></summary>
          <table>
            <thead><tr><th>Tuzilma</th><th>Nimaga qiynaladi</th><th>Rahbari</th></tr></thead>
            <tbody>{v.map((x) => <tr key={x.id}><td><Link href={`/boshqaruv/tuzilmalar/${x.id}`}><b>{x.toliq}</b></Link><small>{joyi(x)}</small></td><td data-t="Nimaga qiynaladi">{x.muammo || 'Yozilmagan'}</td><td data-t="Rahbari">{x.rahbar}<small>{x.unvon}</small></td></tr>)}</tbody>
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
  const saralangan = !!(k || sp.daraja || sp.tur || sp.yonalish || sp.toifa || sp.joy)
  const href = (x: string) => `/boshqaruv/tuzilmalar${x ? `?bolim=${x}` : ''}`
  const yordamda = hammasi.filter((x) => x.status !== 'rad' && x.status !== 'bekor' && (x.needs.length > 0 || x.muammo))
  const soni = (s: TuzilmaHolati) => hammasi.filter((x) => x.status === s).length
  const reyestrda = hammasi.filter((x) => x.status === 'qabul')
  const baholangan = reyestrda.filter((x) => x.f.daraja !== 'malumotsiz' && x.f.daraja !== 'yangi')
  // kimning tasdig‘i kerakligi har bir ariza uchun bitta joydan olinadi (baza.ts): ro‘yxat ham, qaror ham bir xil qoidada
  const tosiq = new Map(await Promise.all((b.k === '' && !tahlil && !taklifda && !yangilikda ? l : []).map(async (x) => [x.id, await tasdiqTosigi({ scope: x.scope as 'ott', place: x.place, status: x.status, leaderView: (x.xulosa || null) as 'doimiy' | null, leaderAt: x.yetakchi ? x.sana : null })] as const)))
  const yetgan = b.k === 'reyestr' ? await guvohnomasiYetgan() : null
  const tayyor = l.filter((x) => tosiq.get(x.id)?.tur === null)
  const yetakchilar = new Map(b.k === 'yetakchida' ? await Promise.all([...new Set(l.map((x) => x.place))].map(async (j) => [j, (await amaldagiYetakchi(j))?.name ?? ''] as const)) : [])
  const borOtt = new Set(hammasi.filter((x) => x.status !== 'rad' && x.status !== 'bekor').map((x) => x.place))
  const yoqOtt = tahlil ? (await kengashOttlari()).filter((x) => !borOtt.has(x)) : []
  return (
    <>
      <Top title="Talabalar tuzilmalari" crumbs={[{ t: 'Odamlar va tashkilotlar' }, { t: 'Talabalar tuzilmalari' }]}><a className="btn btn-sm btn-ghost" href={EXCEL} download>Excel yuklab olish</a></Top>
      <div className="content yks tb">
        <TuzilmaYoli ochiq={taklifda ? 'taklif' : tahlil || yangilikda || sp.bolim === 'yordam' ? null : b.k} son={[takliflar.filter((x) => !x.javob).length, soni('yetakchida'), soni('kengashda'), soni('qabul')]} />
        <nav className="yks__n" aria-label="Boshqa bo‘limlar">
          {([['yordam', 'Yordam so‘rovlari', yordamda.length], ['tuzatish', 'Tuzatishga qaytarilgan', soni('tuzatish')], ['yakunlangan', 'Rad etilgan', soni('rad') + soni('bekor')], ['yangilik', 'Yangiliklar', yangilik.length], ['tahlil', 'Tahlil', null]] as const).map(([v, nom, n]) => <Link key={v} className={`btn btn-sm ${sp.bolim === v ? 'btn-primary' : 'btn-ghost'}`} aria-current={sp.bolim === v ? 'page' : undefined} href={href(v)}>{n === null ? nom : `${nom}: ${n}`}</Link>)}
        </nav>
        {sp.bolim === 'yordam' ? <Yordamlar l={yordamda} /> : taklifda ? <Takliflar l={takliflar} sp={sp} /> : yangilikda ? (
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
            {(hammasi.filter((x) => b.s.includes(x.status)).length > 5 || saralangan) && <form className="tz-saralash" role="search">
              {b.k && <input type="hidden" name="bolim" value={b.k} />}
              <input className="inp" type="search" name="q" defaultValue={sp.q} placeholder="Nomi, tashkiloti, rahbari yoki raqami" aria-label="Qidirish" />
              <select className="inp" name="toifa" defaultValue={sp.toifa ?? ''} aria-label="Toifasi"><option value="">Barcha toifalar</option>{TOIFA.map((x) => <option key={x.v} value={x.v}>{x.t}</option>)}</select>
              <select className="inp" name="joy" defaultValue={sp.joy ?? ''} aria-label="Oliy ta’lim tashkiloti"><option value="">Barcha tashkilotlar</option>{[...new Set(hammasi.map((x) => x.place).filter(Boolean))].sort((a, c) => a.localeCompare(c, 'uz')).map((x) => <option key={x}>{x}</option>)}</select>
              <select className="inp" name="tur" defaultValue={sp.tur ?? ''} aria-label="Turi"><option value="">Barcha turlar</option>{TUZILMA_TURI.map((x) => <option key={x.v} value={x.v}>{x.t}</option>)}</select>
              <select className="inp" name="daraja" defaultValue={sp.daraja ?? ''} aria-label="Faolligi"><option value="">Har qanday faollik</option>{Object.entries(DARAJA).map(([v, x]) => <option key={v} value={v}>{x.t}</option>)}</select>
              <button className="btn btn-sm btn-ghost">Saralash</button>
            </form>}
            {l.length && b.k === '' ? (
              <>
                {tayyor.length > 1 && <BirgaBerish idlar={tayyor.map((x) => x.id)} />}
                {l.map((x) => {
                  const y = tosiq.get(x.id)!
                  return (
                    <article key={x.id} className="card tz-navbat">
                      <div className="tz-navbat__b">
                        <TuzilmaBelgisi id={x.id} logo={x.logo} direction={x.direction} k={56} />
                        <div><h2><Link href={`/boshqaruv/tuzilmalar/${x.id}`}>{x.toliq}</Link></h2><p>{joyi(x)}</p></div>
                        <Baho x={x} />
                      </div>
                      <dl>
                        <div><dt>Toifasi</dt><dd>{toifasi(x).t}</dd></div>
                        <div><dt>Rahbari</dt><dd>{x.rahbar}{x.unvon && <small>{x.unvon}</small>}</dd></div>
                        <div><dt>A’zolari</dt><dd>{x.size} faol{x.total > 0 && <small>{`jami ${x.total}`}</small>}</dd></div>
                        <div><dt>Kim tekshirgan</dt><dd>{y.tur === null ? <>{x.yetakchi}<small>{`Yetakchi: ${xulosaNomi(x.xulosa).toLowerCase()}`}</small></> : y.tur === 'ozi' ? <>Hali tekshirilmagan<small>{'Qamrovi keng, Kengash tekshiradi'}</small></> : 'Yetakchi tasdiqlamagan'}</dd></div>
                      </dl>
                      <div className="tz-navbat__t">
                        <TuzilmaAmal id={x.id} royxatda={false} tosiq={y.tur === 'yetakchi' ? y.matn : undefined} ozi={y.tur === 'ozi' ? y.matn : undefined} ogoh={x.f.daraja === 'nomiga' ? 'Bu tuzilma nomiga ochilgan bo‘lishi mumkin.' : undefined} />
                        <Link className="btn btn-sm btn-ghost" href={`/boshqaruv/tuzilmalar/${x.id}`}>To‘liq ma’lumot va guvohnoma namunasi</Link>
                      </div>
                    </article>
                  )
                })}
              </>
            ) : l.length && b.k === 'yetakchida' ? guruhla(l, (x) => x.place).map(([joy, gl]) => (
              <article key={joy} className="card tb__k tb__j is-karta">
                <div className="tz-yetb"><div><h2>{joy}</h2><p>{yetakchilar.get(joy) ? `Yoshlar yetakchisi: ${yetakchilar.get(joy)}` : 'Yoshlar yetakchisi tizimda hali ro‘yxatdan o‘tmagan. Arizalar u kabinet ochishini kutmoqda'}</p></div><Eslatish joy={joy} bor={!!yetakchilar.get(joy)} /></div>
                <table>
                  <thead><tr><th>Tuzilma</th><th>Toifasi</th><th>Rahbari</th><th>Yuborilgan</th></tr></thead>
                  <tbody>{gl.map((x) => <tr key={x.id}><td><Link href={`/boshqaruv/tuzilmalar/${x.id}`}><b>{x.toliq}</b></Link></td><td data-t="Toifasi">{toifasi(x).t}</td><td data-t="Rahbari">{x.rahbar}</td><td data-t="Yuborilgan">{sanaVaqt(x.sana)}</td></tr>)}</tbody>
                </table>
              </article>
            )) : l.length ? (
              <div className="card tb__k tb__j is-karta">
                <table>
                  <thead><tr><th>Tuzilma</th><th>Turi va yo‘nalishi</th><th>Rahbari</th><th>A’zolari</th><th>Faolligi</th><th>{b.k === 'reyestr' ? 'Raqami' : 'Holati'}</th>{yetgan && <th>Guvohnoma Telegramda</th>}</tr></thead>
                  <tbody>
                    {l.map((x) => (
                      <tr key={x.id}>
                        <td><Link href={`/boshqaruv/tuzilmalar/${x.id}`}><b>{x.toliq}</b></Link><small>{joyi(x)}</small></td>
                        <td data-t="Turi va yo‘nalishi">{turi(x.kind).t}<small>{toifasi(x).t}</small></td>
                        <td data-t="Rahbari">{x.rahbar}<small>{x.tarkib ? `va yana ${x.tarkib} kishi` : 'yakka o‘zi'}</small></td>
                        <td data-t="A’zolari">{x.size}</td>
                        <td data-t="Faolligi"><Baho x={x} /></td>
                        <td data-t="Holati">{x.certNo && x.status === 'qabul' ? x.certNo : TUZILMA_HOLATI[x.status].t}<small>{sanaVaqt(x.sana)}</small></td>
                        {yetgan && <Yetgani t={yetgan.get(x.id)} />}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="card empty-state">{k || sp.daraja || sp.tur || sp.yonalish || sp.toifa || sp.joy ? TOPILMADI : b.k === '' ? 'Guvohnoma kutayotgan ariza yo‘q. Yetakchi tasdiqlagan arizalar shu yerda chiqadi.' : 'Bu bo‘lim hozircha bo‘sh.'}</div>
            )}
          </>
        )}
      </div>
    </>
  )
}
