'use client'

import { useId, useState } from 'react'

import { type Javoblar, type Maydon as M, type Qiymat, variantlar } from '@/lib/anketa/maydonlar'
import { KOP_MAX, moslash } from '@/lib/anketa/tekshiruv'
import { telefonKorinish } from '@/lib/telefon'

const OZIM = '\u0000oz'
const YOQ = 'Yo‘q'
const OYLAR = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr']
const ikki = (n: number) => String(n).padStart(2, '0')

type P = { m: M; j: Javoblar; qoy: (v: Qiymat) => void; xato?: string; /** boshqa arizadan tayyor to‘ldirilgan */ tayyor?: boolean; /** maxfiy qiymat bazada turibdi, brauzerga yuborilmaydi */ saqlangan?: boolean; yil: number }

/** Bitta savol: matn, tanlov (o‘z javobi bilan), bir nechta tanlov, sana yoki telefon */
export function Maydon({ m, j, qoy, xato, tayyor, saqlangan, yil }: P) {
  const id = useId()
  const [ochiq, setOchiq] = useState(false)
  const v = j[m.k]
  const s = typeof v === 'string' ? v : ''
  const yopiq = saqlangan && !s && !ochiq
  const umumiy = { id, 'aria-invalid': xato ? true : undefined, 'aria-describedby': xato ? `${id}-x` : m.izoh ? `${id}-i` : undefined } as const
  return (
    <div className={['ank-m', m.yarim && 'is-yarim', tayyor && 'is-tayyor'].filter(Boolean).join(' ')} data-maydon={m.k}>
      <label htmlFor={m.tur === 'kop' || m.tur === 'sana' || yopiq ? undefined : id} id={`${id}-t`}>
        {m.t}
      </label>
      {yopiq ? (
        <span className="ank-saq">
          Saqlangan
          <button type="button" onClick={() => setOchiq(true)} aria-label={`${m.t}: o‘zgartirish`}>
            O‘zgartirish
          </button>
        </span>
      ) : m.tur === 'kop' ? (
        <Kop m={m} j={j} v={Array.isArray(v) ? v : []} qoy={qoy} id={id} />
      ) : m.tur === 'tanlov' ? (
        <Tanlov m={m} j={j} s={s} qoy={qoy} umumiy={umumiy} />
      ) : m.tur === 'sana' ? (
        <Sana m={m} s={s} qoy={qoy} yil={yil} id={id} xato={!!xato} />
      ) : m.tur === 'uzun' ? (
        <textarea {...umumiy} rows={3} maxLength={m.max} placeholder={m.ph} value={s} onChange={(e) => qoy(e.target.value)} />
      ) : (
        <input
          {...umumiy}
          type={m.tur === 'telefon' ? 'tel' : 'text'}
          inputMode={m.raqam ? 'numeric' : undefined}
          autoComplete="off"
          autoCapitalize={m.k === 'seriya' ? 'characters' : undefined}
          maxLength={m.tur === 'telefon' ? 24 : m.max}
          placeholder={m.ph}
          value={s}
          onChange={(e) => qoy(m.raqam ? e.target.value.replace(/\D/g, '') : m.k === 'seriya' ? e.target.value.toUpperCase() : e.target.value)}
          onBlur={m.tur === 'telefon' ? () => s && qoy(telefonKorinish(s)) : undefined}
        />
      )}
      {m.izoh && !yopiq && <small id={`${id}-i`}>{m.izoh}</small>}
      {xato && (
        <small className="az-err" id={`${id}-x`}>
          {xato}
        </small>
      )}
    </div>
  )
}

/** Ro‘yxatdan tanlanadi, mosi bo‘lmasa odam o‘zi yozadi */
function Tanlov({ m, j, s, qoy, umumiy }: { m: M; j: Javoblar; s: string; qoy: (v: string) => void; umumiy: { id: string } }) {
  const l = variantlar(m, j)
  const [oz, setOz] = useState(!!s && !l.includes(s))
  const ozim = !m.qatiy && (oz || (!!s && !l.includes(s)))
  return (
    <>
      <select
        {...umumiy}
        value={ozim ? OZIM : s}
        onChange={(e) => {
          const y = e.target.value
          setOz(y === OZIM)
          qoy(y === OZIM ? '' : y)
        }}
      >
        <option value="" disabled>
          Tanlang
        </option>
        {l.map((x) => (
          // qiymat alohida yoziladi: sahifadagi “2-kurs” ichiga ko‘rinmas bog‘lovchi belgi qo‘yiladi, u javobga tushmasin
          <option key={x} value={x}>
            {x}
          </option>
        ))}
        {!m.qatiy && <option value={OZIM}>O‘zim yozaman</option>}
      </select>
      {ozim && <input aria-label={`${m.t}: o‘z javobingiz`} autoComplete="off" maxLength={80} placeholder="O‘z javobingizni yozing" value={s} onChange={(e) => qoy(e.target.value)} />}
    </>
  )
}

/** Bir nechtasi tanlanadi, ro‘yxatda yo‘g‘ini odam o‘zi qo‘shadi */
function Kop({ m, j, v, qoy, id }: { m: M; j: Javoblar; v: string[]; qoy: (v: string[]) => void; id: string }) {
  const [yangi, setYangi] = useState('')
  const l = variantlar(m, j)
  const almash = (x: string) => qoy(v.includes(x) ? v.filter((y) => y !== x) : x === YOQ ? [YOQ] : [...v.filter((y) => y !== YOQ), x].slice(0, KOP_MAX))
  const qosh = () => {
    const x = moslash(yangi, l)
    if (x && !v.includes(x)) qoy([...v.filter((y) => y !== YOQ), x].slice(0, KOP_MAX))
    setYangi('')
  }
  return (
    <div role="group" aria-labelledby={`${id}-t`}>
      <div className="ank-ch">
        {[...l, ...v.filter((x) => !l.includes(x))].map((x) => (
          <button key={x} type="button" aria-pressed={v.includes(x)} onClick={() => almash(x)}>
            {x}
            {!l.includes(x) && <i aria-label="olib tashlash">×</i>}
          </button>
        ))}
      </div>
      <div className="ank-qosh">
        <input
          aria-label={`${m.t}: o‘zingiz qo‘shing`}
          autoComplete="off"
          maxLength={80}
          placeholder="O‘zim yozaman"
          value={yangi}
          onChange={(e) => setYangi(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return
            e.preventDefault()
            qosh()
          }}
          // “Qo‘shish” bosilmasa ham yozilgani yo‘qolmaydi
          onBlur={() => yangi.trim() && qosh()}
        />
        <button type="button" className="kbn-kich" onMouseDown={(e) => e.preventDefault()} onClick={qosh} disabled={!yangi.trim()}>
          Qo‘shish
        </button>
      </div>
    </div>
  )
}

function Sana({ m, s, qoy, yil, id, xato }: { m: M; s: string; qoy: (v: string) => void; yil: number; id: string; xato: boolean }) {
  // to‘liq tanlanmaguncha qiymat yuborilmaydi, tanlangan bo‘laklari shu yerda turadi
  const [q, setQ] = useState(() => (/^\d{4}-\d\d-\d\d$/.test(s) ? s.split('-') : ['', '', '']))
  const almash = (i: number, x: string) => {
    const y = q.map((z, n) => (n === i ? x : z))
    setQ(y)
    qoy(y.every(Boolean) ? y.join('-') : '')
  }
  const yillar = m.k === 'muddat' ? Array.from({ length: 21 }, (_, i) => yil + i) : Array.from({ length: 31 }, (_, i) => yil - i)
  const ol = (i: number, nom: string, l: [string, string][]) => (
    <select aria-label={`${m.t}: ${nom.toLowerCase()}`} aria-invalid={xato || undefined} value={q[i]} onChange={(e) => almash(i, e.target.value)}>
      <option value="" disabled>
        {nom}
      </option>
      {l.map(([v, t]) => (
        <option key={v} value={v}>
          {t}
        </option>
      ))}
    </select>
  )
  return (
    <div className="ank-sana" role="group" aria-labelledby={`${id}-t`}>
      {ol(2, 'Kun', Array.from({ length: 31 }, (_, i) => [ikki(i + 1), String(i + 1)]))}
      {ol(1, 'Oy', OYLAR.map((x, i) => [ikki(i + 1), x]))}
      {ol(0, 'Yil', yillar.map((x) => [String(x), String(x)]))}
    </div>
  )
}
