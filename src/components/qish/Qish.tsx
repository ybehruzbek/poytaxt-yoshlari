'use client'

import { useEffect, useState, useSyncExternalStore, type CSSProperties } from 'react'
import { QorCanvas } from './QorCanvas'

/**
 * Yangi yil bezagi: burchaklarda archa shoxlari va sharchalar, tepada chiroqlar, sahifa bo‘ylab qor.
 * Muddatini <head> dagi QISH skripti belgilaydi (lib/inline-scripts.ts): u <html data-qish> qo‘ysagina
 * bezak chiziladi, muddat tugagach hech narsa yuklanmaydi.
 */
const CHIROQ = ['#FFD25A', '#FF854B', '#89C0FF', '#43A574', '#FF939A']

function Rasm({ src, className, style, kichik }: { src: string; className: string; style?: CSSProperties; kichik?: boolean }) {
  // kichik tayyor webp bezak — next/image optimallashtirishi kerak emas
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/img/qish/${src}.webp`} {...(kichik && { srcSet: `/img/qish/${src}-300.webp 300w, /img/qish/${src}-480.webp 480w, /img/qish/${src}.webp 900w`, sizes: '(max-width: 640px) 150px, min(29vw, 440px)' })} alt="" className={className} style={style} draggable={false} decoding="async" />
}

/** chiroqlar shodasi: 240px li yoylar takrorlanadi, lampalar navbat bilan yonadi */
function Shoda() {
  return (
    <div className="qish-shoda">
      {Array.from({ length: 12 }, (_, s) => (
        <svg key={s} viewBox="0 0 240 70" width="240" height="70">
          <path d="M0 4 Q120 58 240 4" fill="none" stroke="#3d5a45" strokeWidth="2.2" />
          {[0.08, 0.25, 0.42, 0.58, 0.75, 0.92].map((t, i) => {
            const n = s * 6 + i
            return (
              <g key={i} transform={`translate(${240 * t} ${4 + 108 * t * (1 - t)}) rotate(${(t - 0.5) * -16})`}>
                <g className="qish-lampa" style={{ color: CHIROQ[n % 5], animationDelay: `${-(n % 7) * 0.43}s` }}>
                  <circle cy="13" r="13" fill="currentColor" opacity=".28" />
                  <path d="M0 4C5 8 6 13 4.4 17 3 20.5-3 20.5-4.4 17-6 13-5 8 0 4Z" fill="currentColor" />
                  <ellipse cx="-1.6" cy="12" rx="1.3" ry="2.8" fill="#fff" opacity=".85" />
                </g>
                <rect x="-2.6" y="-1" width="5.2" height="6" rx="1.5" fill="#3d5a45" />
              </g>
            )
          })}
        </svg>
      ))}
    </div>
  )
}

// rang, chetdan, tepadan (burchak kengligiga nisbatan), kenglik %, tebranish kechikishi
const SHAR: [string, string, string, number, number][] = [
  ['sabzi', '7%', '44%', 15, 0],
  ['oltin', '27%', '26%', 17, -1.4],
  ['moviy', '51%', '15%', 11, -2.6],
  ['yashil', '19%', '53%', 10, -0.8],
]

function Burchak({ tomon }: { tomon: 'chap' | 'ong' }) {
  const ong = tomon === 'ong'
  return (
    <div className={`qish-burchak ${tomon}`}>
      <Rasm src={ong ? 'shox-2' : 'shox-1'} className="qish-shox" kichik />
      {SHAR.map(([rang, x, y, k, d]) => (
        <Rasm
          key={rang}
          src={`shar-${ong && rang === 'yashil' ? 'jigar' : rang}`}
          className="qish-shar"
          style={{ [ong ? 'right' : 'left']: x, top: y, width: `${k}%`, animationDelay: `${d}s` }}
        />
      ))}
    </div>
  )
}

const obuna = () => () => {}

export function Qish() {
  const faol = useSyncExternalStore(
    obuna,
    () => document.documentElement.hasAttribute('data-qish'),
    () => false,
  )
  // qor sahifa yuklanib bo‘lgach boshlanadi — birinchi ko‘rinishni sekinlashtirmaydi
  const [qor, setQor] = useState(false)
  useEffect(() => {
    if (!faol) return
    const id = setTimeout(() => setQor(true), 900)
    return () => clearTimeout(id)
  }, [faol])
  if (!faol) return null
  return (
    <>
      <div className="qish-bezak" aria-hidden="true">
        <Shoda />
        <Burchak tomon="chap" />
        <Burchak tomon="ong" />
      </div>
      {qor && <QorCanvas soni={95} kristall={0.35} tezlik={1} />}
    </>
  )
}
