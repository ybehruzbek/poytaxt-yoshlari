'use client'

import { useState, useTransition } from 'react'

import type { AnketaBolagi } from '@/lib/boshqaruv/anketa'
import { anketaMaxfiy } from '@/lib/boshqaruv/anketa-actions'

import { xato } from '../amal'
import { Icon, type IconName } from '../Icon'
import { xabar } from '../Xabar'

const BELGI: Record<string, [string, IconName]> = { hujjat: ['orange', 'shield'], manzil: ['blue', 'home'], talim: ['yellow', 'news'], bilim: ['green', 'star'], yutuq: ['blue', 'flag'], maqsad: ['pink', 'heart'], loyiha: ['green', 'pen'], peshqadam: ['yellow', 'flag'], rozilik: ['orange', 'users'] }

type P = { id: number; admin: boolean; bolaklar: AnketaBolagi[]; asosiy: [string, string][]; ota: boolean; korgan: { id: number; t: string; sabab: string }[] }

/** “312-xona”, “2025-yil” qator oxirida ikkiga bo‘linmaydi */
const butun = (s: string) => s.replace(/(\d)-(?=\p{L})/gu, '$1\u2011')

function Kartochka({ k, t, children }: { k: string; t: string; children: React.ReactNode }) {
  const [rang, belgi] = BELGI[k] ?? ['brown', 'file']
  return (
    <section className="card an__k">
      <h3>
        <i className={`t-${rang}`}>
          <Icon name={belgi} size={19} />
        </i>
        {t}
      </h3>
      {children}
    </section>
  )
}

/** Anketa bo‘laklari. Yopiq ma’lumot sababi yozilgandan keyin ochiladi va sahifadan chiqilganda yana yopiladi */
export function Bolaklar({ id, admin, bolaklar, asosiy, ota, korgan }: P) {
  const [ochiq, setOchiq] = useState<Record<string, string> | null>(null)
  const [sora, setSora] = useState(false)
  const [sabab, setSabab] = useState('')
  const [pending, start] = useTransition()
  const och = () =>
    start(async () => {
      const r: Awaited<ReturnType<typeof anketaMaxfiy>> = await anketaMaxfiy(id, sabab).catch(xato)
      if (!r.ok || !r.q) return void xabar(r.message, true)
      setOchiq(r.q)
      setSora(false)
    })
  return (
    <>
      {bolaklar.length > 0 && admin && (
        <section className="card an__yopiq">
          <Icon name="lock" size={20} />
          {ochiq ? (
            <p>
              Yopiq ma’lumot ochilgan. Sababi: {sabab}
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => (setOchiq(null), setSabab(''))}>
                Yopish
              </button>
            </p>
          ) : sora ? (
            <form
              method="post"
              target="_blank"
              onSubmit={(e) => {
                // “Ma’lumotnoma” va “Rozilik” tugmalari yangi oynada ochiladi, “Ko‘rsatish” shu sahifada
                if ((e.nativeEvent as SubmitEvent).submitter?.hasAttribute('formaction')) return
                e.preventDefault()
                och()
              }}
            >
              <label>
                Nima uchun kerak?
                <input name="sabab" className="inp" autoFocus required minLength={5} maxLength={200} placeholder="Masalan: safar ro‘yxati" value={sabab} onChange={(e) => setSabab(e.target.value)} />
              </label>
              <button type="submit" className="btn btn-primary btn-sm" disabled={pending || sabab.trim().length < 5}>
                {pending ? 'Ochilmoqda…' : 'Shu sahifada ko‘rsatish'}
              </button>
              <button type="submit" className="btn btn-ghost btn-sm" formAction={`/api/anketa/${id}/malumotnoma`} disabled={sabab.trim().length < 5}>
                Ma’lumotnoma tuzish
              </button>
              {ota && (
                <button type="submit" className="btn btn-ghost btn-sm" formAction={`/api/anketa/${id}/ota`} disabled={sabab.trim().length < 5}>
                  Ota-ona roziligi
                </button>
              )}
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSora(false)}>
                Bekor qilish
              </button>
            </form>
          ) : (
            <p>
              Hujjat, JSHSHIR, millat va yaqinlari yopiq turadi. Kim, qachon va nima uchun ko‘rgani saqlanadi.
              <button type="button" className="btn btn-primary btn-sm" onClick={() => setSora(true)}>
                <Icon name="eye" size={16} />
                Ko‘rsatish yoki ma’lumotnoma
              </button>
            </p>
          )}
          {korgan.length > 0 && !sora && (
            <details>
              <summary>Kimlar ko‘rgan</summary>
              <ul>
                {korgan.map((x) => (
                  <li key={x.id}>
                    {x.t}. {x.sabab}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </section>
      )}
      <div className="an__g">
        <Kartochka k="asosiy" t="A’zolik arizasidan">
          <dl>
            {asosiy.map(([t, v]) => (
              <div key={t}>
                <dt>{t}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </Kartochka>
        {bolaklar.map((b) => (
          <Kartochka key={b.k} k={b.k} t={b.t}>
            <dl>
              {b.q.map((q) => {
                const v = q.yopiq ? ochiq?.[q.k] : q.v
                if (q.yopiq && ochiq && !v) return null
                return (
                  <div key={q.k}>
                    <dt>{q.t}</dt>
                    <dd className={v ? undefined : 'is-yopiq'}>{v ? butun(v) : '••••••'}</dd>
                  </div>
                )
              })}
            </dl>
          </Kartochka>
        ))}
      </div>
    </>
  )
}
