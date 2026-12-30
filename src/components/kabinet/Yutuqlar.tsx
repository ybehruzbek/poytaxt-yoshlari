'use client'

import { useRouter } from 'next/navigation'
import { useRef, useState, useTransition } from 'react'

import { yutuqOchir, yutuqQosh } from '@/app/(frontend)/actions/kabinet'
import { TIL_DARAJASI, TILLAR, YUTUQ_GURUHI, YUTUQ_HOLATI, YUTUQ_TURI, yutuqGuruhi, type YutuqHolati } from '@/lib/kabinet/yutuq-turi'
import { NET_ERR, safeCall } from '@/lib/net'

import { Belgi, BOLIMLAR, YUKLA } from './bolimlar'

type Y = { id: number; status: YutuqHolati; kind: string; title: string; izoh: string; fayl: boolean; link: string; qaror: string; sabab: string }
const FAYL_MAX = 10 * 1024 * 1024

const OYLAR = ['Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun', 'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr']

/** Oy va yil: brauzerning o‘z oy tanlagichi hamma joyda ishlamaydi va qurilma tilida chiqadi */
function OyTanlash({ name, t, oy, davom }: { name: string; t: string; oy: string; davom?: boolean }) {
  const yil = Number(oy.slice(0, 4))
  const [o, setO] = useState('')
  const [y, setY] = useState(String(yil))
  return (
    <div className="az-field">
      <span>{t}</span>
      <div className="kbn-oy">
        <select aria-label={`${t}: oy`} required={!davom} value={o} onChange={(e) => setO(e.target.value)}>
          <option value="" disabled={!davom}>
            {davom ? 'Davom etmoqda' : 'Oy'}
          </option>
          {OYLAR.map((x, i) => (
            <option key={x} value={String(i + 1).padStart(2, '0')}>
              {x}
            </option>
          ))}
        </select>
        <select aria-label={`${t}: yil`} value={y} disabled={davom && !o} onChange={(e) => setY(e.target.value)}>
          {Array.from({ length: 40 }, (_, i) => yil - i).map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </div>
      <input type="hidden" name={name} value={o ? `${y}-${o}` : ''} />
    </div>
  )
}

/** Yutuqlar ro‘yxati va qo‘shish shakli. Har bir yutuqda kim tasdiqlagani aniq ko‘rinadi */
export function Yutuqlar({ l, yil, oy, guvohnomali }: { l: Y[]; yil: number; oy: string; guvohnomali: boolean }) {
  const router = useRouter()
  const shakl = useRef<HTMLFormElement>(null)
  const [ochiq, setOchiq] = useState(false)
  const [tur, setTur] = useState('')
  const [kind, setKind] = useState('')
  const [fayl, setFayl] = useState('')
  const [xabar, setXabar] = useState<{ ok: boolean; message: string } | null>(null)
  const [sora, setSora] = useState<number | null>(null)
  const [pending, start] = useTransition()
  const bajar = (f: () => Promise<{ ok: boolean; message: string }>, keyin?: () => void, fd?: FormData) =>
    start(async () => {
      const r = await safeCall(f, { ok: false, message: NET_ERR }, fd)
      setXabar(r)
      if (!r.ok) return
      keyin?.()
      router.refresh()
    })
  return (
    <>
      <div className="kbn-ust">
        {l.length > 0 && (
          <div className="kbn-tab" role="group" aria-label="Yutuq turi">
            {[{ v: '', t: 'Hammasi' }, ...YUTUQ_GURUHI].map((t) => (
              <button key={t.v} type="button" aria-pressed={tur === t.v} onClick={() => setTur(t.v)}>
                {t.t}
              </button>
            ))}
          </div>
        )}
        {!ochiq && (
          <button type="button" className="btn btn-primary" onClick={() => { setOchiq(true); setKind(tur && tur !== 'yutuq' ? tur : ''); setXabar(null) }}>
            Qo‘shish
          </button>
        )}
      </div>
      {xabar && (
        <p className={xabar.ok ? 'az-korinish' : 'az-msg'} role={xabar.ok ? 'status' : 'alert'}>
          {xabar.message}
        </p>
      )}
      {ochiq && (
        <form
          method="post"
          ref={shakl}
          className="kbn-k az-form kbn-shakl"
          onSubmit={(e) => {
            e.preventDefault()
            const fd = new FormData(e.currentTarget)
            const f = fd.get('file')
            if (f instanceof File && f.size > FAYL_MAX) return setXabar({ ok: false, message: 'Fayl hajmi 10 MB dan oshmasin.' })
            bajar(() => yutuqQosh(fd), () => { setOchiq(false); setFayl('') }, fd)
          }}
        >
          <h3>Yangi ma’lumot</h3>
          <label className="az-field">
            <span>Turi</span>
            <select name="kind" required value={kind} onChange={(e) => setKind(e.target.value)}>
              <option value="" disabled>
                Tanlang
              </option>
              {YUTUQ_TURI.map((t) => (
                <option key={t.v} value={t.v}>
                  {t.t}
                </option>
              ))}
            </select>
          </label>
          {kind === 'til' ? (
            <>
              <div className="az-row">
                <label className="az-field">
                  <span>Til</span>
                  <select name="til" required defaultValue="">
                    <option value="" disabled>
                      Tanlang
                    </option>
                    {TILLAR.map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                </label>
                <label className="az-field">
                  <span>Darajasi</span>
                  <select name="level" required defaultValue="">
                    <option value="" disabled>
                      Tanlang
                    </option>
                    {TIL_DARAJASI.map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="az-field">
                <span>Sertifikat (ixtiyoriy)</span>
                <input name="sert" maxLength={60} placeholder="IELTS 7.5" />
              </label>
            </>
          ) : kind === 'tajriba' ? (
            <>
              <label className="az-field">
                <span>Vazifangiz</span>
                <input name="title" required minLength={3} maxLength={100} placeholder="Dizayner, amaliyotchi" />
              </label>
              <label className="az-field">
                <span>Tashkilot</span>
                <input name="org" required minLength={2} maxLength={120} />
              </label>
              <div className="az-row">
                <OyTanlash name="from" t="Boshlangan oyi" oy={oy} />
                <OyTanlash name="to" t="Tugagan oyi" oy={oy} davom />
              </div>
            </>
          ) : kind === 'konikma' ? (
            <label className="az-field">
              <span>Ko‘nikma</span>
              <input name="title" required minLength={2} maxLength={80} placeholder="Grafik dizayn" />
            </label>
          ) : (
            kind && (
              <div className="az-row kbn-nomyil">
                <label className="az-field">
                  <span>Nomi</span>
                  <input name="title" required minLength={5} maxLength={160} placeholder="Respublika fan olimpiadasi, 2-o‘rin" />
                </label>
                <label className="az-field">
                  <span>Yili</span>
                  <select name="year" defaultValue={yil}>
                    {Array.from({ length: 20 }, (_, i) => yil - i).map((y) => (
                      <option key={y}>{y}</option>
                    ))}
                  </select>
                </label>
              </div>
            )
          )}
          <label className="az-field">
            <span>Izoh (ixtiyoriy)</span>
            <textarea name="text" rows={3} maxLength={600} />
          </label>
          <p className="az-izoh kbn-dalil">Dalil biriktirsangiz, Kengash uni tekshirib, ma’lumotni tasdiqlaydi. Hujjat, havola yoki ikkalasini ham berish mumkin.</p>
          <label className="az-field">
            <span>Dalil havolasi (ixtiyoriy)</span>
            <input name="link" inputMode="url" maxLength={300} placeholder="Maqola, loyiha yoki sertifikat sahifasi" />
          </label>
          <label className={fayl ? 'az-yukla is-bor kbn-fayl' : 'az-yukla kbn-fayl'}>
            <span>
              <b>{fayl || 'Diplom yoki sertifikatni biriktirish'}</b>
              <small>PDF, JPG, PNG yoki WEBP, 10 MB gacha</small>
            </span>
            <input type="file" name="file" accept=".pdf,.jpg,.jpeg,.png,.webp" onChange={(e) => setFayl(e.target.files?.[0]?.name ?? '')} />
          </label>
          <div className="kbn-nlar">
            <button type="submit" className="btn btn-primary" disabled={pending}>
              {pending ? 'Saqlanmoqda…' : 'Saqlash'}
            </button>
            <button type="button" className="btn btn-ghost" disabled={pending} onClick={() => setOchiq(false)}>
              Bekor qilish
            </button>
          </div>
        </form>
      )}
      <section className="kbn-k">
        {l.length ? (
          <ul className="kbn-l">
            {l
              .filter((y) => !tur || yutuqGuruhi(y.kind) === tur)
              .map((y) => (
                <li key={y.id}>
                  <span className="kbn-ic">
                    <Belgi d={BOLIMLAR[4].d} />
                  </span>
                  <div>
                    <b>{y.title}</b>
                    <small>{y.izoh}</small>
                    {y.status === 'qabul' && (
                      <small>
                        Kengash tasdiqlagan{y.qaror && `: ${y.qaror}`}. Asosi: {[y.fayl && 'hujjat', y.link && 'havola'].filter(Boolean).join(' va ')}
                      </small>
                    )}
                    {y.sabab && <small className="kbn-sabab">Sababi: {y.sabab}</small>}
                    <small className="kbn-amal">
                      {y.fayl && (
                        <a href={`/api/kabinet/yutuq/${y.id}`} target="_blank" rel="noopener noreferrer">
                          Hujjatni ochish
                        </a>
                      )}
                      {y.link && (
                        <a href={y.link} target="_blank" rel="noopener noreferrer nofollow">
                          Havolani ochish
                        </a>
                      )}
                      {sora === y.id ? (
                        <>
                          <button type="button" disabled={pending} onClick={() => bajar(() => yutuqOchir(y.id), () => setSora(null))}>
                            Ha, o‘chirilsin
                          </button>
                          <button type="button" onClick={() => setSora(null)}>
                            Yo‘q
                          </button>
                        </>
                      ) : (
                        <button type="button" onClick={() => setSora(y.id)}>
                          O‘chirish
                        </button>
                      )}
                    </small>
                  </div>
                  <span className={`kbn-n is-${YUTUQ_HOLATI[y.status].c}`}>{YUTUQ_HOLATI[y.status].t}</span>
                </li>
              ))}
          </ul>
        ) : (
          <p>Yutuq, ko‘nikma, til va tajribangizni qo‘shing. Ular portfolioda ham chiqadi.</p>
        )}
      </section>
      {(guvohnomali || l.length > 0) && (
        <section className="kbn-k kbn-port">
          <div>
            <h3>Portfolio</h3>
            <p>Guvohnomalar, tadbirlar, soatlar va yutuqlar bitta PDF hujjatda. Kengash tasdiqlagan yutuqlar alohida belgilanadi.</p>
          </div>
          <a className="btn btn-primary" href="/api/kabinet/portfolio" download>
            <Belgi d={YUKLA} />
            PDF yuklab olish
          </a>
        </section>
      )}
    </>
  )
}
