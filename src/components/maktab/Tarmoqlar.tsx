import type { ReactNode } from 'react'

import { Icon } from '@/components/site/SocialIcon'

import { TARMOQ, type Tarmoq } from './data'

const IKONKA: Record<Tarmoq, ReactNode> = {
  ...Icon,
  linkedin: (
    <path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 9.75h4V21H3zM9.5 9.75h3.8v1.55h.05c.53-.95 1.83-1.95 3.77-1.95 4 0 4.75 2.5 4.75 5.8V21h-4v-5.2c0-1.25 0-2.85-1.75-2.85s-2.02 1.35-2.02 2.75V21h-4z" />
  ),
}

/** Kishining ijtimoiy tarmoqlari: tartibi hammada bir xil, havolasi yo'q tarmoq chiqmaydi */
export function Tarmoqlar({ name, t }: { name: string; t?: Partial<Record<Tarmoq, string>> }) {
  const bor = (Object.keys(TARMOQ) as Tarmoq[]).filter((k) => t?.[k])
  if (!bor.length) return null
  return (
    <ul className="ym-tarmoq" aria-label="Ijtimoiy tarmoqlari">
      {bor.map((k) => (
        <li key={k}>
          <a
            href={t?.[k]}
            target="_blank"
            rel="noopener noreferrer"
            title={TARMOQ[k]}
            aria-label={`${name}: ${TARMOQ[k]}`}
          >
            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              {IKONKA[k]}
            </svg>
          </a>
        </li>
      ))}
    </ul>
  )
}
