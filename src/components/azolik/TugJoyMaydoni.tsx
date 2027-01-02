'use client'

import { useState } from 'react'

import { TUMANLAR } from '@/config/tumanlar'
import { DAVLAT_MAX, TUG_HUDUDLAR, TUMANSIZ, XORIJ } from '@/lib/tug-joy'

/** Tug‘ilgan joyi: viloyat, keyin uning tumani yoki shahri (Toshkent shahrida so‘ralmaydi). Hamma arizalarda va kabinetda bitta ko‘rinish */
export function TugJoyMaydoni({ err, hudud: h = '', tuman: t = '' }: { err?: string; hudud?: string; tuman?: string }) {
  const [hudud, setHudud] = useState(h)
  const inv = err ? true : undefined
  return (
    <div className="az-field" data-maydon="birthRegion">
      <div className="az-row">
        <label className="az-field">
          <span>
            Tug‘ilgan hududi <i aria-hidden="true">*</i>
          </span>
          <select name="birthRegion" value={hudud} onChange={(e) => setHudud(e.target.value)} aria-invalid={inv}>
            <option value="" disabled>
              Tanlang
            </option>
            {TUG_HUDUDLAR.map((x) => (
              <option key={x} value={x}>
                {x}
              </option>
            ))}
          </select>
        </label>
        {hudud !== TUMANSIZ && <label className="az-field">
          <span>
            {hudud === XORIJ ? 'Tug‘ilgan davlati' : 'Tug‘ilgan tumani yoki shahri'} <i aria-hidden="true">*</i>
          </span>
          {hudud === XORIJ ? (
            <input name="birthDistrict" maxLength={DAVLAT_MAX} defaultValue={h === XORIJ ? t : ''} placeholder="Qozog‘iston" aria-invalid={inv} />
          ) : (
            <select key={hudud} name="birthDistrict" defaultValue={hudud === h ? t : ''} disabled={!hudud} aria-invalid={inv}>
              <option value="" disabled>
                Tanlang
              </option>
              {(TUMANLAR[hudud] ?? []).map((x) => (
                <option key={x} value={x}>
                  {x}
                </option>
              ))}
            </select>
          )}
        </label>}
      </div>
      {err && <small className="az-err">{err}</small>}
    </div>
  )
}
