'use client'

import Link from 'next/link'

import { APPEAL_TYPE, kindBySlug } from '@/lib/boshqaruv/inbox-config'
import type { Band, SuhbatToliq } from '@/lib/boshqaruv/suhbat'
import { bugunSarlavha, soatDaqiqa } from '@/lib/boshqaruv/vaqt'
import { QADAM, TOMON } from '@/lib/yetakchi/ijro-matn'

import { Icon } from '../Icon'

type Xabar = Extract<Band, { k: 'x' }>
type Murojaat = Extract<Band, { k: 'm' }>
type Qadam = Extract<Band, { k: 'q' }>

function Fayl({ x }: { x: Xabar }) {
  if (!x.fayl) return null
  const src = `/api/suhbat/fayl/${x.id}`
  if (x.fayl.tur === 'rasm')
    return (
      <a href={src} target="_blank" rel="noopener noreferrer">
        {/* eslint-disable-next-line @next/next/no-img-element -- maxfiy fayl, faqat xodim sessiyasi bilan ochiladi */}
        <img src={src} alt={x.fayl.nom} loading="lazy" />
      </a>
    )
  if (x.fayl.tur === 'ovoz') return <audio controls preload="none" src={src} />
  if (x.fayl.tur === 'video') return <video controls preload="none" src={src} />
  return (
    <a className="sx__fayl" href={src}>
      <Icon name="file" size={20} />
      <span>{x.fayl.nom}</span>
    </a>
  )
}

const Vaqt = ({ v }: { v: string }) => <time dateTime={v}>{soatDaqiqa(v)}</time>
/** Xodimning ismi faqat panelda ko‘rinadi, odamga javob Kengash nomidan boradi */
const kengash = (by: string) => (by === 'Kengash' ? by : `Kengash, ${by}`)

function Puf({ x }: { x: Xabar }) {
  return (
    <div className={`sx__x is-${x.dir}`}>
      <div className="sx__puf">
        {x.dir === 'out' && <b>{x.by ? kengash(x.by) : x.tabrik ? 'Tabriknoma' : 'Bot, avtomatik'}</b>}
        <Fayl x={x} />
        {x.text && <p>{x.text}</p>}
        <Vaqt v={x.vaqt} />
      </div>
    </div>
  )
}

export const holatBelgisi = (v: string) => kindBySlug('appeals')!.statuses.find((s) => s.v === v)!

function Karta({ m, tanlangan }: { m: Murojaat; tanlangan: boolean }) {
  const h = holatBelgisi(m.holat)
  const t = APPEAL_TYPE[m.tur]
  return (
    <div className="sx__x is-in">
      <article id={`murojaat-${m.id}`} className={tanlangan ? 'sx__mur is-act' : 'sx__mur'} aria-label={`Murojaat № ${m.id}`}>
        <header>
          <b>№ {m.id}</b>
          <span className={`pill no-dot t-${t.tone}`}>{t.t}</span>
          <span className={`pill t-${h.tone}`}>{h.t}</span>
        </header>
        <p>{m.text}</p>
        {m.fayl && (
          <a className="sx__fayl" href={m.fayl.url} target="_blank" rel="noopener noreferrer">
            <Icon name="file" size={20} />
            <span>{m.fayl.nom}</span>
          </a>
        )}
        <small>Saytdagi shakl orqali, {soatDaqiqa(m.vaqt)}</small>
      </article>
    </div>
  )
}

/** Yetakchi va murojaatchi yozishmasi pufak bo‘lib, qolgan qadamlar bitta qator bo‘lib ko‘rinadi */
function Qadami({ q, telegramsiz }: { q: Qadam; telegramsiz: boolean }) {
  const fayl = q.fayl && (
    <a className="sx__fayl" href={`/api/ijro/qadam/${q.id}`} target="_blank" rel="noopener noreferrer">
      <Icon name="file" size={20} />
      <span>{q.fayl}</span>
    </a>
  )
  if (q.tur === 'xabar')
    return (
      <div className={`sx__x is-${q.tomon === 'murojaatchi' ? 'in' : 'out'}`}>
        <div className="sx__puf">
          <b>
            {q.tomon === 'kengash' ? kengash(q.kim || 'Kengash') : `${TOMON[q.tomon]}${q.tomon === 'yetakchi' && q.kim ? `, ${q.kim}` : ''}`}, № {q.murojaat}
          </b>
          {fayl}
          {q.text && <p>{q.text}</p>}
          {(q.xato || (telegramsiz && q.tomon === 'kengash')) && <small className="sx__xato">{telegramsiz ? 'Telegrami yo‘q: telefon yoki pochta orqali yetkaziladi' : 'Telegramga yetib bormadi'}</small>}
          <Vaqt v={q.vaqt} />
        </div>
      </div>
    )
  return (
    <div className="sx__qadam">
      <p>
        <b>{QADAM[q.tur]}</b>, № {q.murojaat} <Vaqt v={q.vaqt} />
      </p>
      {q.text && <p>{q.text}</p>}
      {fayl}
    </div>
  )
}

/** Botning ketma-ket avtomatik xabarlari bitta qatorga yig‘iladi, bosilsa ochiladi */
function Bot({ l }: { l: Xabar[] }) {
  const bosh = (l[0].text || l[0].fayl?.nom || 'Fayl').replace(/\s+/g, ' ').slice(0, 70)
  return (
    <details className="sx__bot">
      <summary>
        <Icon name="settings" size={15} />
        <span>{l.length > 1 ? `Bot ${l.length} ta avtomatik xabar yubordi` : `Bot: ${bosh}`}</span>
        <Icon name="chev" size={15} />
      </summary>
      {l.map((x) => (
        <Puf key={x.id} x={x} />
      ))}
    </details>
  )
}

const kun = (v: string) => bugunSarlavha(new Date(v))

/** Yozishma lentasi: odam nima yozdi, Kengash nima javob berdi, murojaati va ijrosi ketma-ket */
export function Lenta({ s, tanlangan }: { s: SuhbatToliq; tanlangan: number | null }) {
  const guruhlar: Band[][] = []
  for (const x of s.lenta) {
    const oldingi = guruhlar.at(-1)
    const bot = (y: Band) => y.k === 'x' && y.dir === 'out' && !y.by && !y.tabrik
    if (oldingi && bot(x) && bot(oldingi[0]) && kun(x.vaqt) === kun(oldingi[0].vaqt)) oldingi.push(x)
    else guruhlar.push([x])
  }
  if (!guruhlar.length)
    return (
      <div className="empty-state">
        <Icon name="chat" size={32} />
        <b>Hali yozishma yo‘q</b>
        <Link href={`/boshqaruv/shaxs/${s.suhbat.id}`} prefetch={false}>
          Shaxs kartasi
        </Link>
      </div>
    )
  return guruhlar.map((g, i) => {
    const x = g[0]
    const k = kun(x.vaqt)
    return (
      <div key={`${x.k}${x.id}`} className="sx__band">
        {(i === 0 || kun(guruhlar[i - 1][0].vaqt) !== k) && <p className="sx__kun">{k}</p>}
        {x.k === 'm' ? <Karta m={x} tanlangan={x.id === tanlangan} /> : x.k === 'q' ? <Qadami q={x} telegramsiz={s.suhbat.id < 0} /> : x.dir === 'out' && !x.by && !x.tabrik ? <Bot l={g as Xabar[]} /> : <Puf x={x} />}
      </div>
    )
  })
}
