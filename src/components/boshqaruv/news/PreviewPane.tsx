'use client'

import { useEffect, useRef, useState } from 'react'

import { PREVIEW_MSG, PREVIEW_READY, type PreviewData } from '@/lib/korish'

import { Icon } from '../Icon'

type Device = 'pc' | 'tel'
const DEVICE_W: Record<Device, number> = { pc: 1280, tel: 390 }

/**
 * “Saytda ko‘rinishi” paneli: o'ng tomonda saytning haqiqiy yangilik sahifasi (iframe), shakldagi ma'lumot
 * yozilgan sari yangilanadi — hech narsa saqlanmaydi. Kompyuter (1280 px) ko'rinishi panel eniga kichraytiriladi.
 */
export function PreviewPane({ data, onClose }: { data: PreviewData; onClose: () => void }) {
  const frame = useRef<HTMLIFrameElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const [ready, setReady] = useState(false)
  const [device, setDevice] = useState<Device>('pc')
  const [boxW, setBoxW] = useState(0)

  // iframe tayyor bo'lganini bildiradi
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.origin === window.location.origin && e.data?.type === PREVIEW_READY && e.source === frame.current?.contentWindow) setReady(true)
    }
    window.addEventListener('message', on)
    return () => window.removeEventListener('message', on)
  }, [])

  // ma'lumot o'zgarsa — biroz kutib (har harfda emas) yuboriladi
  useEffect(() => {
    if (!ready) return
    const t = window.setTimeout(() => frame.current?.contentWindow?.postMessage({ type: PREVIEW_MSG, data }, window.location.origin), 250)
    return () => window.clearTimeout(t)
  }, [data, ready])

  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setBoxW(e.contentRect.width))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', h)
    document.body.classList.add('pv-open')
    return () => {
      window.removeEventListener('keydown', h)
      document.body.classList.remove('pv-open')
    }
  }, [onClose])

  const w = DEVICE_W[device]
  const scale = boxW ? Math.min(1, (boxW - 24) / w) : 1

  return (
    <aside className="pv" aria-label="Saytda ko‘rinishi">
      <div className="pv-bar">
        <b>Saytda ko‘rinishi</b>
        <div className="pv-dev" role="group" aria-label="Qurilma">
          <button type="button" className={device === 'pc' ? 'on' : undefined} aria-pressed={device === 'pc'} onClick={() => setDevice('pc')}>
            Kompyuter
          </button>
          <button type="button" className={device === 'tel' ? 'on' : undefined} aria-pressed={device === 'tel'} onClick={() => setDevice('tel')}>
            Telefon
          </button>
        </div>
        <button type="button" className="pv-x" title="Yopish (Esc)" aria-label="Ko‘rinishni yopish" onClick={onClose}>
          <Icon name="x" size={18} />
        </button>
      </div>
      <p className="pv-note">Hali saqlanmagan matn ham ko‘rinadi. Havolalar bu oynada bosilmaydi.</p>
      <div className="pv-box" ref={box}>
        <div className={`pv-dev-frame pv-${device}`} style={{ width: w * scale, height: `calc(100% - ${device === 'tel' ? 24 : 0}px)` }}>
          <iframe
            ref={frame}
            title="Yangilikning saytdagi ko‘rinishi"
            src="/uz/korish/yangilik"
            style={{ width: w, height: `${100 / scale}%`, transform: `scale(${scale})` }}
          />
        </div>
      </div>
    </aside>
  )
}
