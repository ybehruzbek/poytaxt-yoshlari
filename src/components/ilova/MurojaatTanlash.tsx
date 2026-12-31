import type { KabinetMalumot } from '@/lib/kabinet/malumot'
import type { YetakchiKarta } from '@/lib/kabinet/suhbat'

import { Qator } from './Qismlar'

/** Murojaatdan oldin mavzu tanlanadi: oliy ta’lim tashkilotidagi masala yetakchiga, qolgani Kengashga boradi. Shunda javob tezroq keladi */
export function MurojaatTanlash({ L, yetakchi, m, ichida }: { L: (h: string) => string; yetakchi: YetakchiKarta | null; m: KabinetMalumot | null; /** kabinet ichida: sahifa sarlavhasi tepada turibdi */ ichida?: boolean }) {
  const X = (h: string) => L(`/kabinet/xabarlar/${h}`)
  const egasi = m?.amal.azo ?? m?.amal.rahbar ?? null
  const talaba = !!egasi && (!('band' in egasi) || egasi.band === 'talaba')
  return (
    <div className="il-b">
      {!ichida && <h1>Nima haqida yozmoqchisiz?</h1>}
      <p className="il-izoh">Mavzuni to‘g‘ri tanlasangiz, xabaringiz kerakli odamga boradi va javob tezroq keladi.</p>
      <section className="il-guruh">
        <h2>O‘qish, ish yoki xizmat joyim bo‘yicha</h2>
        <p className="il-izoh">
          {yetakchi ? 'Tadbirlar, koordinatorlik, tashkilotdagi masala. Yoshlar yetakchingiz hal qiladi.' : talaba ? 'Tashkilotingizda hali yoshlar yetakchisi tasdiqlanmagan, shuning uchun Kengash ko‘rib chiqadi.' : 'Maktab, texnikum, korxona, tashkilot yoki harbiy muassasadagi masalani Kengash ko‘rib chiqadi.'}
        </p>
        <ul className="il-l">
          {yetakchi ? (
            <>
              <Qator b="suhbat" t="Yetakchimga yozaman" izoh={yetakchi.ism} href={X('yetakchi')} />
              {m?.amal.azo && <Qator b="ariza" t="Yetakchimga murojaat yuboraman" izoh="Ariza, taklif yoki shikoyat, holati kuzatiladi" href={X('yangi')} />}
            </>
          ) : (
            <Qator b="bino" t="Kengashga yozaman" href={L('/boglanish/murojaat?tur=ariza')} />
          )}
        </ul>
      </section>
      <section className="il-guruh">
        <h2>Guvohnoma va ariza bo‘yicha</h2>
        <ul className="il-l">
          {m && <Qator b="ariza" t="Arizam qayerda ekanini ko‘raman" href={L('/kabinet/arizalarim')} />}
          {m?.amal.azo && <Qator b="odam" t="Ma’lumotim yoki suratim xato" href={L('/kabinet/malumotlarim')} />}
          <Qator b="suhbat" t="Tayyor javoblardan qarayman" href={L('/boglanish/savollar')} />
        </ul>
      </section>
      <section className="il-guruh">
        <h2>Toshkent shahar Kengashiga</h2>
        <p className="il-izoh">Shahar miqyosidagi masalalar, loyiha va tashabbuslar.</p>
        <ul className="il-l">
          {m && <Qator b="suhbat" t="Kengash xodimiga savolim bor" href={X('kengash')} />}
          <Qator b="shahar" t="Taklifim bor" izoh="Loyiha, tashabbus yoki hamkorlik" href={L('/boglanish/murojaat?tur=taklif')} />
          <Qator b="xat" t="Rasmiy ariza yuboraman" href={L('/boglanish/murojaat?tur=ariza')} />
          <Qator b="ogoh" t="Shikoyatim bor" izoh="Yetakchi yoki koordinator faoliyati haqida ham" href={L('/boglanish/murojaat?tur=shikoyat')} />
        </ul>
      </section>
    </div>
  )
}
