'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import { koordinatorJavob, takrorArizaOtkaz } from '@/app/(frontend)/actions/officer'
import { ArizaJoyi, type JoyRoyxat, type JoyT } from '@/components/yetakchi/Tahrir'
import { NET_ERR, safeCall } from '@/lib/net'

import { KoordinatorKarta, type KoordinatorMalumot } from './KoordinatorKarta'

type Ariza = KoordinatorMalumot & { id: number; kurs: string; talim: string; telefon: string; sana: string; surat: boolean; joy: JoyT; hamkasb?: { soni: number; kim: string } | null; takror?: { nom: string; raqam: string; otadi: boolean; farq: { k: string; t: string; eski: string; yangi: string }[] } | null }

/** Yetakchi o‘z tashkilotidagi koordinatorlarning arizasini tasdiqlaydi yoki rad etadi */
export function Koordinatorlar({ arizalar, royxat }: { arizalar: Ariza[]; royxat: JoyRoyxat }) {
  const router = useRouter()
  const [xabar, setXabar] = useState<{ t: string; ok: boolean } | null>(null)
  const [rad, setRad] = useState<number | null>(null)
  const [band, setBand] = useState<number | null>(null)
  const [tahrir, setTahrir] = useState<number | null>(null)
  const [pending, start] = useTransition()
  const [sabab, setSabab] = useState('')
  const javob = (id: number, ha: boolean, sababi = sabab) => bajar(id, () => koordinatorJavob(id, ha, sababi))
  const bajar = (id: number, f: () => Promise<{ ok: boolean; message: string }>) => {
    setBand(id)
    start(async () => {
      const r = await safeCall(f, { ok: false, message: NET_ERR })
      setXabar({ t: r.message, ok: r.ok })
      if (r.ok) setRad(null)
      router.refresh()
    })
  }
  return (
    <div>
      {xabar && (
        <p className={xabar.ok ? 'kb-xabar' : 'kb-xabar is-xato'} role="status">
          {xabar.t}
        </p>
      )}
      {arizalar.length === 0 ? (
        <p className="kb-bosh">Ko‘rib chiqilishi kerak bo‘lgan ariza yo‘q. Yangi ariza kelganda Telegram orqali xabar beramiz.</p>
      ) : (
        <div className="kb-l">
          {arizalar.map((a) => (
            <KoordinatorKarta
              key={a.id}
              a={a}
              surat={a.surat ? `/api/kabinet/koordinator/${a.id}` : undefined}
              malumot={[
                ['Darajasi', a.joy.post === 'yonalish' ? `${a.joy.ott} yoshlar kengashi` : 'Faqat shu fakultet'],
                ['Kursi', a.kurs],
                ['Ta’lim yo‘nalishi', a.talim],
                ['Saylangan sana', a.sana],
                ['Telefon', a.telefon],
              ]}
              pastki={
                a.takror ? (
                  <div className="kb-takror">
                    <b>Bu odam allaqachon koordinator</b>
                    <p>{a.takror.otadi ? `${a.takror.nom}, ${a.takror.raqam}. ` : 'Uning guvohnomasi boshqa Telegram hisobiga yoki boshqa tashkilotga tegishli. '}Bir vaqtda bitta koordinatorlik mumkin, shuning uchun bu ariza Kengashga yuborilmaydi.</p>
                    {a.takror.otadi && (a.takror.farq.length ? (
                      <dl>{a.takror.farq.map((f) => <div key={f.k}><dt>{f.t}</dt><dd>{f.eski && <><s>{f.eski}</s> → </>}{f.yangi || 'olib tashlanadi'}</dd></div>)}</dl>
                    ) : <p>Arizadagi ma’lumot guvohnomadagi bilan bir xil.</p>)}
                  </div>
                ) : <>
                  {a.hamkasb && <p className="kb-band">{`Bu ${a.belgi === 'bosh' ? 'fakultetda' : 'yo‘nalishda'} Siz tasdiqlagan yana ${a.hamkasb.soni} nafar koordinator bor: ${a.hamkasb.kim}.`} <span>Koordinatorlar soni cheklanmagan, qarorni o‘zingiz qabul qilasiz.</span></p>}
                  <ArizaJoyi id={a.id} j={a.joy} l={royxat} ochildi={(x) => setTahrir(x ? a.id : null)} />
                </>
              }
            >
              {/* daraja saqlanmasdan ariza eski holicha tasdiqlanib ketmasin */}
              {a.takror ? (
                <>
                  {a.takror.otadi && a.takror.farq.length > 0 && (
                    <button type="button" className="kb-t is-ha" disabled={pending} onClick={() => bajar(a.id, () => takrorArizaOtkaz(a.id))}>
                      {pending && band === a.id ? 'Bajarilmoqda…' : 'Guvohnomasini yangilash'}
                    </button>
                  )}
                  <button type="button" className="kb-t is-rad" disabled={pending} onClick={() => javob(a.id, false, 'Ortiqcha ariza')}>
                    Arizani yopish
                  </button>
                </>
              ) : tahrir === a.id ? null : rad === a.id ? (
                <>
                  <label>
                    Rad etish sababi (arizachiga yuboriladi)
                    <textarea value={sabab} maxLength={300} onChange={(e) => setSabab(e.target.value)} placeholder="Masalan: bu yo‘nalishga boshqa koordinator saylangan" />
                  </label>
                  <button type="button" className="kb-t is-rad-ha" disabled={pending || sabab.trim().length < 5} onClick={() => javob(a.id, false)}>
                    Ha, rad etish
                  </button>
                  <button type="button" className="kb-t is-oddiy" disabled={pending} onClick={() => setRad(null)}>
                    Bekor qilish
                  </button>
                </>
              ) : (
                <>
                  <button type="button" className="kb-t is-ha" disabled={pending} onClick={() => javob(a.id, true)}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="m5 12.5 4.5 4.5L19 7.5" />
                    </svg>
                    {pending && band === a.id ? 'Yuborilmoqda…' : 'Tasdiqlash'}
                  </button>
                  <button type="button" className="kb-t is-rad" disabled={pending} onClick={() => (setSabab(''), setRad(a.id))}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
                      <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />
                    </svg>
                    Rad etish
                  </button>
                </>
              )}
            </KoordinatorKarta>
          ))}
        </div>
      )}
    </div>
  )
}
