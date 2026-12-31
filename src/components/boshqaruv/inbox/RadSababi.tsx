'use client'

import { useState } from 'react'

const BOSHQA = 'Boshqa sabab'

/** Rad etish sababi: ro‘yxatdan tanlanadi yoki yoziladi, odamga shu matn boradi */
export function RadSababi({ sabablar, pending, rad, bekor }: { sabablar: string[]; pending: boolean; rad: (sabab: string) => void; bekor: () => void }) {
  const [tanlov, setTanlov] = useState(sabablar[0] ?? BOSHQA)
  const [matn, setMatn] = useState('')
  const sabab = tanlov === BOSHQA ? matn.trim() : tanlov
  return (
    <div className="ix__block ix__rad">
      <h3>
        Rad etish <small>sababi arizachiga yuboriladi</small>
      </h3>
      <select className="inp" aria-label="Rad etish sababi" value={tanlov} onChange={(e) => setTanlov(e.target.value)}>
        {[...sabablar, BOSHQA].map((s) => (
          <option key={s}>{s}</option>
        ))}
      </select>
      {tanlov === BOSHQA ? <textarea className="inp" rows={2} maxLength={300} aria-label="Sabab matni" placeholder="Sababini yozing" value={matn} onChange={(e) => setMatn(e.target.value)} /> : tanlov.length > 40 && <p>{tanlov}.</p>}
      <div className="ij__t">
        <button type="button" className="btn btn-primary btn-sm" disabled={pending || sabab.length < 5} onClick={() => rad(sabab)}>
          {pending ? 'Bajarilmoqda…' : 'Rad etish va xabar berish'}
        </button>
        <button type="button" className="btn btn-ghost btn-sm" disabled={pending} onClick={bekor}>
          Bekor qilish
        </button>
      </div>
    </div>
  )
}
