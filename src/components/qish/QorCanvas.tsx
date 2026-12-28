'use client'

import { useEffect, useRef } from 'react'
import { masofa, matnJoylari, type Joy } from './matnlar'

/** yozuvdan shu masofagacha (px) qor umuman chizilmaydi; undan keyin OCHILISH davomida asta paydo bo‘ladi */
const CHET = 16
const OCHILISH = 26

/** Qor: uch qatlamli chuqurlik, yumshoq uchqunlar va olti qirrali kristallar. */
type Sozlama = { soni: number; kristall: number; tezlik: number }
type Parcha = { x: number; y: number; z: number; r: number; f: number; a: number; va: number; s: HTMLCanvasElement }

function sprite(chiz: (c: CanvasRenderingContext2D) => void) {
  const k = document.createElement('canvas')
  k.width = k.height = 96
  const c = k.getContext('2d')
  if (c) {
    c.translate(48, 48)
    chiz(c)
  }
  return k
}

/** yumshoq qor donasi: oq o‘zak, havorang soya — krem fonda ham ko‘rinadi */
const yumshoq = () =>
  sprite((c) => {
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 44)
    g.addColorStop(0, 'rgba(222,237,253,1)')
    g.addColorStop(0.35, 'rgba(206,227,250,.92)')
    g.addColorStop(0.7, 'rgba(188,215,246,.38)')
    g.addColorStop(1, 'rgba(180,210,245,0)')
    c.fillStyle = g
    c.beginPath()
    c.arc(0, 0, 44, 0, 7)
    c.fill()
  })

const kristall = (tur: number) =>
  sprite((c) => {
    c.lineCap = 'round'
    for (const [rang, w] of [['#8DB9E8', 5.5], ['#ffffff', 2.2]] as const) {
      c.strokeStyle = rang
      c.lineWidth = w
      for (let i = 0; i < 6; i++) {
        c.save()
        c.rotate((i * Math.PI) / 3)
        c.beginPath()
        c.moveTo(0, 0)
        c.lineTo(0, -42)
        for (const [y, l] of tur ? [[-14, 9], [-25, 13], [-35, 7]] : [[-20, 13], [-32, 9]]) {
          c.moveTo(-l, y - l * 0.7)
          c.lineTo(0, y)
          c.lineTo(l, y - l * 0.7)
        }
        c.stroke()
        c.restore()
      }
    }
  })

export function QorCanvas({ soni, kristall: ulush, tezlik }: Sozlama) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const el = ref.current
    const c = el?.getContext('2d')
    if (!el || !c) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    if (document.documentElement.hasAttribute('data-lite')) return
    const dona = yumshoq()
    const kr = [kristall(0), kristall(1)]
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    let w = 0
    let h = 0
    let raf = 0
    let oldin = 0
    let vaqt = 0
    let joylar: Joy[] = []
    let joyY = 0
    let olingan = -1e9
    let oraliq = 100
    let parchalar: Parcha[] = []
    const yangi = (): Parcha => {
      const z = Math.random() ** 1.5
      const k = Math.random() < ulush
      return {
        x: Math.random() * w,
        y: Math.random() * h,
        z,
        r: k ? 6 + z * 10 : 3 + z * 9,
        f: Math.random() * 6.28,
        a: Math.random() * 6.28,
        va: (Math.random() - 0.5) * 0.9,
        s: k ? kr[Math.random() < 0.5 ? 0 : 1] : dona,
      }
    }
    const olcha = () => {
      w = window.innerWidth
      h = window.innerHeight
      el.width = w * dpr
      el.height = h * dpr
      const n = Math.round(soni * Math.min(1, Math.max(0.35, w / 1440)))
      parchalar = Array.from({ length: n }, yangi)
    }
    const kadr = (t: number) => {
      raf = requestAnimationFrame(kadr)
      // telefonda 30 kadr/s yetarli — batareya va protsessor tejaladi
      if (w <= 760 && t - oldin < 30) return
      const dt = Math.min(0.05, (t - oldin) / 1000)
      oldin = t
      vaqt += dt
      c.setTransform(dpr, 0, 0, dpr, 0, 0)
      c.clearRect(0, 0, w, h)
      const y0 = window.scrollY
      if (t - olingan > oraliq || Math.abs(y0 - joyY) > 250) {
        const b = performance.now()
        joylar = matnJoylari()
        // surilayotgan yozuvlar ham kuzatiladi: tez qurilmada tez-tez, sekinida kamroq o‘lchanadi (yuklama ~4 %)
        oraliq = Math.min(250, Math.max(32, (performance.now() - b) * 25))
        joyY = y0
        olingan = t
      }
      const siljish = y0 - joyY
      const shamol = Math.sin(vaqt * 0.23) * 16 + 8
      for (const p of parchalar) {
        p.y += (20 + p.z * 58) * tezlik * dt
        p.x += (shamol * (0.35 + p.z) + Math.sin(vaqt * 0.9 + p.f) * 13) * dt
        p.a += p.va * dt
        if (p.y > h + 20) {
          p.y = -20
          p.x = Math.random() * w
        }
        if (p.x > w + 20) p.x = -20
        if (p.x < -20) p.x = w + 20
        const d = masofa(p.x, p.y + siljish, joylar, p.r + CHET + OCHILISH) - p.r - CHET
        if (d <= 0) continue
        c.save()
        c.globalAlpha = (0.55 + p.z * 0.45) * Math.min(1, d / OCHILISH)
        c.translate(p.x, p.y)
        c.rotate(p.a)
        c.drawImage(p.s, -p.r, -p.r, p.r * 2, p.r * 2)
        c.restore()
      }
    }
    const holat = () => {
      cancelAnimationFrame(raf)
      if (document.visibilityState === 'visible') {
        oldin = performance.now()
        raf = requestAnimationFrame(kadr)
      }
    }
    olcha()
    holat()
    window.addEventListener('resize', olcha)
    document.addEventListener('visibilitychange', holat)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', olcha)
      document.removeEventListener('visibilitychange', holat)
    }
  }, [soni, ulush, tezlik])
  return <canvas ref={ref} className="qish-qor" aria-hidden="true" />
}
