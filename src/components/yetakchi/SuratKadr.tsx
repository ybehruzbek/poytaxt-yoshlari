'use client'
/* eslint-disable @next/next/no-img-element -- suratlar o‘z yo‘limizdan yoki brauzer xotirasidan */

import { useRouter } from 'next/navigation'
import { type CSSProperties, useEffect, useRef, useState, useTransition } from 'react'

import { sahifadaSurat, sahifaSuratiQaytar } from '@/app/(yetakchi)/amallar'
import { NET_ERR, safeCall } from '@/lib/net'

const [EN, BOY] = [900, 1200]
type Rasm = { src: string; w: number; h: number }
type Kadr = { x: number; y: number; z: number }

/** Kadr markazi (0–1) va yaqinlashtirish: surat 3×4 oynani doim to‘liq to‘ldirib turadi */
function chegarala(r: Rasm, k: Kadr): Kadr & { w: number; h: number } {
  const z = Math.min(4, Math.max(1, k.z))
  const olcham = Math.max(EN / r.w, BOY / r.h) * z
  const [w, h] = [EN / olcham / r.w, BOY / olcham / r.h] // oynaning suratdagi ulushi
  return { z, w, h, x: Math.min(1 - w / 2, Math.max(w / 2, k.x)), y: Math.min(1 - h / 2, Math.max(h / 2, k.y)) }
}

/** Sahifadagi bitta odam: suratni tanlash, surib va kattalashtirib kadrlash, saqlash, avvalgi suratga qaytarish */
export function SuratKadr({ id, ism, nom, src, almashgan, rang }: { id: number; ism: string; nom: string; src: string; almashgan: boolean; rang?: string }) {
  const router = useRouter()
  const [rasm, setRasm] = useState<Rasm | null>(null)
  const [kadr, setKadr] = useState<Kadr>({ x: 0.5, y: 0.5, z: 1 })
  const [xabar, setXabar] = useState<{ t: string; ok: boolean } | null>(null)
  const [pending, start] = useTransition()
  const oyna = useRef<HTMLDivElement>(null)
  const img = useRef<HTMLImageElement>(null)
  const barmoq = useRef(new Map<number, { x: number; y: number }>())
  useEffect(() => () => void (rasm && URL.revokeObjectURL(rasm.src)), [rasm])

  const tanla = (f?: File) => {
    if (!f) return
    setXabar(null)
    const u = URL.createObjectURL(f)
    const i = new Image()
    i.onload = () => {
      if (Math.min(i.naturalWidth, i.naturalHeight) < 300) {
        URL.revokeObjectURL(u)
        return setXabar({ ok: false, t: 'Surat juda kichik: tomonlari kamida 300 piksel bo‘lsin.' })
      }
      setKadr({ x: 0.5, y: 0.4, z: 1 })
      setRasm({ src: u, w: i.naturalWidth, h: i.naturalHeight })
    }
    i.onerror = () => {
      URL.revokeObjectURL(u)
      setXabar({ ok: false, t: 'Bu fayl ochilmadi. JPG, PNG yoki WEBP surat tanlang.' })
    }
    i.src = u
  }
  const bajar = (f: () => Promise<{ ok: boolean; message: string }>) =>
    start(async () => {
      const r = await safeCall(f, { ok: false, message: NET_ERR })
      setXabar({ ok: r.ok, t: r.message })
      if (!r.ok) return
      setRasm(null)
      router.refresh()
    })
  const k = rasm && chegarala(rasm, kadr)
  const saqla = () =>
    bajar(async () => {
      const c = document.createElement('canvas')
      ;[c.width, c.height] = [EN, BOY]
      const g = c.getContext('2d')
      if (!g || !rasm || !k || !img.current) return { ok: false, message: 'Surat tayyorlanmadi. Qayta tanlang.' }
      g.fillStyle = '#fff'
      g.fillRect(0, 0, EN, BOY)
      g.drawImage(img.current, (k.x - k.w / 2) * rasm.w, (k.y - k.h / 2) * rasm.h, k.w * rasm.w, k.h * rasm.h, 0, 0, EN, BOY)
      const b = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.92))
      if (!b) return { ok: false, message: 'Surat tayyorlanmadi. Qayta tanlang.' }
      const fd = new FormData()
      fd.set('surat', new File([b], 'surat.jpg', { type: 'image/jpeg' }))
      return sahifadaSurat(id, fd)
    })
  // bitta barmoq yoki sichqoncha suradi, ikki barmoq yaqinlashtiradi
  const surish = (e: React.PointerEvent) => {
    const b = barmoq.current
    const eski = b.get(e.pointerId)
    if (!rasm || !eski || !oyna.current) return
    const boshqa = [...b.entries()].find(([i]) => i !== e.pointerId)?.[1]
    const yangi = { x: e.clientX, y: e.clientY }
    b.set(e.pointerId, yangi)
    const { width, height } = oyna.current.getBoundingClientRect()
    setKadr((o) => {
      const c = chegarala(rasm, o)
      if (boshqa) return { ...c, z: (c.z * Math.hypot(yangi.x - boshqa.x, yangi.y - boshqa.y)) / Math.max(1, Math.hypot(eski.x - boshqa.x, eski.y - boshqa.y)) }
      return { z: c.z, x: c.x - ((yangi.x - eski.x) / width) * c.w, y: c.y - ((yangi.y - eski.y) / height) * c.h }
    })
  }
  const qoy = (e: React.PointerEvent) => barmoq.current.delete(e.pointerId)
  const tugma = (dx: number, dy: number, dz = 0) => rasm && setKadr((o) => { const c = chegarala(rasm, o); return { x: c.x + dx * c.w, y: c.y + dy * c.h, z: c.z + dz } })

  return (
    <article className="yk-k yk-sk" style={rang ? ({ '--r': rang } as CSSProperties) : undefined}>
      <div
        ref={oyna}
        className={rasm ? 'yk-sk-r is-kadr' : 'yk-sk-r'}
        {...(rasm && {
          tabIndex: 0,
          role: 'group',
          'aria-label': 'Kadrni surish: strelkalar, kattalashtirish: + va −',
          onPointerDown: (e: React.PointerEvent) => (e.currentTarget.setPointerCapture(e.pointerId), barmoq.current.set(e.pointerId, { x: e.clientX, y: e.clientY })),
          onPointerMove: surish,
          onPointerUp: qoy,
          onPointerCancel: qoy,
          onKeyDown: (e: React.KeyboardEvent) => {
            const s = { ArrowLeft: [-0.04, 0], ArrowRight: [0.04, 0], ArrowUp: [0, -0.04], ArrowDown: [0, 0.04], '+': [0, 0, 0.1], '=': [0, 0, 0.1], '-': [0, 0, -0.1] }[e.key]
            if (s) (e.preventDefault(), tugma(s[0], s[1], s[2]))
          },
        })}
      >
        {rasm && k ? (
          <img ref={img} src={rasm.src} alt="Tanlangan surat" draggable={false} style={{ width: `${100 / k.w}%`, height: `${100 / k.h}%`, left: `${-(k.x - k.w / 2) * (100 / k.w)}%`, top: `${-(k.y - k.h / 2) * (100 / k.h)}%` }} />
        ) : src ? (
          <img src={src} alt={ism} loading="lazy" />
        ) : (
          <span>Surat yo‘q</span>
        )}
      </div>
      <div className="yk-sk-m">
        <h3>{ism}</h3>
        <p>{nom}</p>
        {rasm && k ? (
          <>
            <label className="yk-sk-z">
              <span>Kattalashtirish</span>
              <input type="range" min={1} max={4} step={0.01} value={k.z} onChange={(e) => setKadr({ x: k.x, y: k.y, z: Number(e.target.value) })} />
            </label>
            <small>Suratni surib, kerakli joyini tanlang.</small>
            <div className="yk-tugmalar">
              <button type="button" className="yk-t is-kich" disabled={pending} onClick={saqla}>{pending ? 'Saqlanmoqda…' : 'Saytga qo‘yish'}</button>
              <button type="button" className="yk-t is-oq is-kich" disabled={pending} onClick={() => setRasm(null)}>Bekor qilish</button>
            </div>
          </>
        ) : (
          <div className="yk-tugmalar">
            <label className="yk-t is-kich">
              Suratni almashtirish
              <input type="file" accept="image/jpeg,image/png,image/webp" disabled={pending} onChange={(e) => (tanla(e.target.files?.[0]), (e.target.value = ''))} />
            </label>
            {almashgan && <button type="button" className="yk-t is-oq is-kich" disabled={pending} onClick={() => bajar(() => sahifaSuratiQaytar(id))}>Rasmiy suratga qaytarish</button>}
          </div>
        )}
        {xabar && <p className={xabar.ok ? 'yk-ok' : 'yk-xato'} role={xabar.ok ? 'status' : 'alert'}>{xabar.t}</p>}
      </div>
    </article>
  )
}
