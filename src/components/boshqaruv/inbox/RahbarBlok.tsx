'use client'

import { SanaVaqt } from '../form/Pickers'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import type { Rahbar } from '@/lib/boshqaruv/inbox'
import { bekorQil, kabinetParol, radEt, sahifaSuratiOlib, tasdiqla } from '@/lib/boshqaruv/officer-actions'
import type { Kirish } from '@/lib/guvohnoma/kabinet'
import { HOLAT } from '@/lib/guvohnoma/daraja'
import { YETAKCHI_EMAS } from '@/lib/guvohnoma/lavozim'
import { rahbarMuddati } from '@/lib/guvohnoma/muddat'

import { xato } from '../amal'
import { Icon } from '../Icon'
import { Karta } from './Karta'
import { SuratAmali } from './SuratAmali'
import { RahbarTahrir } from './RahbarTahrir'

type P = { id: number; status: string; r: Rahbar; isAdmin: boolean; say: (t: string, bad?: boolean) => void; copy: (v: string) => void; /** qaror qabul qilindi: yozuv ochiq varaqdan ketsa, keyingisi ochiladi */
  tugadi: (status: string, xabar: string) => void }

/** Ko‘p uchraydigan sabablar: tanlangani arizachiga shu holicha yuboriladi */
const RAD_SABABI = ['Arizadagi ma’lumotlar tasdiqlanmadi', 'Oliy ta’lim tashkiloti yoki bo‘linma noto‘g‘ri ko‘rsatilgan', 'Saylangan sana noto‘g‘ri ko‘rsatilgan', 'Surat talabga mos emas']
const BOSHQA = 'boshqa'

/** Yetakchi yoki koordinator arizasi: tasdiqlash (sana va muddat bilan), rad etish, berilgan guvohnomani bekor qilish */
export function RahbarBlok({ id, status, r, isAdmin, say, copy, tugadi }: P) {
  const router = useRouter()
  const [sana, setSana] = useState(r.sana)
  const [muddat, setMuddat] = useState(r.muddat)
  const [sora, setSora] = useState(false)
  const [tahrir, setTahrir] = useState(false)
  const [sabab, setSabab] = useState('')
  const [matn, setMatn] = useState('')
  const radSababi = (sabab === BOSHQA ? matn : sabab).replace(/\s+/g, ' ').trim()
  const [kirish, setKirish] = useState<Kirish | null>(null)
  const [pending, start] = useTransition()
  const bajar = (f: () => Promise<{ ok: boolean; message: string }>, keyin?: (xabar: string) => void) =>
    start(async () => {
      const x = await f().catch(xato)
      if (x.ok && keyin) return keyin(x.message)
      say(x.message, !x.ok)
      if (x.ok || !keyin) setSora(false)
      router.refresh()
    })
  const yangiParol = () =>
    start(async () => {
      const x = await kabinetParol(id).catch(() => ({ ok: false, message: 'Aloqa uzildi. Qayta urinib ko‘ring.', kirish: undefined }))
      say(x.message, !x.ok)
      if (x.kirish) setKirish(x.kirish)
    })
  const berilgan = status === 'qabul' && !!r.raqam
  const tasdiqSora = (savol: string, ha: string, f: () => Promise<{ ok: boolean; message: string }>) => (
    <span className="pub-confirm">
      {savol}
      <button type="button" className="btn btn-sm btn-red" disabled={pending} onClick={() => bajar(f)}>
        {ha}
      </button>
      <button type="button" className="btn btn-sm btn-ghost" onClick={() => setSora(false)}>
        Yo‘q
      </button>
    </span>
  )

  return (
    <div className="ix__block ix__guv">
      <h3>{berilgan ? 'Guvohnoma' : 'Qaror'}</h3>
      <div className="ix__guv-bosh">
        {/* eslint-disable-next-line @next/next/no-img-element -- maxfiy fayl, faqat xodim sessiyasi bilan ochiladi */}
        {r.surat && <img src={r.surat} alt="Arizachining surati" width={84} height={112} />}
        <div>
          {berilgan && r.holat ? (
            <>
              <b>{r.raqam}</b>
              <span className={`pill t-${r.holat === 'haqiqiy' ? 'green' : 'pink'}`}>{HOLAT[r.holat].t}</span>
            </>
          ) : (
            <span className={`pill t-${status === 'rad' ? 'pink' : 'orange'}`}>{status === 'rad' ? 'Rad etilgan' : 'Berilmagan'}</span>
          )}
          {berilgan && isAdmin && <SuratAmali tur="rahbar" id={id} suratId={r.bekor ? null : r.suratId} yopiq={r.suratYopiq} say={say} />}
          {!berilgan && (
            <dl className="ix__qisqa">
              {r.qisqa.map((x) => (
                <div key={x.t}>
                  <dt>{x.t}</dt>
                  <dd>{x.v}</dd>
                </div>
              ))}
            </dl>
          )}
          {r.tosiq && status !== 'rad' && <p className="ix__tosiq">{r.tosiq}</p>}
          {r.ogoh.map((o) => (
            <p key={o}>{o}</p>
          ))}
          {!isAdmin && <p>Guvohnomani administrator tasdiqlaydi va bekor qiladi.</p>}
        </div>
      </div>

      {r.kabinet && (
        <div className="ix__kabinet">
          <h4>Yetakchi kabineti</h4>
          {kirish ? (
            <>
              <dl>
                <div>
                  <dt>Manzil</dt>
                  <dd>{kirish.manzil}</dd>
                </div>
                <div>
                  <dt>Login</dt>
                  <dd>{kirish.login}</dd>
                </div>
                <div>
                  <dt>Parol</dt>
                  <dd>{kirish.parol}</dd>
                </div>
              </dl>
              <p>{kirish.telegram ? 'Yetakchining Telegramiga ham yuborildi.' : 'Parolni faqat yetakchining o‘ziga bering.'} Parol faqat hozir ko‘rinadi.</p>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => copy(`${kirish.manzil}\nLogin: ${kirish.login}\nParol: ${kirish.parol}`)}>
                <Icon name="copy" size={16} />
                Nusxa olish
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setKirish(null)}>
                Yashirish
              </button>
            </>
          ) : (
            <>
              <p>
                {r.kabinet.berilgan
                  ? r.kabinet.ozi
                    ? `Parolni yetakchi o‘zi qo‘ygan: ${r.kabinet.berilgan}.`
                    : `Login va parol berilgan: ${r.kabinet.berilgan}. Yetakchi hali o‘z parolini qo‘ymagan.`
                  : 'Login va parol hali berilmagan.'}
              </p>
              {r.kabinet.berilgan && <p>Amaldagi parolni hech kim ko‘ra olmaydi. Yetakchi uni unutgan bo‘lsa, kabinetga Telegram orqali kiradi yoki unga yangi parol yaratiladi. Yangi parol eskisini bekor qiladi.</p>}
              <div className="ix__guv-amal">
                <button type="button" className="btn btn-ghost btn-sm" disabled={pending} onClick={yangiParol}>
                  {r.kabinet.berilgan ? 'Yangi parol yaratish' : 'Login va parol yaratish'}
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {r.sahifaSurati && (
        <div className="ix__guv-bosh">
          {/* eslint-disable-next-line @next/next/no-img-element -- maxfiy fayl, faqat xodim sessiyasi bilan ochiladi */}
          <img src={r.sahifaSurati} alt="Yoshlar kengashi sahifasidagi surat" width={84} height={112} />
          <div>
            <p>Yetakchi yoshlar kengashi sahifasiga shu suratni qo‘ygan.</p>
            {isAdmin && (
              <button type="button" className="btn btn-ghost btn-sm" disabled={pending} onClick={() => bajar(() => sahifaSuratiOlib(id))}>
                Olib tashlash
              </button>
            )}
          </div>
        </div>
      )}

      {berilgan && <Karta tur="rahbar" id={id} v={r.raqam!} bekor={r.bekor} />}

      {tahrir && r.tahrir && <RahbarTahrir key={r.tahrir.korilgan} id={id} raqam={r.raqam} t={r.tahrir} say={say} yop={() => setTahrir(false)} />}

      {!tahrir && !berilgan && isAdmin && !r.tosiq && (
        <div className="ix__guv-sana">
          <div>
            <span>{r.sanaNomi}</span>
            <SanaVaqt
              value={sana}
              onChange={(v) => {
                setSana(v)
                if (v) setMuddat(rahbarMuddati(r.post, v))
              }}
            />
          </div>
          <div>
            <span>Amal qilish muddati</span>
            <SanaVaqt value={muddat} onChange={setMuddat} />
          </div>
        </div>
      )}

      {!tahrir && <div className="ix__guv-amal">
        {!berilgan && isAdmin && (
          <>
            {!r.tosiq && <button type="button" className="btn btn-primary btn-sm" disabled={pending} onClick={() => bajar(() => tasdiqla(id, sana, muddat, r.birlik), (m) => tugadi('qabul', m))}>
              <Icon name="check" size={16} />
              {pending ? 'Bajarilmoqda…' : 'Tasdiqlash va guvohnoma berish'}
            </button>}
            {status !== 'rad' &&
              !sora && (
                <button type="button" className="ix__del" onClick={() => setSora(true)}>
                  Rad etish
                </button>
              )}
          </>
        )}
        {berilgan && (
          <>
            {r.sahifa && <><a className="btn btn-ghost btn-sm" href={r.sahifa} target="_blank" rel="noopener noreferrer">
              <Icon name="ext" size={16} />
              Guvohnomani ochish
            </a>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => copy(`${window.location.origin}${r.sahifa}`)}>
              <Icon name="copy" size={16} />
              Egasi uchun havola
            </button></>}
            <a className="btn btn-ghost btn-sm" href={r.tekshiruv} target="_blank" rel="noopener noreferrer">
              <Icon name="ext" size={16} />
              Tekshiruv sahifasi
            </a>
            {isAdmin &&
              (r.bekor ? (
                <button type="button" className="btn btn-ghost btn-sm" disabled={pending} onClick={() => bajar(() => bekorQil(id, false))}>
                  Guvohnomani tiklash
                </button>
              ) : sora ? (
                tasdiqSora('Guvohnoma bekor qilinsinmi?', 'Ha, bekor qilish', () => bekorQil(id, true))
              ) : (
                <button type="button" className="ix__del" onClick={() => setSora(true)}>
                  Bekor qilish
                </button>
              ))}
          </>
        )}
        {r.tahrir && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => (setSora(false), setTahrir(true))}>
            <Icon name="pen" size={16} />
            Ma’lumotlarni tuzatish
          </button>
        )}
      </div>}
      {!berilgan && isAdmin && status !== 'rad' && sora && (
        <div className="ix__tasdiq">
          <p>{sabab === YETAKCHI_EMAS ? 'Arizachiga botda shunday javob boradi: u yoshlar yetakchisi emas, shu sababli yetakchi guvohnomasi berilmaydi. U faoliyat turini botning o‘zida tanlaydi va arizasi yetakchisining kabinetiga o‘tadi.' : 'Rad etish sababi arizachiga yuboriladi.'}</p>
          <select className="inp" aria-label="Rad etish sababi" value={sabab} onChange={(e) => setSabab(e.target.value)}>
            <option value="">Sababni tanlang</option>
            {(r.yetakchi ? [YETAKCHI_EMAS, ...RAD_SABABI] : RAD_SABABI).map((s) => (
              <option key={s}>{s}</option>
            ))}
            <option value={BOSHQA}>Boshqa sabab</option>
          </select>
          {sabab === BOSHQA && <input className="inp" aria-label="Sabab matni" placeholder="Sababni yozing" maxLength={200} value={matn} onChange={(e) => setMatn(e.target.value)} />}
          <button type="button" className="btn btn-sm btn-red" disabled={pending || radSababi.length < 5} onClick={() => bajar(() => radEt(id, radSababi), (m) => tugadi('rad', m))}>
            {pending ? 'Bajarilmoqda…' : 'Rad etish va sababini yuborish'}
          </button>
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => setSora(false)}>
            Ortga
          </button>
        </div>
      )}
    </div>
  )
}
