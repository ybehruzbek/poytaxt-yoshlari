'use client'

import { SanaUch } from '@/components/site/SanaUch'
import { type ReactNode, useState } from 'react'

import { ALBOM_TURI, CHEK, type Mazmun, tekshiruv, type Tur } from '@/lib/material/tur'

type P = { tur: Tur; m: Mazmun; set: (m: Mazmun) => void; yukla?: (fd: FormData) => Promise<{ ok: boolean; message: string; id?: number }>; tasdiq?: boolean }
const Q = ({ t, izoh, n, children }: { t: string; izoh?: string; n?: string; children: ReactNode }) => (
  <label>
    <span>{t}{n && <i>{n}</i>}</span>
    {children}
    {izoh && <small>{izoh}</small>}
  </label>
)
/** ISO ↔ Toshkent vaqti */
const mahalliy = (iso: string) => (iso ? new Date(Date.parse(iso) + 5 * 3_600_000).toISOString().slice(0, 16) : '')
const isoga = (v: string) => (v ? new Date(`${v}:00+05:00`).toISOString() : '')

/** Material maydonlari: tashkilot kabineti ham, matbuot xizmati ham shu shaklda tahrirlaydi */
export function MaterialShakli({ tur, m, set, yukla, tasdiq }: P) {
  const [xato, setXato] = useState('')
  const [band, setBand] = useState(0)
  const [ustida, setUstida] = useState(false)
  const o = (k: keyof Mazmun) => (v: unknown) => set({ ...m, [k]: v })
  const qosh = async (l: File[]) => {
    if (!yukla) return
    setXato('')
    let photos = m.photos
    const joy = Math.max(0, CHEK.rasm - photos.length)
    if (l.length > joy) setXato(`Ko‘pi bilan ${CHEK.rasm} ta rasm qo‘shiladi.`)
    for (const [i, f] of l.slice(0, joy).entries()) {
      setBand(l.length - i)
      const fd = new FormData()
      fd.set('rasm', f)
      const r = await yukla(fd)
      if (r.ok && r.id) photos = [...photos, { id: r.id, alt: '' }]
      else setXato(r.message)
    }
    setBand(0)
    if (photos !== m.photos) set({ ...m, photos })
  }
  const sur = (i: number, d: number) => {
    const p = [...m.photos]
    ;[p[i], p[i + d]] = [p[i + d], p[i]]
    set({ ...m, photos: p })
  }
  return (
    <div className="mt-f">
      <Q t="Sarlavha" n={`${m.title.length} / ${CHEK.title}`}><input value={m.title} maxLength={CHEK.title} placeholder="Nima bo‘ldi? Qisqa va aniq" onChange={(e) => o('title')(e.target.value)} /></Q>
      {tur !== 'elon' && tur !== 'maqola' && tur !== 'video' && (
        <div className="mt-2">
          <Q t={tur === 'tadbir' ? 'Tadbir vaqti' : 'Qachon bo‘ldi'}><SanaUch vaqt qiymat={mahalliy(m.eventDate)} onChange={(v) => o('eventDate')(isoga(v))} /></Q>
          <Q t="Joyi"><input value={m.eventPlace} maxLength={CHEK.eventPlace} placeholder="Universitet kutubxonasi" onChange={(e) => o('eventPlace')(e.target.value)} /></Q>
        </div>
      )}
      {tur === 'albom' && <Q t="Albom turi"><select value={m.albumType || 'uchrashuv'} onChange={(e) => o('albumType')(e.target.value)}>{ALBOM_TURI.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></Q>}
      {tur === 'video' && <Q t="YouTube havolasi" izoh="Video avval YouTube’ga yuklanadi, bu yerga havolasi qo‘yiladi."><input type="url" value={m.video} maxLength={200} placeholder="https://www.youtube.com/watch?v=…" onChange={(e) => o('video')(e.target.value)} /></Q>}
      {tur !== 'albom' && <Q t="Qisqacha mazmuni" n={`${m.excerpt.length} / ${CHEK.excerpt}`} izoh="Ro‘yxatlarda va ijtimoiy tarmoqlarda shu matn ko‘rinadi."><textarea rows={3} maxLength={CHEK.excerpt} value={m.excerpt} onChange={(e) => o('excerpt')(e.target.value)} /></Q>}
      {tur !== 'albom' && tur !== 'video' && (
        <Q t="To‘liq matn" n={`${m.body.length} belgi`} izoh="Yangi xatboshi uchun bo‘sh qator qoldiring. Kichik sarlavha oldiga ## , ro‘yxat bandi oldiga - qo‘ying.">
          <textarea className="mt-matn" rows={12} maxLength={CHEK.body} value={m.body} onChange={(e) => o('body')(e.target.value)} />
        </Q>
      )}
      {tur !== 'video' && (
        <div>
          <span className="mt-l">Rasmlar<i>{m.photos.length} ta</i></span>
          <div className="mt-r">
            {m.photos.map((p, i) => (
              <div key={p.id}>
                {/* eslint-disable-next-line @next/next/no-img-element -- maxfiy papkadagi rasm */}
                <img src={`/api/material/rasm/${p.id}`} alt={p.alt || `${i + 1}-rasm`} />
                {i === 0 && <em>Asosiy</em>}
                <input value={p.alt} maxLength={CHEK.alt} placeholder="Rasmda nima bor?" aria-label={`${i + 1}-rasm izohi`} onChange={(e) => set({ ...m, photos: m.photos.map((x) => (x.id === p.id ? { ...x, alt: e.target.value } : x)) })} />
                <span>
                  <button type="button" disabled={!i} aria-label="Oldinga surish" onClick={() => sur(i, -1)}>←</button>
                  <button type="button" disabled={i === m.photos.length - 1} aria-label="Keyinga surish" onClick={() => sur(i, 1)}>→</button>
                  <button type="button" onClick={() => set({ ...m, photos: m.photos.filter((x) => x.id !== p.id) })}>Olib tashlash</button>
                </span>
              </div>
            ))}
            {yukla && (
              <label className={ustida ? 'mt-qosh is-ustida' : 'mt-qosh'} onDragOver={(e) => (e.preventDefault(), setUstida(true))} onDragLeave={() => setUstida(false)} onDrop={(e) => (e.preventDefault(), setUstida(false), void qosh([...e.dataTransfer.files]))}>
                {band ? `Yuklanmoqda: ${band} ta qoldi` : 'Rasm qo‘shish'}
                <input type="file" multiple accept="image/jpeg,image/png,image/webp" disabled={!!band} onChange={(e) => { const l = [...(e.target.files ?? [])]; e.target.value = ''; void qosh(l) }} />
              </label>
            )}
          </div>
          {xato && <p className="yk-xato" role="alert">{xato}</p>}
        </div>
      )}
      <Q t="Muallif" izoh="Material ostida saytda ko‘rinadi."><input value={m.authorName} maxLength={CHEK.authorName} onChange={(e) => o('authorName')(e.target.value)} /></Q>
      {tasdiq && (
        <fieldset className="mt-t">
          <legend>Tasdiqlang</legend>
          {([['togri', 'Ma’lumot, ism va raqamlar to‘g‘ri, tekshirilgan'], ['huquq', 'Rasm va videodan foydalanishga huquqimiz bor'], ['rozi', 'Tasvirdagi shaxslar saytda chiqishiga rozi'], ['voyaga', 'Tasvirda 18 yoshga to‘lmaganlar bor (ota-onasining yozma roziligi olingan)']] as const).map(([k, t]) => (
            <label key={k}><input type="checkbox" checked={m[k]} onChange={(e) => o(k)(e.target.checked)} /><span>{t}</span></label>
          ))}
        </fieldset>
      )}
    </div>
  )
}

export function Royxat({ tur, m }: { tur: Tur; m: Mazmun }) {
  return (
    <ul className="mt-ch">
      {tekshiruv(tur, m).map((t) => <li key={t.t} className={t.ok ? 'is-ha' : t.shart ? 'is-yoq' : 'is-maslahat'}><span aria-hidden="true">{t.ok ? '✓' : '!'}</span>{t.t}{!t.ok && !t.shart && ' (maslahat)'}</li>)}
    </ul>
  )
}

/** Saytda qanday ko‘rinishi: sarlavha, rasm va matn */
export function Korinish({ tur, m, org }: { tur: Tur; m: Mazmun; org: string }) {
  return (
    <article className="mt-kor">
      <h2>{m.title || 'Sarlavha'}</h2>
      {m.excerpt && <p className="mt-lid">{m.excerpt}</p>}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {m.photos[0] && <figure><img src={`/api/material/rasm/${m.photos[0].id}?katta`} alt={m.photos[0].alt} /><figcaption>{m.photos[0].alt}</figcaption></figure>}
      {tur === 'video' && m.video && <p>{m.video}</p>}
      {m.body.split(/\n{2,}/).filter(Boolean).map((b, i) => (/^#{1,3}\s/.test(b) ? <h3 key={i}>{b.replace(/^#+\s*/, '')}</h3> : <p key={i}>{b.replace(/^[-–] /gm, '• ')}</p>))}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {m.photos.length > 1 && <div className="mt-kr">{m.photos.slice(1).map((p) => <img key={p.id} src={`/api/material/rasm/${p.id}`} alt={p.alt} />)}</div>}
      <p className="mt-imzo">{m.authorName}<br />{org}</p>
    </article>
  )
}
