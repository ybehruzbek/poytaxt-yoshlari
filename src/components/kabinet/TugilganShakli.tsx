'use client'

import { useState, useTransition } from 'react'

import { tugilganSaqla } from '@/app/(frontend)/actions/tugilgan'
import { SanaField } from '@/components/azolik/Client'
import { TugJoyMaydoni } from '@/components/azolik/TugJoyMaydoni'
import { NET_ERR, safeCall } from '@/lib/net'
import { BLOK_OGOH } from '@/lib/tgchat/blok-matn'

/** Kabinet: tug‘ilgan sana va joyni o‘zi to‘ldiradi. Hammasi to‘liq bo‘lsa, shakl yopiq turadi va joyni o‘zgartirish uchun ochiladi */
export function TugilganShakli({ sanaKerak, joyKerak, azolikKerak, ogoh, hudud, tuman, ustavHref }: { ogoh: boolean; sanaKerak: boolean; joyKerak: boolean; azolikKerak: boolean; hudud: string; tuman: string; ustavHref: string }) {
  const [ochiq, setOchiq] = useState(sanaKerak || joyKerak || azolikKerak)
  const [r, setR] = useState<{ ok: boolean; message: string } | null>(null)
  const [pending, start] = useTransition()
  if (r?.ok)
    return (
      <p className="az-korinish gv-tuzat" role="status">
        {r.message}
      </p>
    )
  if (!ochiq)
    return (
      <button type="button" className="btn btn-ghost gv-almash" onClick={() => setOchiq(true)}>
        Tug‘ilgan joyni o‘zgartirish
      </button>
    )
  return (
    <form
      method="post"
      className="az-form is-uzun gv-surat"
      noValidate
      onChange={() => setR(null)}
      onSubmit={(e) => {
        e.preventDefault()
        const fd = new FormData(e.currentTarget)
        start(async () => setR(await safeCall(() => tugilganSaqla(fd), { ok: false, message: NET_ERR }, fd)))
      }}
    >
      <p className="az-form-title">{sanaKerak ? 'Tug‘ilgan sana va joy' : 'Tug‘ilgan joy'}</p>
      {azolikKerak && <p className="az-izoh">Har bir yetakchi va koordinator Ittifoqning a’zolik guvohnomasiga ega bo‘ladi. Ma’lumotni to‘ldirsangiz, guvohnomangiz Telegramingizga keladi.</p>}
      {sanaKerak && <SanaField />}
      <TugJoyMaydoni hudud={hudud} tuman={tuman} />
      {azolikKerak && ogoh && <p className="az-izoh">{BLOK_OGOH}</p>}
      {azolikKerak && (
        <label className="az-check">
          <input type="checkbox" name="agree" />
          <span>
            <a href={ustavHref} target="_blank" rel="noopener noreferrer">
              Ittifoq Ustavi
            </a>{' '}
            bilan tanishdim va Ittifoqqa a’zo bo‘lishga roziman.
          </span>
        </label>
      )}
      {r && (
        <p className="az-msg" role="alert">
          {r.message}
        </p>
      )}
      <button type="submit" className="btn btn-primary" disabled={pending}>
        {pending ? 'Saqlanmoqda…' : 'Saqlash'}
      </button>
    </form>
  )
}
