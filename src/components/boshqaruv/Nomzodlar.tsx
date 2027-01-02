'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import { bosqichRuxsat, bosqichRuxsatOl } from '@/lib/boshqaruv/bosqich-actions'
import type { Nomzod } from '@/lib/guvohnoma/bosqich-ruxsat'
import { darajaNomi } from '@/lib/guvohnoma/daraja'

import { xato } from './amal'

const sana = (s: string) => s.split('-').reverse().join('.')
/** Ariza ochib bo‘lmaydigan holat: sababi yoziladi */
const tosiq = (x: Nomzod) => (x.rahbar ? 'Yetakchi yoki koordinator: bosqich berilmaydi' : x.ariza ? 'Arizasi ko‘rib chiqilmoqda' : !x.keyingi ? 'Eng yuqori bosqichda' : '')
const asos = (x: Nomzod) => [`${x.tadbir} ta tadbir`, x.tashkil && `${x.tashkil} tasini tashkil etgan`, x.loyiha && `${x.loyiha} ta loyiha yozgan`, x.beri && x.bosqich !== 'azo' && `“${darajaNomi(x.bosqich)}” ${sana(x.beri)} dan`].filter(Boolean).join(', ')

/** Nomzodlar: belgilanadi va bitta tasdiq bilan ariza ochiladi */
export function NomzodRoyxati({ l, tur, izoh, yoq, chegara }: { l: Nomzod[]; tur: 'faol' | 'tashabbuskor' | 'peshqadam' | 'ruxsat' | 'qidiruv'; izoh: string; yoq: string; chegara: boolean }) {
  const router = useRouter()
  const [tanlangan, setTanlangan] = useState<number[]>([])
  const [sora, setSora] = useState(false)
  const [x, setX] = useState<{ ok: boolean; message: string } | null>(null)
  const [pending, start] = useTransition()
  const mumkin = l.filter((a) => !a.ruxsat && !tosiq(a))
  const ochiladi = mumkin.filter((a) => tanlangan.includes(a.id)) // ro‘yxat yangilangach tushib qolgani yuborilmaydi
  const bajar = (f: () => Promise<{ ok: boolean; message: string }>) =>
    start(async () => {
      setX(await f().catch(xato))
      setSora(false)
      setTanlangan([])
      router.refresh()
    })
  return (
    <div className="card tb__k birdan">
      <p>{izoh}</p>
      {l.length === 0 && <p><b>{yoq}</b></p>}
      {mumkin.length > 1 && (
        <label className="nz__h">
          <input type="checkbox" checked={ochiladi.length === mumkin.length} disabled={pending} onChange={(e) => (setSora(false), setTanlangan(e.target.checked ? mumkin.map((a) => a.id) : []))} />
          <span>Hammasini belgilash: {mumkin.length}</span>
        </label>
      )}
      {l.length > 0 && (
        <ul className="nz">
          {l.map((a) => {
            const t = tosiq(a)
            return (
              <li key={a.id}>
                <label>
                  {tur !== 'ruxsat' && <input type="checkbox" checked={ochiladi.includes(a)} disabled={pending || a.ruxsat || !!t} onChange={() => (setSora(false), setTanlangan((o) => (o.includes(a.id) ? o.filter((i) => i !== a.id) : [...o, a.id])))} />}
                  <span>
                    <b>{a.ism}</b>
                    <small>{a.joy}</small>
                    <small>{a.raqam}. {asos(a)}</small>
                  </span>
                </label>
                <span className="nz__o">
                  {a.keyingi && !t && <span>{darajaNomi(a.bosqich)} → {darajaNomi(a.keyingi)}</span>}
                  {t ? <small>{t}</small> : a.ruxsat && <small>{sana(a.gacha)} gacha ochiq</small>}
                </span>
                <span className="nz__t">
                  {a.ruxsat && !t && <button type="button" className="btn btn-ghost btn-sm" disabled={pending} onClick={() => bajar(() => bosqichRuxsatOl(a.id))}>Yopish</button>}
                  <Link className="btn btn-ghost btn-sm" href={`/boshqaruv/kiruvchi/azolik?holat=all&id=${a.id}`} prefetch={false}>Ma’lumoti</Link>
                </span>
              </li>
            )
          })}
        </ul>
      )}
      {chegara && <p>Birinchi {l.length} kishi ko‘rsatildi. Ularga ariza ochilgach, keyingilari chiqadi.</p>}
      {mumkin.length > 0 &&
        (sora ? (
          <>
            <p>{ochiladi.length} ta a’zoga ariza ochilib, Telegram orqali xabar yuborilsinmi?</p>
            <div className="birdan__t">
              <button type="button" className="btn btn-sm btn-primary" disabled={pending} onClick={() => bajar(() => bosqichRuxsat(ochiladi.map((a) => a.id)))}>{pending ? 'Bajarilmoqda…' : 'Ha, ochilsin'}</button>
              <button type="button" className="btn btn-sm btn-ghost" disabled={pending} onClick={() => setSora(false)}>Yo‘q</button>
            </div>
          </>
        ) : (
          <div className="birdan__t">
            <button type="button" className="btn btn-sm btn-primary" disabled={!ochiladi.length} onClick={() => setSora(true)}>Arizani ochish{ochiladi.length > 0 && `: ${ochiladi.length}`}</button>
          </div>
        ))}
      {x && <p role="status" className={x.ok ? 'birdan__ok' : 'birdan__xato'}>{x.message}</p>}
    </div>
  )
}
