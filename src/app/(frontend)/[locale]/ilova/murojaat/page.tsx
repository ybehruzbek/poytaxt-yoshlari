import type { Metadata } from 'next'

import { Eshik } from '@/components/ilova/Eshik'
import { Pastki, Qator } from '@/components/ilova/Qismlar'
import type { Locale } from '@/i18n/config'
import { ilovaOdami } from '@/lib/ilova'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: { absolute: 'Murojaat' }, robots: { index: false, follow: false }, referrer: 'no-referrer' }

/** Murojaatdan oldin mavzu tanlanadi: oliy ta’lim tashkilotidagi masala yetakchiga, qolgani Kengashga boradi. Shunda javob tezroq keladi */
export default async function MurojaatTanlash(props: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await props.params
  const L = (h: string) => `/${locale}${h}`
  const { bot, chat, m, yetakchi, talaba } = await ilovaOdami()
  if (!chat) return <div className="il"><Eshik bot={bot} /></div>
  return (
    <div className="il">
      <h1>Nima haqida yozmoqchisiz?</h1>
      <p className="il-izoh">Mavzuni to‘g‘ri tanlasangiz, xabaringiz kerakli odamga boradi va javob tezroq keladi.</p>
      <section className="il-guruh">
        <h2>O‘qish, ish yoki xizmat joyim bo‘yicha</h2>
        <p className="il-izoh">{yetakchi ? 'Tadbirlar, koordinatorlik, tashkilotdagi masala. Yoshlar yetakchingiz hal qiladi.' : talaba ? 'Tashkilotingizda hali yoshlar yetakchisi tasdiqlanmagan, shuning uchun Kengash ko‘rib chiqadi.' : 'Maktab, texnikum, korxona, tashkilot yoki harbiy muassasadagi masalani Kengash ko‘rib chiqadi.'}</p>
        <ul className="il-l">
          {yetakchi ? (
            // eslint-disable-next-line @next/next/no-img-element
            <Qator t={yetakchi.ism} izoh={m?.joy ?? 'Yoshlar yetakchingiz'} qiymat="Yozish" href={`${bot}?start=yetakchim`} rasm={<span className="il-av">{yetakchi.surat ? <img src={yetakchi.surat} alt="" /> : [...yetakchi.ism][0]}</span>} />
          ) : (
            <Qator b="bino" t="Kengashga yozaman" href={L('/boglanish/murojaat?tur=ariza')} />
          )}
        </ul>
      </section>
      <section className="il-guruh">
        <h2>Guvohnoma va ariza bo‘yicha</h2>
        <ul className="il-l">
          <Qator b="ariza" t="Arizam qayerda ekanini ko‘raman" href={L('/kabinet/arizalarim')} />
          {m?.amal.azo && <Qator b="odam" t="Ma’lumotim yoki suratim xato" href={L('/kabinet/malumotlarim')} />}
          <Qator b="suhbat" t="Tayyor javoblardan qarayman" href={L('/boglanish/savollar')} />
        </ul>
      </section>
      <section className="il-guruh">
        <h2>Toshkent shahar Kengashiga</h2>
        <p className="il-izoh">Shahar miqyosidagi masalalar, loyiha va tashabbuslar.</p>
        <ul className="il-l">
          <Qator b="shahar" t="Taklifim bor" izoh="Loyiha, tashabbus yoki hamkorlik" href={L('/boglanish/murojaat?tur=taklif')} />
          <Qator b="xat" t="Yordam yoki tushuntirish kerak" href={L('/boglanish/murojaat?tur=ariza')} />
          <Qator b="ogoh" t="Shikoyatim bor" izoh="Yetakchi yoki koordinator faoliyati haqida ham" href={L('/boglanish/murojaat?tur=shikoyat')} />
        </ul>
      </section>
      <Pastki L={L} joriy="/ilova/murojaat" />
    </div>
  )
}
