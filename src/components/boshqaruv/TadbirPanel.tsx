'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useState } from 'react'

import { SoatTanlov } from '@/components/site/SanaUch'
import { Skaner } from '@/components/tadbir/Tadbir'
import type { Qatnashchi } from '@/lib/boshqaruv/tadbir'
import { ekranKodi, kelganiniBelgila, qolda, royxatHolati, type Shakl, skanerHuquqi, tadbirBekor, tadbirSaqla, tadbirYakunla, taklifHisobi, taklifYubor, vazifaBelgila, xodimSkaneri } from '@/lib/boshqaruv/tadbir-actions'
import { JAVOBI, KIMGA, VAZIFA, type Vazifa } from '@/lib/tadbir/ball'

import { SanaVaqt } from './form/Pickers'
import { useAmal } from './ReytingPanel'
import './tadbir.css'

const BOSH: Shakl = { title: '', text: '', kun: '', boshi: '', oxiri: '', place: '', map: '', audience: 'hamma', places: [], limit: '', friends: true }
export function TadbirShakli({ id = 0, x = BOSH, ottlar }: { id?: number; x?: Shakl; ottlar: string[] }) {
  const router = useRouter()
  const { pending, xabar, bajar } = useAmal()
  const [s, setS] = useState(x)
  const [sanasiz, setSanasiz] = useState(false)
  const q = (k: keyof Shakl) => ({ className: 'inp', value: String(s[k]), onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setS({ ...s, [k]: e.target.value }) })
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        setSanasiz(!s.kun)
        if (!s.kun) return
        bajar(async () => {
          const r = await tadbirSaqla(id, s)
          if (r.ok && !id && r.id) router.push(`/boshqaruv/tadbirlar/${r.id}`)
          return r
        })
      }}
    >
      <div className="tb__f">
        <label className="keng">Tadbir nomi<input {...q('title')} maxLength={200} required /></label>
        <label className="keng">Nima bo‘ladi, kimlar uchun foydali<textarea {...q('text')} rows={4} maxLength={3000} /></label>
        <div className="mayd"><span>Sanasi</span><SanaVaqt value={s.kun} onChange={(v) => setS({ ...s, kun: v })} invalid={sanasiz && !s.kun} />{sanasiz && !s.kun && <small className="err">Tadbir sanasini tanlang.</small>}</div>
        <div className="mayd"><span>Boshlanishi</span><SoatTanlov className="inp" qiymat={s.boshi} onChange={(v) => setS((o) => ({ ...o, boshi: v }))} required /></div>
        <div className="mayd"><span>Tugashi</span><SoatTanlov className="inp" qiymat={s.oxiri} onChange={(v) => setS((o) => ({ ...o, oxiri: v }))} required /></div>
        <label>Joyi<input {...q('place')} maxLength={200} required /></label>
        <label>Xarita havolasi (ixtiyoriy)<input type="url" {...q('map')} placeholder="https://" maxLength={500} /></label>
        <label>Joylar soni (bo‘sh: cheklanmagan)<input inputMode="numeric" {...q('limit')} maxLength={6} /></label>
        <label>Kimlar uchun<select {...q('audience')}>{Object.entries(KIMGA).map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
        {s.audience === 'tashkilot' && (
          <label className="keng">Tashkilotlar (bir nechtasini tanlash mumkin)
            <select multiple size={8} className="inp" value={s.places} onChange={(e) => setS({ ...s, places: [...e.target.selectedOptions].map((o) => o.value) })}>{ottlar.map((o) => <option key={o} value={o}>{o}</option>)}</select>
          </label>
        )}
        <label className="bel keng"><input type="checkbox" checked={s.friends} onChange={(e) => setS({ ...s, friends: e.target.checked })} /> A’zolar do‘stini taklif qila oladi</label>
      </div>
      <div className="tb__t" style={{ marginTop: 16 }}><button className="btn btn-primary" disabled={pending}>{id ? 'Saqlash' : 'Tadbirni yaratish'}</button>{xabar}</div>
    </form>
  )
}

/** Tadbirni yuritish: ro‘yxatni ochish, taklif yuborish, yakunlash, bekor qilish */
export function TadbirAmallari({ id, status, tugadi, yuborildi }: { id: number; status: string; tugadi: boolean; yuborildi: 'yoq' | 'ketmoqda' | 'tugadi' }) {
  const { pending, xabar, bajar } = useAmal()
  const [soni, setSoni] = useState<number | null>(null)
  const [bekor, setBekor] = useState<string | null>(null)
  const [yakun, setYakun] = useState(false)
  if (status === 'yakunlandi' || status === 'bekor') return null
  return (
    <div className="card tb__k">
      <h2>Boshqarish</h2>
      <div className="tb__t">
        {status === 'ochiq' ? <button type="button" className="btn btn-sm btn-ghost" disabled={pending} onClick={() => bajar(() => royxatHolati(id, false))}>Ro‘yxatni yopish</button> : <button type="button" className="btn btn-sm btn-primary" disabled={pending} onClick={() => bajar(() => royxatHolati(id, true))}>Ro‘yxatni ochish</button>}
        {status === 'ochiq' && !tugadi && soni === null && <button type="button" className="btn btn-sm btn-primary" disabled={pending || yuborildi === 'ketmoqda'} onClick={() => void taklifHisobi(id).then((r) => setSoni(r.soni))}>{yuborildi === 'ketmoqda' ? 'Taklif yuborilmoqda' : yuborildi === 'tugadi' ? 'Yangi a’zolarga ham taklif yuborish' : 'Bot orqali taklif yuborish'}</button>}
        {tugadi && !yakun && <button type="button" className="btn btn-sm btn-primary" onClick={() => setYakun(true)}>Tadbirni yakunlash</button>}
        {bekor === null && !tugadi && <button type="button" className="btn btn-sm btn-ghost" onClick={() => setBekor('')}>Tadbirni bekor qilish</button>}
      </div>
      {soni !== null && (
        <div className="tb__t" style={{ marginTop: 12 }}>
          <p>Taklif {soni} kishiga mo‘ljallangan. Avval olganlarga va shu haftada 3 ta taklif olganlarga bormaydi. Yuborilsinmi?</p>
          <button type="button" className="btn btn-sm btn-primary" disabled={pending || !soni} onClick={() => bajar(() => taklifYubor(id), () => setSoni(null))}>Ha, yuborilsin</button>
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => setSoni(null)}>Yo‘q</button>
        </div>
      )}
      {yakun && (
        <div className="tb__t" style={{ marginTop: 12 }}>
          <p>Yakunlangandan keyin davomat va vazifalar o‘zgarmaydi, volontyorlik soatlari daftarchaga o‘tadi. Hammasi to‘g‘rimi?</p>
          <button type="button" className="btn btn-sm btn-primary" disabled={pending} onClick={() => bajar(() => tadbirYakunla(id), () => setYakun(false))}>Ha, yakunlansin</button>
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => setYakun(false)}>Yo‘q</button>
        </div>
      )}
      {bekor !== null && (
        <div className="tb__f" style={{ marginTop: 12 }}>
          <label className="keng">Sababi (yozilganlarga yuboriladi)<textarea className="inp" rows={2} maxLength={500} value={bekor} onChange={(e) => setBekor(e.target.value)} /></label>
          <div className="tb__t">
            <button type="button" className="btn btn-sm btn-primary" disabled={pending} onClick={() => bajar(() => tadbirBekor(id, bekor), () => setBekor(null))}>Ha, bekor qilinsin</button>
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => setBekor(null)}>Yo‘q</button>
          </div>
        </div>
      )}
      {xabar}
    </div>
  )
}

const SARALA = { hammasi: 'Hammasi', keldi: 'Kelganlar', boradi: 'Boradi', navbat: 'Navbatda', taklif: 'Javob bermagan', bormaydi: 'Borolmaydi', kelmadi: 'Va’da berib kelmagan' } as const
export function QatnashchilarJadvali({ id, l, tahrir, tugadi }: { id: number; l: Qatnashchi[]; tahrir: boolean; tugadi: boolean }) {
  const { pending, xabar, bajar } = useAmal()
  const [s, setS] = useState<keyof typeof SARALA>('hammasi')
  const [q, setQ] = useState('')
  const [soni, setSoni] = useState(100)
  const mos = (x: Qatnashchi, k: keyof typeof SARALA) => (k === 'hammasi' ? true : k === 'keldi' ? !!x.keldi : k === 'kelmadi' ? tugadi && x.holat === 'boradi' && !x.keldi : k === 'boradi' ? x.holat === 'boradi' : x.holat === k)
  const topilgan = useMemo(() => {
    const t = q.trim().toLowerCase().replace(/[‘’ʻʼ`']/g, '')
    return l.filter((x) => mos(x, s) && (!t || `${x.ism} ${x.joy} ${x.tel} ${x.chaqirgan}`.toLowerCase().replace(/[‘’ʻʼ`']/g, '').includes(t)))
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mos faqat s va tugadi ga bog‘liq
  }, [l, q, s, tugadi])
  return (
    <div className="card tb__k">
      <h2>Ro‘yxat</h2>
      <div className="tb__t">
        {(Object.keys(SARALA) as (keyof typeof SARALA)[]).filter((k) => k !== 'kelmadi' || tugadi).map((k) => <button key={k} type="button" className={`btn btn-sm ${s === k ? 'btn-primary' : 'btn-ghost'}`} aria-pressed={s === k} onClick={() => setS(k)}>{SARALA[k]}: {l.filter((x) => mos(x, k)).length}</button>)}
      </div>
      <div className="tb__t" style={{ margin: '14px 0' }}>
        <input className="inp" style={{ maxWidth: 340 }} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ism, tashkilot yoki telefon" aria-label="Ro‘yxatdan qidirish" />
        <a className="btn btn-sm btn-ghost" href={`/api/xodim/tadbir/${id}`} download>Excel uchun yuklash</a>
        {xabar}
      </div>
      <div className="tb__j">
        <table>
          <thead><tr><th>Qatnashchi</th><th>Javobi</th><th>Kim chaqirgan</th><th>Davomat</th><th>Vazifasi</th></tr></thead>
          <tbody>
            {topilgan.slice(0, soni).map((x) => (
              <tr key={x.id}>
                <td><b>{x.ism}</b><small>{[x.joy, x.tel, !x.azo && 'A’zo emas'].filter(Boolean).join(', ')}</small>{x.baho > 0 && <small>Bahosi: {x.baho}{x.fikr && `. ${x.fikr}`}</small>}</td>
                <td>{JAVOBI[x.holat]}</td>
                <td>{x.chaqirgan}</td>
                <td>
                  {x.keldi ? <><span className="pill t-green">Keldi</span><small>{x.qanday}</small></> : <span>Kelmagan</span>}
                  {tahrir && <button type="button" className="btn btn-sm btn-ghost" disabled={pending} onClick={() => bajar(() => kelganiniBelgila(x.id, !x.keldi))}>{x.keldi ? 'Belgini olish' : 'Keldi'}</button>}
                </td>
                <td>
                  {tahrir && x.keldi ? <VazifaTanlov x={x} pending={pending} saqla={(v, h) => bajar(() => vazifaBelgila(x.id, v, h))} /> : x.keldi ? VAZIFA[x.vazifa].t : ''}
                  {tahrir && <label style={{ display: 'flex', gap: 6, marginTop: 6 }}><input type="checkbox" style={{ minHeight: 0 }} checked={x.skaner} disabled={pending} onChange={(e) => { const k = e.target.checked; bajar(() => skanerHuquqi(x.id, k)) }} /> Davomat oladi</label>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!topilgan.length && <p>Bu yerda hozircha hech kim yo‘q.</p>}
      {topilgan.length > soni && <button type="button" className="btn btn-sm btn-ghost" onClick={() => setSoni(soni + 200)}>Yana ko‘rsatish: {topilgan.length - soni}</button>}
    </div>
  )
}
function VazifaTanlov({ x, pending, saqla }: { x: Qatnashchi; pending: boolean; saqla: (v: Vazifa, soat: number) => void }) {
  const [h, setH] = useState(String(x.soat || ''))
  return (
    <span className="tb__t">
      <select aria-label="Vazifasi" value={x.vazifa} disabled={pending} onChange={(e) => saqla(e.target.value as Vazifa, Number(h) || 0)}>{Object.entries(VAZIFA).map(([v, t]) => <option key={v} value={v}>{t.t}</option>)}</select>
      {x.vazifa === 'volontyor' && <input type="number" min={0} max={24} step={0.5} placeholder="Soat" aria-label="Soat" value={h} disabled={pending} onChange={(e) => setH(e.target.value)} onBlur={() => Number(h) !== x.soat && saqla('volontyor', Number(h) || 0)} />}
    </span>
  )
}

export function QoldaQoshish({ id }: { id: number }) {
  const { pending, xabar, bajar } = useAmal()
  return (
    <details className="card tb__k">
      <summary><b>Telegrami yo‘q odamni qo‘lda qo‘shish</b></summary>
      <form
        className="tb__f"
        style={{ marginTop: 14 }}
        onSubmit={(e) => {
          e.preventDefault()
          const f = e.currentTarget
          const fd = new FormData(f)
          const q = (k: string) => String(fd.get(k) ?? '')
          bajar(() => qolda(id, { ism: q('ism'), joy: q('joy'), tel: q('tel') }), () => f.reset())
        }}
      >
        <label>Familiya va ismi<input className="inp" name="ism" maxLength={120} required /></label>
        <label>O‘qish yoki ish joyi<input className="inp" name="joy" maxLength={160} /></label>
        <label>Telefoni (ixtiyoriy)<input className="inp" name="tel" type="tel" maxLength={30} /></label>
        <div className="tb__t"><button className="btn btn-sm btn-primary" disabled={pending}>Qo‘shish</button>{xabar}</div>
      </form>
    </details>
  )
}
export const XodimSkaneri = ({ id }: { id: number }) => <Skaner id={id} belgila={xodimSkaneri} />

/** Proyektor yoki televizor uchun: QR kod o‘zi almashib turadi, kelganlar soni ko‘rinadi */
export function Ekran({ id, bosh }: { id: number; bosh: { qr: string; keldi: number; title: string } }) {
  const [x, setX] = useState(bosh)
  const [uzildi, setUzildi] = useState(false)
  useEffect(() => {
    const t = setInterval(() => void ekranKodi(id).then((r) => (r ? (setX(r), setUzildi(false)) : setUzildi(true)), () => setUzildi(true)), 10_000)
    return () => clearInterval(t)
  }, [id])
  return (
    <div className="tb-ek">
      <Link className="btn btn-sm btn-ghost" href={`/boshqaruv/tadbirlar/${id}`}>Yopish</Link>
      <h1>{x.title}</h1>
      {x.qr ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={x.qr} width={720} height={720} alt="Davomat QR kodi" />
          <p>Telefoningiz kamerasini kodga to‘g‘rilang, ochilgan botda “Start” tugmasini bosing.</p>
        </>
      ) : (
        <p>Davomat tadbir boshlanishidan 2 soat oldin ochiladi.</p>
      )}
      <p><b>{x.keldi}</b> kishi keldi{uzildi && '. Aloqa uzildi, kod yangilanmayapti'}</p>
    </div>
  )
}
