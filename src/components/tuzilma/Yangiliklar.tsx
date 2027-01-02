'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import { yangilikOchir, yangilikYoz } from '@/app/(frontend)/actions/tuzilma'
import { tuzilmaYangiligi } from '@/app/(yetakchi)/tuzilma-amallar'
import { NET_ERR, safeCall } from '@/lib/net'

import { suratKichrayt } from './rasm'

type R = { ok: boolean; message: string; errors?: Record<string, string> }
/** Rahbar yangilik yozadi: sarlavha, matn, sana va 1–4 ta surat */
export function YangilikShakli({ id, bugun }: { id: number; bugun: string }) {
  const router = useRouter()
  const [x, setX] = useState<R | null>(null)
  const [surat, setSurat] = useState<{ f: File; url: string }[]>([])
  const [kalit, setKalit] = useState(0)
  const [pending, start] = useTransition()
  const e = x?.errors ?? {}
  const xatosi = (n: string) => (e[n] ? <em className="az-err" role="alert">{e[n]}</em> : null)
  return (
    <form
      key={kalit}
      method="post"
      className="az-form is-uzun tz-form"
      noValidate
      onSubmit={(ev) => {
        ev.preventDefault()
        const fd = new FormData(ev.currentTarget)
        for (const s of surat) fd.append('surat', s.f)
        start(async () => {
          const r = await safeCall(() => yangilikYoz(fd), { ok: false, message: NET_ERR } as R, fd)
          setX(r)
          if (!r.ok) return
          surat.forEach((s) => URL.revokeObjectURL(s.url))
          setSurat([])
          setKalit((k) => k + 1)
          router.refresh()
        })
      }}
    >
      <input type="hidden" name="id" value={id} />
      <label className="az-field"><span>Sarlavhasi</span><input name="title" maxLength={140} placeholder="Shahar debat turnirida 2-o‘rinni oldik" aria-invalid={!!e.title || undefined} />{xatosi('title')}</label>
      <label className="az-field"><span>Nima bo‘ldi</span><textarea name="text" rows={5} maxLength={3000} aria-invalid={!!e.text || undefined} />{xatosi('text')}</label>
      <div className="az-row">
        <label className="az-field"><span>Qachon bo‘lgan</span><input name="day" type="date" max={bugun} defaultValue={bugun} aria-invalid={!!e.day || undefined} />{xatosi('day')}</label>
        <label className="az-field"><span>Havola (ixtiyoriy)</span><input name="link" maxLength={300} placeholder="t.me/ochiqfikr/25" aria-invalid={!!e.link || undefined} />{xatosi('link')}</label>
      </div>
      <div className="az-field">
        <span>Suratlar (1–4 ta)</span>
        {surat.length > 0 && (
          <ul className="tz-suratlar">
            {surat.map((s) => (
              <li key={s.url}>
                {/* eslint-disable-next-line @next/next/no-img-element -- brauzerdagi rasm */}
                <img src={s.url} alt="" />
                <button type="button" aria-label="Suratni olib tashlash" onClick={() => (URL.revokeObjectURL(s.url), setSurat(surat.filter((q) => q !== s)))}>×</button>
              </li>
            ))}
          </ul>
        )}
        {surat.length < 4 && (
          <label className="yk-t is-oq is-kich tz-tanla">
            Surat qo‘shish
            <input
              type="file"
              multiple
              accept="image/png,image/jpeg,image/webp"
              onChange={(ev) => {
                const l = [...(ev.target.files ?? [])].slice(0, 4 - surat.length)
                ev.target.value = ''
                void Promise.all(l.map((f) => suratKichrayt(f).catch(() => null))).then((t) => setSurat((s) => [...s, ...t.filter((f): f is File => !!f).map((f) => ({ f, url: URL.createObjectURL(f) }))].slice(0, 4)))
              }}
            />
          </label>
        )}
        {xatosi('surat')}
      </div>
      {x && <p className={x.ok ? 'az-korinish' : 'az-msg'} role={x.ok ? 'status' : 'alert'}>{x.message}</p>}
      <button type="submit" className="btn btn-primary" disabled={pending}>{pending ? 'Yuborilmoqda…' : 'Yangilikni yuborish'}</button>
    </form>
  )
}

export function YangilikOchirish({ id }: { id: number }) {
  const router = useRouter()
  const [sora, setSora] = useState(false)
  const [x, setX] = useState('')
  const [pending, start] = useTransition()
  return sora ? (
    <div className="yk-amal">
      <span>{x || 'Yangilik o‘chirilsinmi?'}</span>
      <button type="button" className="yk-t is-kich" disabled={pending} onClick={() => start(async () => { const r = await safeCall(() => yangilikOchir(id), { ok: false, message: NET_ERR }); if (r.ok) router.refresh(); else setX(r.message) })}>Ha</button>
      <button type="button" className="yk-t is-oq is-kich" onClick={() => setSora(false)}>Yo‘q</button>
    </div>
  ) : <button type="button" className="yk-t is-oq is-kich" onClick={() => setSora(true)}>O‘chirish</button>
}

/** Yetakchi yoki Kengash qarori: saytda chiqsinmi. `amal` berilmasa, yetakchi amali ishlaydi */
export function YangilikQarori({ id, chiqqan, amal = tuzilmaYangiligi, panel }: { id: number; chiqqan?: boolean; amal?: (id: number, ha: boolean, sabab: string) => Promise<R>; panel?: boolean }) {
  const router = useRouter()
  const [ochiq, setOchiq] = useState(false)
  const [sabab, setSabab] = useState('')
  const [x, setX] = useState<R | null>(null)
  const [pending, start] = useTransition()
  const [t, oq] = panel ? ['btn btn-sm btn-primary', 'btn btn-sm btn-ghost'] : ['yk-t is-kich', 'yk-t is-oq is-kich']
  const bajar = (ha: boolean) => start(async () => { const r = await safeCall(() => amal(id, ha, sabab), { ok: false, message: NET_ERR } as R); setX(r); if (r.ok) router.refresh() })
  return (
    <div className="tz-sabab">
      {ochiq && <textarea className={panel ? 'inp' : undefined} rows={2} maxLength={300} value={sabab} aria-label="Sababi" placeholder="Sababi (rahbarga yuboriladi)" onChange={(e) => setSabab(e.target.value)} />}
      {x && <p className={x.ok ? 'yk-ok' : 'yk-xato'} role={x.ok ? 'status' : 'alert'}>{x.message}</p>}
      <div className="tz-tugma">
        {ochiq ? (
          <>
            <button type="button" className={t} disabled={pending} onClick={() => bajar(false)}>{chiqqan ? 'Saytdan olib tashlash' : 'Chiqarmaslik'}</button>
            <button type="button" className={oq} onClick={() => setOchiq(false)}>Bekor qilish</button>
          </>
        ) : (
          <>
            {!chiqqan && <button type="button" className={t} disabled={pending} onClick={() => bajar(true)}>Saytda chiqsin</button>}
            <button type="button" className={oq} onClick={() => setOchiq(true)}>{chiqqan ? 'Saytdan olib tashlash' : 'Chiqarmaslik'}</button>
          </>
        )}
      </div>
    </div>
  )
}
