import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'

import { TilTanlov } from '@/components/site/TilTanlov'
import { Eshik } from '@/components/ilova/Eshik'
import { Qator } from '@/components/ilova/Qismlar'
import type { Locale } from '@/i18n/config'
import { ilovaOdami } from '@/lib/ilova'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: { absolute: 'Yoshlar ittifoqi' }, robots: { index: false, follow: false }, referrer: 'no-referrer' }

/** Botning bosh sahifasi: yangi odamga guvohnoma namunasi va tanlovlar. Guvohnomasi borlar kabinetga o‘tadi */
export default async function Ilova(props: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await props.params
  const L = (h: string) => `/${locale}${h}`
  const { bot, chat, ochilsin, m } = await ilovaOdami()
  if (!chat) return <div className="il"><Eshik bot={bot} /></div>
  if (ochilsin) redirect('/api/kabinet/ilova')
  // guvohnomasi bor odamning bitta kabineti bor: saytda ham, botda ham o‘sha sahifa
  if (m?.amal.azo || m?.amal.rahbar || m?.amal.vol) redirect(L('/kabinet'))
  const ism = chat.name?.trim().split(/\s+/)[0] ?? ''

  return (
      <div className="il is-yangi">
        <TilTanlov />
        <h1>{m?.ochiq ? 'Arizangiz ko‘rib chiqilmoqda' : <>Bu guvohnoma Sizniki bo‘lishi mumkin</>}</h1>
        <p className="il-izoh">{m?.ochiq ? 'Natija shu suhbatga keladi. Qayta yuborish shart emas.' : 'O‘qiysizmi, ishlaysizmi yoki xizmat qilasizmi: 14 yoshdan 30 yoshgacha har bir yosh a’zo bo‘la oladi. Bepul.'}</p>
        <div className="il-karta">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/img/bot/guvohnoma.webp" width={1000} height={631} alt="A’zolik guvohnomasi namunasi" />
          <b style={{ top: '30.8%' }}>FAMILIYANGIZ</b>
          <b style={{ top: '42.4%' }}>{(ism && /^[\p{Script=Latin}‘’' -]{2,18}$/u.test(ism) ? ism : 'Ismingiz').toLocaleUpperCase('uz')}</b>
        </div>
        {!m?.ochiq && (
          <ul className="il-kim" aria-label="Kimlar a’zo bo‘la oladi">
            {['Maktab o‘quvchilari', 'Texnikum va kollej', 'Talabalar', 'Korxona va tashkilot xodimlari', 'Harbiy xizmatchi va kursantlar'].map((x) => <li key={x}>{x}</li>)}
          </ul>
        )}
        <ul className="il-l">
          {!!m?.ochiq && <Qator b="ariza" t="Arizalarim" qiymat={`${m.ochiq} ta ko‘rilmoqda`} href={L('/kabinet/arizalarim')} />}
          <Qator b="yetakchi" t="Yoshlar yetakchisiman" izoh="Oliy ta’lim tashkilotida saylanganman" href={L('/boglanish/yetakchi-guvohnomasi')} />
          <Qator b="koordinator" t="Koordinatorman" izoh="Fakultet yoki yo‘nalish bo‘yicha" href={L('/boglanish/yetakchi-guvohnomasi')} />
          <Qator b="volontyor" t="Volontyor bo‘laman" href={L('/faoliyat/volontyorlik')} />
          <Qator b="xat" t="Murojaat yuboraman" href={L('/ilova/murojaat')} />
        </ul>
        {!m?.azoKutmoqda && <div className="il-pastda"><Link className="il-tug" href={L('/boglanish/azo-bolish')} prefetch={false}>A’zo bo‘lish</Link></div>}
      </div>
    )
}
