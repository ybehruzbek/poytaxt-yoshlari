'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'

import { More } from '@/components/site/MoreBtn'

import { type Shaxs, SOHA, type Soha } from './data'
import { Portret } from './Portret'
import { Tarmoqlar } from './Tarmoqlar'

type Filtr = 'all' | 'rais' | Soha
const mos = (x: Shaxs, f: Filtr) => f === 'all' || (f === 'rais' ? !!x.rais : x.soha === f)
const low = (s: string) => s.toLocaleLowerCase('uz')

/** Soha bo'yicha saralash va qidiruv bilan kartalar; kartaning markazi — yetakchilikdan bugungi lavozimgacha yo'l */
export function Royxat({ items, base }: { items: Shaxs[]; base: string }) {
  const [soha, setSoha] = useState<Filtr>('all')
  const [q, setQ] = useState('')
  const list = useMemo(() => {
    const s = low(q.trim())
    return items.filter(
      (x) => mos(x, soha) && (!s || low(`${x.name} ${x.otm} ${x.hozir}`).includes(s)),
    )
  }, [items, soha, q])

  return (
    <>
      <div className="bt-tools">
        <div className="chips" role="group" aria-label="Soha">
          {(['all', 'rais', ...Object.keys(SOHA)] as Filtr[])
            .filter((k) => items.some((x) => mos(x, k)))
            .map((k) => (
              <button key={k} type="button" aria-pressed={soha === k} onClick={() => setSoha(k)}>
                {k === 'all' ? 'Barchasi' : k === 'rais' ? 'Shahar Kengashi raislari' : SOHA[k]}
                <span>{items.filter((x) => mos(x, k)).length}</span>
              </button>
            ))}
        </div>
        <label className="bt-search">
          <span className="sr-only">Qidiruv</span>
          <svg className="bt-search-ic" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-4-4" />
          </svg>
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Qidiruv: F.I.Sh., OTT yoki lavozim"
          />
        </label>
      </div>

      <div className="ym-grid">
        {list.map((x) => (
          <article key={x.slug} className="ym-card">
            <Portret soha={x.soha} ayol={x.ayol} img={x.img} name={x.name} />
            <h2 className="ym-name">
              {/* havola butun kartani qoplaydi (::after), tarmoq ikonkalari uning ustida turadi */}
              <Link href={`${base}/${x.slug}`}>{x.name}</Link>
            </h2>
            <ol className="ym-mini">
              <li>
                <b>{x.bosh?.t ?? `Yoshlar yetakchisi, ${x.davr}`}</b>
                <span>{x.bosh?.d ?? x.otm}</span>
              </li>
              <li>
                <b>{x.hozir}</b>
                <span>{x.hozirIzoh ?? 'Hozirgi faoliyati'}</span>
              </li>
            </ol>
            <div className="ym-past">
              <Tarmoqlar name={x.name} t={x.tarmoq} />
              <span className="more-btn" aria-hidden="true">
                <More />
              </span>
            </div>
          </article>
        ))}
      </div>
      {!list.length && <p className="bt-empty">Qidiruv bo‘yicha natija topilmadi.</p>}
    </>
  )
}
