'use client'

import { useRouter } from 'next/navigation'
import { type ReactNode, useState, useTransition } from 'react'

import { tuzilmaAriza, tuzilmaSaqla } from '@/app/(frontend)/actions/tuzilma'
import { NET_ERR, safeCall } from '@/lib/net'
import { ISHLAR_MAX, QAMROV, type Qamrov, TUZILMA_TURI, YONALISH } from '@/lib/tuzilma/tur'

export type TuzilmaQiymat = { id: number; name: string; kind: string; direction: string; scope: string; place: string; goal: string; works: string[]; founded: number; size: number; meeting: string; open: boolean; telegram: string; instagram: string; help: string; headRole: string; headSince: number; headPublic: boolean; deputy: string; deputyPhone: string; logo: boolean }

/** Tuzilma shakli: yangi ariza, tuzatish yoki (`faqatFaoliyat`) ro‘yxatdan o‘tgan tuzilma sahifasini yangilash */
export function TuzilmaShakli({ q, ottlar = [], yil, rahbar, joy = '', orqaga, faqatFaoliyat }: { q?: TuzilmaQiymat; ottlar?: string[]; yil: number; rahbar: string; /** rahbarning o‘z tashkiloti */ joy?: string; orqaga: string; faqatFaoliyat?: boolean }) {
  const router = useRouter()
  const [xato, setXato] = useState<Record<string, string>>({})
  const [xabar, setXabar] = useState<{ ok: boolean; message: string } | null>(null)
  const [scope, setScope] = useState<Qamrov>((q?.scope as Qamrov) ?? 'ott')
  const [logo, setLogo] = useState('')
  const [pending, start] = useTransition()
  const M = ({ n, t, izoh, kerak, children }: { n: string; t: string; izoh?: string; kerak?: boolean; children: ReactNode }) => (
    <label className="az-field">
      <span>{t}{kerak && <i aria-hidden="true"> *</i>}</span>
      {children}
      {izoh && <small className="az-izoh">{izoh}</small>}
      {xato[n] && <em className="az-err" role="alert">{xato[n]}</em>}
    </label>
  )
  const p = (n: string) => ({ name: n, 'aria-invalid': !!xato[n] || undefined })
  const yillar = (dan: number) => Array.from({ length: yil - dan + 1 }, (_, i) => yil - i)
  return (
    <form
      method="post"
      className="az-form is-uzun tz-form"
      noValidate
      onChange={(e) => {
        // to‘ldirilgan maydon ostidagi xato darhol yo‘qoladi
        const n = (e.target as unknown as HTMLInputElement).name
        if (n && xato[n]) setXato(({ [n]: _, ...q }) => q)
      }}
      onSubmit={(e) => {
        e.preventDefault()
        const f = e.currentTarget
        const fd = new FormData(f)
        start(async () => {
          const r = await safeCall(() => (faqatFaoliyat ? tuzilmaSaqla(fd) : tuzilmaAriza(fd)), { ok: false, message: NET_ERR, errors: {} } as Awaited<ReturnType<typeof tuzilmaAriza>>, fd)
          setXato(r.errors ?? {})
          setXabar(r)
          if (!r.ok) return void setTimeout(() => f.querySelector<HTMLElement>('[aria-invalid=true]')?.focus(), 50)
          if (faqatFaoliyat) return router.refresh()
          router.push(orqaga)
          router.refresh()
        })
      }}
    >
      {q && <input type="hidden" name="id" value={q.id} />}
      {!faqatFaoliyat && (
        <fieldset className="tz-qism">
          <legend>Tuzilma haqida</legend>
          {M({ n: 'name', t: 'To‘liq nomi', kerak: true, izoh: 'Guvohnomada shu nom yoziladi, masalan: “Ochiq fikr” debat klubi', children: <input {...p('name')} maxLength={120} defaultValue={q?.name} /> })}
          <div className="az-row">
            {M({ n: 'kind', t: 'Turi', kerak: true, children: <select {...p('kind')} defaultValue={q?.kind ?? ''}><option value="" disabled>Tanlang</option>{TUZILMA_TURI.map((x) => <option key={x.v} value={x.v}>{x.t}</option>)}</select> })}
            {M({ n: 'direction', t: 'Asosiy yo‘nalishi', kerak: true, children: <select {...p('direction')} defaultValue={q?.direction ?? ''}><option value="" disabled>Tanlang</option>{YONALISH.map((x) => <option key={x.v} value={x.v}>{x.t}</option>)}</select> })}
          </div>
          {M({ n: 'scope', t: 'Qayerda faoliyat yuritadi', kerak: true, children: <select {...p('scope')} value={scope} onChange={(e) => setScope(e.target.value as Qamrov)}>{QAMROV.map((x) => <option key={x.v} value={x.v}>{x.t}</option>)}</select> })}
          {scope === 'ott' && M({ n: 'place', t: 'Oliy ta’lim tashkiloti', kerak: true, children: <select {...p('place')} defaultValue={q?.place || (ottlar.includes(joy) ? joy : '')}><option value="" disabled>Ro‘yxatdan tanlang</option>{ottlar.map((x) => <option key={x}>{x}</option>)}</select> })}
          <div className="az-row">
            {M({ n: 'founded', t: 'Tashkil topgan yili', kerak: true, children: <select {...p('founded')} defaultValue={q?.founded ?? ''}><option value="" disabled>Tanlang</option>{yillar(1990).map((x) => <option key={x}>{x}</option>)}</select> })}
            {M({ n: 'size', t: 'Faol a’zolari soni', kerak: true, children: <input {...p('size')} type="number" inputMode="numeric" min={3} max={20000} defaultValue={q?.size} /> })}
          </div>
        </fieldset>
      )}
      <fieldset className="tz-qism">
        <legend>Faoliyati</legend>
        {M({ n: 'goal', t: 'Maqsadi va nima bilan shug‘ullanadi', kerak: true, izoh: '2–4 ta gap. Tuzilmaning sahifasida chiqadi.', children: <textarea {...p('goal')} rows={4} maxLength={800} defaultValue={q?.goal} /> })}
        {Array.from({ length: ISHLAR_MAX }, (_, i) => <div key={i}>{M({ n: `work${i}`, t: i ? `${i + 1}-muhim ish (ixtiyoriy)` : 'Oxirgi bir yildagi eng muhim ish', kerak: !i, children: <input {...p(`work${i}`)} maxLength={200} defaultValue={q?.works[i]} /> })}</div>)}
        {M({ n: 'meeting', t: 'Uchrashuv joyi va vaqti (ixtiyoriy)', children: <input {...p('meeting')} maxLength={160} defaultValue={q?.meeting} placeholder="Har payshanba, soat 16:00, 2-bino" /> })}
        <div className="az-row">
          {M({ n: 'telegram', t: 'Telegram (ixtiyoriy)', children: <input {...p('telegram')} maxLength={80} defaultValue={q?.telegram} placeholder="@nomi" /> })}
          {M({ n: 'instagram', t: 'Instagram (ixtiyoriy)', children: <input {...p('instagram')} maxLength={80} defaultValue={q?.instagram} placeholder="@nomi" /> })}
        </div>
        {M({ n: 'open', t: 'Yangi a’zo qabul qiladimi', children: <select {...p('open')} defaultValue={q?.open === false ? 'yoq' : 'ha'}><option value="ha">Ha</option><option value="yoq">Yo‘q</option></select> })}
        <div className="az-field">
        <label className="az-yukla">
          <input type="file" name="logo" accept="image/png,image/jpeg,image/webp" onChange={(e) => setLogo(e.target.files?.[0]?.name ?? '')} />
          <span>
            <b>{logo ? 'Logotip tanlandi' : q?.logo ? 'Logotipni almashtirish' : 'Logotipni yuklash (ixtiyoriy)'}</b>
            <small>PNG yoki JPG, 5 MB gacha. A’zolik va rahbar guvohnomasida chiqadi.</small>
          </span>
        </label>
        {xato.logo && <em className="az-err" role="alert">{xato.logo}</em>}
        </div>
      </fieldset>
      {!faqatFaoliyat && (
        <fieldset className="tz-qism">
          <legend>Rahbari</legend>
          <p><b data-asl="">{rahbar}</b><br />Ism, telefon va surat shaxsiy kabinetingizdan olinadi.</p>
          <div className="az-row">
            {M({ n: 'headRole', t: 'Tuzilmadagi vazifangiz', kerak: true, children: <input {...p('headRole')} maxLength={80} defaultValue={q?.headRole ?? 'Rahbar'} /> })}
            {M({ n: 'headSince', t: 'Qaysi yildan beri', kerak: true, children: <select {...p('headSince')} defaultValue={q?.headSince ?? ''}><option value="" disabled>Yilni tanlang</option>{yillar(2000).map((x) => <option key={x}>{x}</option>)}</select> })}
          </div>
          <div className="az-row">
            {M({ n: 'deputy', t: 'O‘rinbosari (ixtiyoriy)', children: <input {...p('deputy')} maxLength={120} defaultValue={q?.deputy} /> })}
            {M({ n: 'deputyPhone', t: 'O‘rinbosarining telefoni (ixtiyoriy)', children: <input {...p('deputyPhone')} type="tel" maxLength={24} defaultValue={q?.deputyPhone} placeholder="+998 90 123 45 67" /> })}
          </div>
          {M({ n: 'help', t: 'Kengashdan qanday yordam kerak (ixtiyoriy)', children: <textarea {...p('help')} rows={2} maxLength={500} defaultValue={q?.help} /> })}
        </fieldset>
      )}
      <label className="az-check"><input type="checkbox" name="headPublic" defaultChecked={q?.headPublic} /><span>Rahbar sifatida ismim tuzilma sahifasida ko‘rinsin (ixtiyoriy).</span></label>
      {!faqatFaoliyat && (
        <>
          <label className="az-check"><input type="checkbox" name="togri" aria-invalid={!!xato.togri || undefined} /><span>Men shu tuzilmaning rahbariman va ma’lumotlar to‘g‘ri.</span></label>
          {xato.togri && <em className="az-err" role="alert">{xato.togri}</em>}
          <label className="az-check"><input type="checkbox" name="consent" aria-invalid={!!xato.consent || undefined} /><span>Shaxsiy ma’lumotlarim ro‘yxatdan o‘tkazish uchun ishlatilishiga roziman.</span></label>
          {xato.consent && <em className="az-err" role="alert">{xato.consent}</em>}
        </>
      )}
      {xabar && <p className={xabar.ok ? 'az-korinish' : 'az-msg'} role={xabar.ok ? 'status' : 'alert'}>{xabar.message}</p>}
      <button type="submit" className="btn btn-primary" disabled={pending}>{pending ? 'Yuborilmoqda…' : faqatFaoliyat ? 'Saqlash' : q ? 'Qayta yuborish' : 'Arizani yuborish'}</button>
    </form>
  )
}
