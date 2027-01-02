'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import { suratlarKorildi, suratQaytar } from '@/lib/boshqaruv/surat-actions'
import type { SuratQatori } from '@/lib/boshqaruv/suratlar'
import { SURAT_SABABI, type SuratSababi, suratSabablari } from '@/lib/guvohnoma/surat-sabab'

import { xato } from './amal'

const rasm = (x: SuratQatori) => `/api/xodim/guvohnoma/${x.tur}/${x.id}/surat-katta.webp?s=${x.surat}`
const YOZUV = { azo: 'azolik', volontyor: 'volontyorlik', rahbar: 'yetakchilar' } as const
const yozuvi = (x: SuratQatori) => `/boshqaruv/kiruvchi/${YOZUV[x.tur]}?holat=all&id=${x.id}`

/** Sabab tanlanadi, so‘ng mos kelmagan suratlar bosiladi. Belgilanmaganlari tasdiqlashda mos deb yoziladi */
export function SuratTekshiruvi({ l, rahbar, jami }: { l: SuratQatori[]; rahbar: boolean; jami: number }) {
  const router = useRouter()
  const sabablar = suratSabablari(rahbar)
  const [sabab, setSabab] = useState<SuratSababi>(sabablar[0].v)
  const [belgi, setBelgi] = useState<Record<number, SuratSababi>>({})
  const [sora, setSora] = useState(false)
  const [x, setX] = useState<{ ok: boolean; message: string } | null>(null)
  const [pending, start] = useTransition()
  const rad = l.filter((a) => belgi[a.surat]).length
  const bos = (s: number) => (setSora(false), setBelgi((o) => {
    const { [s]: eski, ...q } = o
    return eski === sabab ? q : { ...q, [s]: sabab }
  }))
  const yakunla = () =>
    start(async () => {
      const r = await suratlarKorildi(l.map((a) => ({ surat: a.surat, sabab: belgi[a.surat] }))).catch(xato)
      setX(r)
      setSora(false)
      setBelgi({})
      router.refresh()
    })
  const javob = x && <p role="status" className={x.ok ? 'srt__ok' : 'srt__xato'}>{x.message}</p>
  if (!l.length) return <div className="card srt__k">{javob}<p><b>Hamma surat ko‘rib chiqilgan.</b></p><p>Yangi surat yuklansa, shu yerda chiqadi.</p></div>
  return (
    <>
      <div className="card srt__k">
        <p><b>1.</b> Sababni tanlang. <b>2.</b> Shu sababga ko‘ra mos kelmagan suratlarni bosing. <b>3.</b> Pastdagi tugma bilan yakunlang: bosilmaganlari mos deb yoziladi.</p>
        <div className="srt__s" role="radiogroup" aria-label="Mos emaslik sababi">
          {sabablar.map((s) => <button key={s.v} type="button" role="radio" aria-checked={s.v === sabab} className={`btn btn-sm ${s.v === sabab ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setSabab(s.v)}>{s.t}</button>)}
        </div>
        {javob}
      </div>
      <ul className="srt__l">
        {l.map((a) => {
          const b = belgi[a.surat]
          return (
            <li key={a.surat} className={b ? 'is-rad' : undefined}>
              <button type="button" aria-pressed={!!b} disabled={pending} onClick={() => bos(a.surat)}>
                {/* eslint-disable-next-line @next/next/no-img-element -- maxfiy fayl, faqat xodim sessiyasi bilan ochiladi */}
                <img src={rasm(a)} alt={a.ism} width={240} height={320} loading="lazy" />
                {b && <span>{SURAT_SABABI.find((s) => s.v === b)!.t}</span>}
              </button>
              <Link href={yozuvi(a)} prefetch={false}>{a.ism}</Link>
              <small>{a.raqam}</small>
            </li>
          )
        })}
      </ul>
      <div className="srt__p">
        {sora ? (
          <>
            <p>{rad} ta surat olib tashlanib, egalariga sababi yuborilsinmi? Qolgan {l.length - rad} tasi mos deb yoziladi.</p>
            <button type="button" className="btn btn-red" disabled={pending} onClick={yakunla}>{pending ? 'Bajarilmoqda…' : 'Ha, olib tashlansin'}</button>
            <button type="button" className="btn btn-ghost" disabled={pending} onClick={() => setSora(false)}>Yo‘q</button>
          </>
        ) : (
          <>
            <p>{l.length} ta surat: {l.length - rad} tasi mos{rad > 0 && `, ${rad} tasi olib tashlanadi`}{jami > l.length && `. Navbatda yana ${jami - l.length} ta`}</p>
            <button type="button" className="btn btn-primary" disabled={pending} onClick={() => (rad ? setSora(true) : yakunla())}>{pending ? 'Bajarilmoqda…' : rad ? 'Yakunlash' : 'Hammasi mos'}</button>
          </>
        )}
      </div>
    </>
  )
}

/** Xato olib tashlangan suratni qaytarish */
export function OlinganSuratlar({ l, kun }: { l: SuratQatori[]; kun: number }) {
  const router = useRouter()
  const [sora, setSora] = useState('')
  const [x, setX] = useState<{ ok: boolean; message: string } | null>(null)
  const [pending, start] = useTransition()
  return (
    <div className="card srt__k">
      <p>Olib tashlangan va o‘rniga hali yangisi qo‘yilmagan suratlar. Surat {kun} kun saqlanadi, shu vaqt ichida uni qaytarish mumkin.</p>
      {x && <p role="status" className={x.ok ? 'srt__ok' : 'srt__xato'}>{x.message}</p>}
      {l.length === 0 && <p><b>Bunday surat yo‘q.</b></p>}
      <ul className="srt__o">
        {l.map((a) => (
          <li key={`${a.tur}${a.id}`}>
            {/* eslint-disable-next-line @next/next/no-img-element -- maxfiy fayl, faqat xodim sessiyasi bilan ochiladi */}
            <img src={`/api/xodim/guvohnoma/${a.tur}/${a.id}/surat.webp?olingan=${a.surat}`} alt="" width={72} height={96} loading="lazy" />
            <span><Link href={yozuvi(a)} prefetch={false}>{a.ism}</Link><small>{a.raqam}, {a.vaqt}</small><small>{a.sabab ? `Sababi: ${a.sabab}` : 'Sababi yozilmagan'}</small></span>
            {sora === a.tur + a.id ? (
              <span className="srt__t">
                <button type="button" className="btn btn-sm btn-primary" disabled={pending} onClick={() => start(async () => { setX(await suratQaytar(a.tur, a.id, a.surat).catch(xato)); setSora(''); router.refresh() })}>{pending ? 'Qaytarilmoqda…' : 'Ha, qaytarilsin'}</button>
                <button type="button" className="btn btn-sm btn-ghost" disabled={pending} onClick={() => setSora('')}>Yo‘q</button>
              </span>
            ) : (
              <span className="srt__t"><button type="button" className="btn btn-sm btn-ghost" onClick={() => setSora(a.tur + a.id)}>Qaytarish</button></span>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
