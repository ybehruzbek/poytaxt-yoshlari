import { MurojaatTanlash } from '@/components/ilova/MurojaatTanlash'
import { Qator } from '@/components/ilova/Qismlar'
import type { KabinetMalumot } from '@/lib/kabinet/malumot'
import { kengashXabarlari, suhbatRoyxati, yetakchiJufti, yetakchiSuhbati, yetakchiXabarlari } from '@/lib/kabinet/suhbat'

import { ElonTugma, YetakchiMurojaat, Yozishma } from './Yozishma'

// eslint-disable-next-line @next/next/no-img-element
export const Yuz = ({ ism, surat }: { ism: string; surat: string }) => <span className="il-av">{surat ? <img src={surat} alt="" /> : [...ism][0]}</span>

/** “Xabarlar”: yetakchi va Kengash bilan yozishma, murojaatlar. `ich` — ochilgan suhbat */
export async function Xabarlar({ L, m, ich }: { L: (h: string) => string; m: KabinetMalumot; ich: string }) {
  const chat = m.chat
  const A = L('/kabinet/xabarlar')
  if (ich === 'kengash')
    return <Yozishma kimga="kengash" l={await kengashXabarlari(chat.id)} bosh="Savolingizni yozing. Kengash xodimlari javob beradi, javobi botga ham keladi." />
  if (ich === 'yangi') return <YetakchiMurojaat orqaga={A} />
  const mid = Number(/^m(\d{1,9})$/.exec(ich)?.[1])
  if (ich === 'yetakchi' || mid) {
    const [j, t] = await Promise.all([yetakchiJufti(chat.id), yetakchiSuhbati(chat.id, mid || undefined)])
    // yetakchi almashgan bo‘lsa, eski yozishma emas, yangisi boshlanadi
    const joriy = t && (mid || ('y' in j && t.place === j.y.place)) ? t : null
    if (mid && !joriy) return <section className="kbn-k"><p>Murojaat topilmadi.</p></section>
    return <Yozishma kimga="yetakchi" suhbat={mid || undefined} l={joriy ? await yetakchiXabarlari(joriy) : []} bosh="Yetakchingizga birinchi xabarni yozing. Telefon raqamingiz unga ko‘rinmaydi." yopiq={'sabab' in j ? j.sabab : joriy?.status === 'kengashda' ? 'Murojaatingiz Kengashga uzatilgan. Qo‘shimchangizni Kengash bilan suhbatda yozing.' : undefined} />
  }
  if (ich === 'murojaat') return <MurojaatTanlash L={L} yetakchi={(await suhbatRoyxati(chat)).yetakchi} m={m} ichida />
  const r = await suhbatRoyxati(chat)
  return (
    <div className="il-b">
      <ul className="il-l">
        {r.yetakchi && <Qator t={r.yetakchi.ism} izoh={r.yetakchiOxirgi || 'Yoshlar yetakchingiz'} href={`${A}/yetakchi`} rasm={<Yuz {...r.yetakchi} />} asl={!!r.yetakchiOxirgi} />}
        <Qator b="shahar" t="Toshkent shahar Kengashi" izoh={r.kengashOxirgi || 'Savolingizga xodimlar javob beradi'} href={`${A}/kengash`} asl={!!r.kengashOxirgi} />
        <Qator b="xat" t="Yangi murojaat" izoh="Mavzuni tanlaysiz, kerakli odamga boradi" href={`${A}/murojaat`} />
      </ul>
      {r.murojaatlar.length > 0 && (
        <section className="il-guruh">
          <h2>Yetakchiga murojaatlarim</h2>
          <ul className="il-l">{r.murojaatlar.map((x) => <Qator key={x.id} b="ariza" t={x.t} izoh={x.oxirgi} qiymat={x.holat} href={`${A}/m${x.id}`} asl />)}</ul>
        </section>
      )}
      {r.elon !== null && <ElonTugma on={r.elon} />}
      {!r.yetakchi && <p className="il-izoh">{r.sabab}</p>}
    </div>
  )
}
