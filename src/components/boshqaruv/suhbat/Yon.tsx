'use client'

import Link from 'next/link'
import { useState, useTransition } from 'react'

import { deleteInboxItem, saveInboxNote } from '@/lib/boshqaruv/inbox-actions'
import { APPEAL_TYPE } from '@/lib/boshqaruv/inbox-config'
import type { SuhbatToliq } from '@/lib/boshqaruv/suhbat'
import type { YonMalumot } from '@/lib/boshqaruv/suhbat-actions'
import { type Mavzu, MAVZULAR } from '@/lib/mavzu'

import { xato } from '../amal'
import { IjroBlok } from '../inbox/IjroBlok'
import { holatBelgisi } from './Lenta'

type P = {
  s: SuhbatToliq
  yon: YonMalumot | null
  tanlangan: number | null
  tanla: (id: number) => void
  mavzuQoy: (m: Mavzu) => void
  say: (t: string, bad?: boolean) => void
  /** amaldan keyin lenta va yon ustun qayta olinadi */
  yangila: () => void
  isAdmin: boolean
  pending: boolean
}

/** Yon ustun: kim yozyapti, mavzusi, murojaatlari va tanlangan murojaat bo‘yicha amallar */
export function Yon({ s, yon, tanlangan, tanla, mavzuQoy, say, yangila, isAdmin, pending }: P) {
  const q = s.suhbat
  const m = s.murojaatlar.find((x) => x.id === tanlangan)
  const o = yon?.odam
  const ayt = (t: string, bad?: boolean) => {
    say(t, bad)
    yangila()
  }
  const telefon = q.telefon || m?.telefon
  const pochta = m?.pochta || o?.pochta
  const qatorlar = [
    ['O‘qish yoki ish joyi', o?.joy],
    ['Yoshlar yetakchisi', o?.yetakchi],
  ].filter((x): x is [string, string] => !!x[1])
  return (
    <>
      <section>
        <h3>Kim yozyapti</h3>
        <dl className="sx__odam">
          {telefon && (
            <div>
              <dt>Telefon</dt>
              <dd>
                <a href={`tel:${telefon.replace(/[^\d+]/g, '')}`}>{telefon}</a>
              </dd>
            </div>
          )}
          {q.username && (
            <div>
              <dt>Telegram</dt>
              <dd>
                <a href={`https://t.me/${q.username}`} target="_blank" rel="noopener noreferrer">
                  @{q.username}
                </a>
              </dd>
            </div>
          )}
          {pochta && (
            <div>
              <dt>Elektron pochta</dt>
              <dd>
                <a href={`mailto:${pochta}`}>{pochta}</a>
              </dd>
            </div>
          )}
          {qatorlar.map(([t, v]) => (
            <div key={t}>
              <dt>{t}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        {!!o?.yozuvlar.length && (
          <ul className="sx__yozuv">
            {o.yozuvlar.map((x) => (
              <li key={x.kalit}>
                <Link href={x.href} prefetch={false}>
                  {x.nom}
                </Link>
                <span className={`pill no-dot t-${x.belgi.tone}`}>{x.taxminiy ? 'Telefoni bir xil' : x.belgi.t}</span>
              </li>
            ))}
          </ul>
        )}
        {q.id > 0 && (
          <Link className="sx__karta" href={`/boshqaruv/shaxs/${q.id}`} prefetch={false}>
            Shaxs kartasi
          </Link>
        )}
      </section>

      <section>
        <h3>Mavzusi</h3>
        <div className="sx__mavzu" role="radiogroup" aria-label="Mavzusi">
          {MAVZULAR.filter((x) => q.id > 0 || x.v === 'shikoyat' || x.v === 'taklif' || x.v === 'azolik').map((x) => (
            <button key={x.v} type="button" role="radio" aria-checked={q.mavzu === x.v} disabled={pending} onClick={() => q.mavzu !== x.v && mavzuQoy(x.v)}>
              {q.id < 0 && x.v === 'azolik' ? 'Ariza' : x.t}
            </button>
          ))}
        </div>
      </section>

      {s.murojaatlar.length > 0 && (
        <section>
          <h3>Murojaatlari</h3>
          <ul className="sx__mrl">
            {s.murojaatlar.map((x) => {
              const h = holatBelgisi(x.holat)
              return (
                <li key={x.id}>
                  <button type="button" aria-pressed={x.id === tanlangan} onClick={() => tanla(x.id)}>
                    <span>
                      № {x.id}, {APPEAL_TYPE[x.tur].t.toLocaleLowerCase('uz')}
                    </span>
                    <span className={`pill no-dot t-${h.tone}`}>{h.t}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      {yon?.murojaat && yon.murojaat.id === tanlangan && <Amallar key={`${yon.murojaat.id}-${yon.murojaat.ijro.holat}-${yon.murojaat.ijro.yopiq}`} m={yon.murojaat} say={ayt} isAdmin={isAdmin} />}
    </>
  )
}

function Amallar({ m, say, isAdmin }: { m: NonNullable<YonMalumot['murojaat']>; say: (t: string, bad?: boolean) => void; isAdmin: boolean }) {
  const [izoh, setIzoh] = useState(m.izoh)
  const [saqlangan, setSaqlangan] = useState(m.izoh)
  const [ochir, setOchir] = useState(false)
  const [pending, start] = useTransition()
  return (
    <section className="sx__amallar">
      <h3>№ {m.id} bo‘yicha amal</h3>
      {(!m.ijro.yopiq || m.ijro.holat) && <IjroBlok id={m.id} i={m.ijro} say={say} yopildi={say} suhbatda />}
      <label>
        Ichki izoh, faqat xodimlar ko‘radi
        <textarea className="inp" rows={2} maxLength={5000} value={izoh} onChange={(e) => setIzoh(e.target.value)} />
      </label>
      {izoh !== saqlangan && (
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await saveInboxNote('appeals', m.id, izoh).catch(xato)
              if (r.ok) setSaqlangan(izoh)
              say(r.message, !r.ok)
            })
          }
        >
          Izohni saqlash
        </button>
      )}
      {m.tarix.length > 0 && (
        <details className="sx__tarix">
          <summary>Qarorlar tarixi: {m.tarix.length} ta</summary>
          <ul className="ix__tarix">
            {m.tarix.map((x) => (
              <li key={x.id}>
                <b>{x.amal}</b>
                <span>
                  {x.kim}, {x.vaqt}
                </span>
                {x.izoh && <p>{x.izoh}</p>}
              </li>
            ))}
          </ul>
        </details>
      )}
      {isAdmin &&
        (ochir ? (
          <p className="sx__ochir">
            Murojaat butunlay o‘chirilsinmi? Qaytarish imkoni yo‘q.
            <span>
              <button
                type="button"
                className="btn btn-sm btn-red"
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    const r = await deleteInboxItem('appeals', m.id).catch(xato)
                    say(r.message, !r.ok)
                  })
                }
              >
                Ha, o‘chirish
              </button>
              <button type="button" className="btn btn-sm btn-ghost" onClick={() => setOchir(false)}>
                Yo‘q
              </button>
            </span>
          </p>
        ) : (
          <button type="button" className="ix__del" onClick={() => setOchir(true)}>
            Murojaatni o‘chirish
          </button>
        ))}
    </section>
  )
}
