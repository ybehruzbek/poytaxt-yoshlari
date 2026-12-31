'use client'

import Link from 'next/link'
import { useCallback, useEffect, useRef, useState } from 'react'

import { GURUHLAR, HOLAT, type Kuzatuv } from '@/lib/tabrik/bayramlar'

import './tabriknoma.css'

const SOAT = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Tashkent', hour: '2-digit', minute: '2-digit', second: '2-digit' })
const soat = (iso: string) => SOAT.format(new Date(iso))
const son = (n: number) => n.toLocaleString('ru-RU').replace(/\s/g, ' ')

/**
 * Jonli holat: yuborilayotganda har 3 soniyada, tinch paytda har 8 soniyada yangilanadi. Oyna yopiq turganda so‘ralmaydi,
 * qaytib ochilganda darhol yangilanadi.
 */
export function useKuzatuv(bayram: string, boshi: Kuzatuv) {
  const [k, setK] = useState(boshi)
  const [uzildi, setUzildi] = useState(false)
  const tez = k.guruhlar.some((h) => h.ketmoqda && h.qoldi > 0) || k.l.some((x) => x.holat === 'navbat')
  const ol = useCallback(async () => {
    try {
      const r = await fetch(`/api/tabrik/${bayram}/holat`, { cache: 'no-store' })
      if (!r.ok) throw new Error(String(r.status))
      setK((await r.json()) as Kuzatuv)
      setUzildi(false)
    } catch {
      setUzildi(true)
    }
  }, [bayram])
  useEffect(() => {
    const t = setInterval(() => document.hidden || void ol(), tez ? 3000 : 8000)
    const qaytdi = () => document.hidden || void ol()
    document.addEventListener('visibilitychange', qaytdi)
    return () => (clearInterval(t), document.removeEventListener('visibilitychange', qaytdi))
  }, [ol, tez])
  return { k, ol, uzildi }
}

/** Nechta odamga yetgani, tezligi va oxirgi yuborilganlar — real vaqtda */
export function TabrikJonli({ k, uzildi, gacha, tugagan }: { k: Kuzatuv; uzildi: boolean; gacha: string; tugagan: boolean }) {
  const y = (f: (h: Kuzatuv['guruhlar'][number]) => number) => k.guruhlar.reduce((n, h) => n + f(h), 0)
  const [jami, yetdi, xato] = [y((h) => h.jami), y((h) => h.yetdi), y((h) => h.xato)]
  const kutmoqda = y((h) => (h.ketmoqda ? h.qoldi : 0))
  const yoqilgan = k.guruhlar.some((h) => h.ketmoqda)
  const yoqilmagan = k.guruhlar.filter((h) => !h.ketmoqda && h.qoldi > 0).map((h) => GURUHLAR.find((g) => g.v === h.v)!.t.toLowerCase())
  const reja = k.guruhlar.find((h) => h.reja)
  // birinchi ochilganda hammasi emas, faqat keyin kelgani ajralib ko‘rinadi
  const korilgan = useRef(new Set(k.l.map((x) => x.chat)))
  const [yangi, setYangi] = useState<Set<number>>(new Set())
  useEffect(() => {
    const q = k.l.filter((x) => !korilgan.current.has(x.chat)).map((x) => x.chat)
    if (!q.length) return
    q.forEach((x) => korilgan.current.add(x))
    setYangi(new Set(q))
    const t = setTimeout(() => setYangi(new Set()), 2500)
    return () => clearTimeout(t)
  }, [k])
  const foiz = jami ? Math.min(100, Math.floor((yetdi / jami) * 100)) : 0
  return (
    <section className="card xg__k tbk__j" aria-label="Jonli holat">
      <div className="tbk__jb">
        <h2>Jonli holat</h2>
        <span className={`tbk__nur${uzildi ? ' is-uzildi' : ''}`}>{uzildi ? 'Aloqa uzildi, qayta ulanmoqda' : `Yangilandi: ${soat(k.vaqt)}`}</span>
      </div>
      <p className="tbk__h">
        {kutmoqda > 0
          ? `Hozir yuborilmoqda: ${son(kutmoqda)} kishi navbatda.${k.qolgan ? ` Taxminan ${k.qolgan} daqiqa qoldi.` : ''}`
          : yoqilgan
            ? `${yoqilmagan.length ? `Yoqilgan guruhlarga yuborilgan. Hali yoqilmagan: ${yoqilmagan.join(', ')}.` : 'Hammaga yuborilgan.'} Yangi guvohnoma berilsa, tabrik o‘zi ketadi va shu yerda ko‘rinadi (${gacha} gacha).`
            : reja
              ? `Yuborish ${reja.rejaMatni} da o‘zi boshlanadi.`
              : tugagan
                ? 'Bu bayram tugagan, tabrik endi yuborilmaydi.'
                : 'Yuborish hali yoqilmagan.'}
      </p>
      <div className="tbk__p" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={foiz} aria-label="Yetib borgan ulushi"><i style={{ width: `${foiz}%` }} /></div>
      <dl className="tbk__s is-katta" aria-live="off">
        <div><dt>Yetib bordi</dt><dd>{son(yetdi)}<small> / {son(jami)}</small></dd></div>
        <div><dt>Navbatda</dt><dd>{son(y((h) => h.qoldi))}</dd></div>
        <div><dt>So‘nggi 1 daqiqada</dt><dd>{son(k.daqiqa)}</dd></div>
        <div><dt>So‘nggi 1 soatda</dt><dd>{son(k.soat)}</dd></div>
        <div><dt>Bugun</dt><dd>{son(k.bugun)}</dd></div>
        <div><dt>Yetmadi</dt><dd>{son(xato)}</dd></div>
      </dl>
      <div className="tbk__jq">
        <div>
          <h3>Oxirgi yuborilganlar</h3>
          {k.l.length ? (
            <ul className="tbk__o">
              {k.l.map((x) => (
                <li key={x.chat} className={yangi.has(x.chat) ? 'is-yangi' : undefined}>
                  <time dateTime={x.vaqt}>{soat(x.vaqt)}</time>
                  <Link href={`/boshqaruv/suhbatlar?id=${x.chat}`}><b>{x.ism}</b><small>{GURUHLAR.find((g) => g.v === x.guruh)!.t}, {x.raqam}</small></Link>
                  <span className={`tbk__t is-${x.holat}`}>{x.holat === 'navbat' ? 'Yuborilmoqda' : HOLAT[x.holat]}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p>Hali hech kimga yuborilmagan.</p>
          )}
        </div>
        {k.soatlar.length > 0 && (
          <div>
            <h3>Bugun soatma-soat</h3>
            <ul className="tbk__so">{k.soatlar.map((x) => <li key={x.s}><span>{x.s}</span><b>{son(x.n)}</b></li>)}</ul>
          </div>
        )}
      </div>
    </section>
  )
}
