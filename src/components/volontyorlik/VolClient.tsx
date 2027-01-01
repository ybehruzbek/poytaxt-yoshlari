'use client'

import { SuratField } from '@/components/azolik/Client'
import { type Hudud, JoyMaydoni } from '@/components/azolik/Joy'
import { Xatolar } from '@/components/site/Xatolar'
import { obunaYozuvi, TelegramTasdiq } from '@/components/telegram/TelegramTasdiq'
import { createContext, useContext, useRef, useState, useTransition, type ReactNode } from 'react'

import { More } from '@/components/site/MoreBtn'
import { submitVolunteer, type VolField, type VolState } from '@/app/(frontend)/actions/volunteer'

import type { VolDir } from './data'
import { ShaxsMaydonlari } from './ShaxsMaydonlari'
import type { VolSahifa } from '@/lib/cms/sahifalar'
import { telefonKorinish } from '@/lib/telefon'
import { NET_ERR, safeCall } from '@/lib/net'
import { useKorsat, useQoralama, useTayyor, useXatogaOt } from '@/lib/shakl'
import { smoothScroll } from '@/lib/scroll'

type Page = Pick<VolSahifa, 'LAW' | 'QUIZ' | 'TIMES'>
const PageCtx = createContext<Page>({ LAW: { t: '', no: '', url: '' }, QUIZ: [], TIMES: [] })

/** Yönalişlar admin paneldan (Faoliyat → Volontyorlik yönalişlari) — serverdan uzatiladi */
const DirsCtx = createContext<VolDir[]>([])

/* ---------- ikonkalar (24×24, çiziqli) ---------- */
const P = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.7,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const
const ICONS: Record<string, ReactNode> = {
  qol: (
    <svg viewBox="0 0 24 24" {...P}>
      <path d="M3 14h3l3.5 2.5H14a1.5 1.5 0 0 0 0-3h-3" />
      <path d="M6 20h9l5.5-4a1.6 1.6 0 0 0-2-2.5L15 15.5" />
      <path d="M15 9.5S12 7.8 12 5.8A1.8 1.8 0 0 1 15 4.6a1.8 1.8 0 0 1 3 1.2c0 2-3 3.7-3 3.7z" />
    </svg>
  ),
  yurak: (
    <svg viewBox="0 0 24 24" {...P}>
      <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />
      <path d="M8 11h2l1-2 2 4 1-2h2" />
    </svg>
  ),
  barg: (
    <svg viewBox="0 0 24 24" {...P}>
      <path d="M5 19c0-8 5-13 15-14-1 10-6 15-14 15" />
      <path d="M5 19c3-4 6-7 10-9" />
    </svg>
  ),
  gumbaz: (
    <svg viewBox="0 0 24 24" {...P}>
      <path d="M6 12a6 6 0 0 1 12 0M12 4V2.5M4 12h16M5.5 12v8M18.5 12v8M3 20.5h18M10 20.5v-4a2 2 0 0 1 4 0v4" />
    </svg>
  ),
  bayroq: (
    <svg viewBox="0 0 24 24" {...P}>
      <path d="M5 21V4M5 4h11l-2 4 2 4H5" />
    </svg>
  ),
  qalqon: (
    <svg viewBox="0 0 24 24" {...P}>
      <path d="M12 3 5 6v6c0 4 3 7.5 7 9 4-1.5 7-5 7-9V6z" />
      <path d="M12 9v6M9 12h6" />
    </svg>
  ),
  kitob: (
    <svg viewBox="0 0 24 24" {...P}>
      <path d="M12 6c-2-1.6-5-1.6-8-.6v13c3-1 6-1 8 .6 2-1.6 5-1.6 8-.6v-13c-3-1-6-1-8 .6z" />
      <path d="M12 6v13" />
    </svg>
  ),
  ekran: (
    <svg viewBox="0 0 24 24" {...P}>
      <rect x="3" y="4" width="18" height="12" rx="2" />
      <path d="M8 20h8M12 16v4M8 10l2 2-2 2M12.5 14h3" />
    </svg>
  ),
}
export const VolIcon = ({ n }: { n: string }) => (
  <span className="vl-ic" aria-hidden="true">
    {ICONS[n]}
  </span>
)


/* ---------- 1. Yönalişlar ---------- */
function Directions({ onPick }: { onPick: (id: string) => void }) {
  const DIRS = useContext(DirsCtx)
  const [cur, setCur] = useState(DIRS[0].id)
  const d = DIRS.find((x) => x.id === cur)!
  return (
    <div className="vl-dirs">
      <div className="vl-tiles" role="tablist" aria-label="Volontyorlik yo‘nalishlari">
        {DIRS.map((x) => (
          <button
            key={x.id}
            type="button"
            role="tab"
            aria-selected={cur === x.id}
            className="vl-tile"
            onClick={() => setCur(x.id)}
          >
            <VolIcon n={x.icon} />
            <span>{x.t}</span>
          </button>
        ))}
      </div>
      <div className="vl-card" role="tabpanel" aria-live="polite">
        <div className="vl-card-head">
          <VolIcon n={d.icon} />
          <div>
            <h3>{d.t}</h3>
            <span className="vl-age">{d.age} yoshdan</span>
          </div>
        </div>
        <p>{d.text}</p>
        <h4>Asosiy vazifalar</h4>
        <ul>
          {d.tasks.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
        {d.example && (
          <p className="vl-ex">
            <b>Kengash tajribasidan:</b> {d.example}
          </p>
        )}
        <button type="button" className="more-btn" onClick={() => onPick(d.id)}>
          <More>Ariza berish</More>
        </button>
      </div>
    </div>
  )
}

/* ---------- 2. Test ---------- */
function Quiz({ onPick }: { onPick: (id: string) => void }) {
  const DIRS = useContext(DirsCtx)
  const { QUIZ } = useContext(PageCtx)
  const [ans, setAns] = useState<number[]>([])
  const step = ans.length
  const done = step >= QUIZ.length
  const score: Record<string, number> = {}
  ans.forEach((a, qi) => QUIZ[qi].a[a].dirs.forEach((d) => (score[d] = (score[d] ?? 0) + 1)))
  const top = [...DIRS].sort((a, b) => (score[b.id] ?? 0) - (score[a.id] ?? 0)).slice(0, 2)
  return (
    <div className="vl-quiz">
      <div className="vl-quiz-bar" aria-hidden="true">
        {QUIZ.map((_, i) => (
          <i key={i} className={i < step ? 'on' : undefined} />
        ))}
      </div>
      {!done ? (
        <>
          <p className="vl-quiz-n">
            {step + 1}-savol / {QUIZ.length}
          </p>
          <h3>{QUIZ[step].q}</h3>
          <div className="vl-quiz-a">
            {QUIZ[step].a.map((a, i) => (
              <button key={a.t} type="button" onClick={() => setAns([...ans, i])}>
                {a.t}
              </button>
            ))}
          </div>
          {step > 0 && (
            <button type="button" className="vl-quiz-back" onClick={() => setAns(ans.slice(0, -1))}>
              Oldingi savol
            </button>
          )}
        </>
      ) : (
        <div className="vl-quiz-res" aria-live="polite">
          <p className="vl-quiz-n">Natija</p>
          <h3>Sizga mos yo‘nalishlar</h3>
          <div className="vl-quiz-top">
            {top.map((d, i) => (
              <div key={d.id} className={i === 0 ? 'first' : undefined}>
                <VolIcon n={d.icon} />
                <b>{d.t}</b>
                <small>{d.text}</small>
              </div>
            ))}
          </div>
          <div className="vl-quiz-act">
            <button type="button" className="more-btn" onClick={() => onPick(top[0].id)}>
              <More>Ariza berish</More>
            </button>
            <button type="button" className="vl-quiz-back" onClick={() => setAns([])}>
              Testni qayta topshirish
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

/* ---------- 3. Ariza şakli ---------- */
function VolForm({ picked, setPicked, ottlar }: { picked: string[]; setPicked: (v: string[]) => void; ottlar: Hudud[] }) {
  const DIRS = useContext(DirsCtx)
  const { LAW, TIMES } = useContext(PageCtx)
  const [state, setState] = useState<VolState | null>(null)
  const [pending, start] = useTransition()
  const [tgSon, setTgSon] = useState(0)
  const [xatolik, setXatolik] = useState(0)
  const form = useRef<HTMLFormElement>(null)
  const tayyor = useTayyor()
  const natija = useKorsat<HTMLDivElement>(state?.ok)
  useXatogaOt(form, xatolik)
  const tozala = useQoralama(form, 'volontyor', ['lastName', 'firstName', 'patronymic', 'about'])
  const [raqamsiz, setRaqamsiz] = useState(true) // bot ulangan: raqam Telegramdan olinadi
  const err = (f: VolField) => state?.errors?.[f]
  const toggle = (id: string) =>
    setPicked(picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id])

  if (state?.ok)
    return (
      <div className="az-result" role="status" ref={natija} tabIndex={-1}>
        <span className="az-result-ic" aria-hidden="true">
          ✓
        </span>
        <h2>Arizangiz qabul qilindi</h2>
        {state.no && (
          <p className="az-result-no">
            Ariza raqami: <b>{state.no}</b>
          </p>
        )}
        <p>
          Kengash mutaxassisi ko‘rsatilgan telefon raqami orqali Siz bilan bog‘lanib, suhbat vaqtini
          kelishib oladi. Arizangiz tasdiqlansa, volontyorlarning yopiq guruhiga qo‘shilish havolasi
          va volontyor guvohnomangiz Telegramingizga yuboriladi.
        </p>
      </div>
    )

  return (
    <form
      ref={form}
      method="post"
      className="az-form vl-form"
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        const fd = new FormData(e.currentTarget)
        start(async () => {
          const r = await safeCall(() => submitVolunteer(fd), { ok: false, message: NET_ERR }, fd)
          setState(r)
          if (r.errors?.telegram && fd.get('tgToken') && !obunaYozuvi(r.errors.telegram)) setTgSon((n) => n + 1) // tasdiq eskirgan yoki ishlatilgan
          if (r.ok) tozala()
          else setXatolik((n) => n + 1)
        })
      }}
    >
      <p className="az-form-title">Volontyorlikka ariza</p>
      <TelegramTasdiq shakl="volontyor" key={tgSon} majburiy obuna="ariza" err={err('telegram')} onHolat={setRaqamsiz} izoh="O‘z Telegram hisobingiz orqali tasdiqlang: telefon raqamingiz undan olinadi. Ariza natijasi va volontyor guvohnomangiz ham shu yerga keladi." />
      <ShaxsMaydonlari err={err} tozala={(k) => state?.errors?.[k] && setState({ ...state, errors: { ...state.errors, [k]: undefined } })} />
      {!raqamsiz && (
        <label className="az-field">
          <span>
            Telefon <i aria-hidden="true">*</i>
          </span>
          <input name="phone" type="tel" inputMode="tel" autoComplete="tel" required placeholder="+998 90 123 45 67" onBlur={(e) => { e.target.value = telefonKorinish(e.target.value) }} aria-invalid={err('phone') ? true : undefined} />
          {err('phone') && <small className="az-err">{err('phone')}</small>}
        </label>
      )}
      <JoyMaydoni ottlar={ottlar} err={err('place')} tozala={() => state?.errors?.place && setState({ ...state, errors: { ...state.errors, place: undefined } })} />
      <fieldset className="vl-pick">
        <legend>
          Yo‘nalishlar <i aria-hidden="true">*</i>
        </legend>
        <div>
          {DIRS.map((d) => (
            <label key={d.id} className="vl-pill">
              <input
                type="checkbox"
                name="dirs"
                value={d.id}
                checked={picked.includes(d.id)}
                aria-invalid={err('dirs') ? true : undefined}
                onChange={() => toggle(d.id)}
              />
              <span>{d.t}</span>
            </label>
          ))}
        </div>
        {err('dirs') && <small className="az-err" role="alert">{err('dirs')}</small>}
      </fieldset>
      <label className="az-field">
        <span>Bandlik vaqti</span>
        <select name="time" defaultValue="">
          <option value="">Tanlang</option>
          {TIMES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </label>
      <label className="az-field">
        <span>Tajriba va qiziqishlar</span>
        <textarea name="about" rows={3} maxLength={1000} />
      </label>
      <SuratField majburiy err={err('photo')} />
      <input
        type="text"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        className="az-hp"
        aria-hidden="true"
      />
      <label className="az-check">
        <input type="checkbox" name="agree" required aria-invalid={err('agree') ? true : undefined} />
        <span>
          Shaxsiy ma’lumotlarim volontyorlik faoliyatini tashkil etish maqsadida qayta ishlanishiga
          roziman.{' '}
          <a href={LAW.url} target="_blank" rel="noopener noreferrer">
            Volontyorlik faoliyati to‘g‘risidagi qonun
          </a>
        </span>
      </label>
      {err('agree') && <small className="az-err">{err('agree')}</small>}
      <Xatolar state={state} />
      <button type="submit" className="btn btn-primary" disabled={pending || !tayyor}>
        {pending ? 'Yuborilmoqda…' : 'Arizani yuborish'}
        <span className="ic">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </span>
      </button>
    </form>
  )
}

/**
 * Sahifaning interaktiv qismi: yönalişlar, test va ariza şakli bitta holatga ega —
 * yönaliş yoki test natijasidan “Ariza beriş” bosilsa, şaklda şu yönaliş belgilanib, şaklga ötiladi.
 * `steps` — test va şakl orasidagi “Volontyor böliş tartibi” bölimi (server komponent).
 */
export function VolInteractive({ steps, dirs, page, ottlar }: { steps: ReactNode; dirs: VolDir[]; page: Page; ottlar: Hudud[] }) {
  const [picked, setPicked] = useState<string[]>([])
  const formRef = useRef<HTMLElement>(null)
  const pick = (id: string) => {
    setPicked((p) => (p.includes(id) ? p : [...p, id]))
    smoothScroll(formRef.current, { block: 'start' })
  }
  return (
    <PageCtx.Provider value={page}>
    <DirsCtx.Provider value={dirs}>
      <section className="sec">
        <div className="wrap">
          <div className="sec-head">
            <h2 className="h2">Volontyorlik yo‘nalishlari</h2>
          </div>
          <Directions onPick={pick} />
        </div>
      </section>
      <section className="sec">
        <div className="wrap">
          <div className="sec-head">
            <h2 className="h2">Sizga mos yo‘nalishni aniqlang</h2>
          </div>
          <Quiz onPick={pick} />
        </div>
      </section>
      {steps}
      <section className="sec" ref={formRef} id="ariza">
        <div className="wrap vl-form-wrap">
          <div className="vl-form-side">
            <h2 className="h2">Ariza berish</h2>
            <p>
              Ariza Kengashda ko‘rib chiqiladi. Volontyorlikka ariza 16 yoshga to‘lgan va 35 yoshdan oshmagan
              shaxslardan qabul qilinadi; favqulodda vaziyatlar yo‘nalishida faqat 18 yoshga to‘lgan
              volontyorlar ishtirok etadi. Tasdiqlangan volontyorga guvohnoma beriladi.
            </p>
          </div>
          <VolForm picked={picked} setPicked={setPicked} ottlar={ottlar} />
        </div>
      </section>
    </DirsCtx.Provider>
    </PageCtx.Provider>
  )
}
