import type { Metadata } from 'next'

import { Tavsiya } from '@/components/tuzilma/Amallar'
import { TuzilmaBelgisi } from '@/components/tuzilma/Belgi'
import { TuzilmaMalumoti } from '@/components/tuzilma/Malumot'
import { Bosh, vaqt } from '@/components/yetakchi/Qism'
import { Nusxa } from '@/components/yetakchi/Tahrir'
import { sessiyaYetakchisi } from '@/lib/guvohnoma/yetakchi-sessiya'
import { SITE } from '@/lib/seo'
import { telefonKorinish } from '@/lib/telefon'
import { db } from '@/lib/tgchat/yozish'
import { idsi, ottTuzilmalari, tuzilmaOl } from '@/lib/tuzilma/baza'
import { turi, TUZILMA_HOLATI, yonalish } from '@/lib/tuzilma/tur'

import '@/components/tuzilma/tuzilma.css'

export const metadata: Metadata = { title: 'Tuzilmalar' }

/** Tashkilotdagi klub, to‘garak va talabalar kengashlari: yetakchi javobini kutayotgan arizalar va ro‘yxat */
export default async function Tuzilmalar() {
  const y = await sessiyaYetakchisi()
  if (!y) return null
  const l = await ottTuzilmalari(y.place)
  const p = await db()
  const kutmoqda = await Promise.all(l.filter((x) => x.status === 'yetakchida').slice(0, 30).map(async (x) => {
    const o = (await tuzilmaOl(x.id))!
    const c = idsi(o.head) ? await p.findByID({ collection: 'tg-chats', id: idsi(o.head)!, depth: 0, overrideAccess: true, disableErrors: true }) : null
    return { x, o, tel: telefonKorinish(c?.phone) }
  }))
  const qolgan = l.filter((x) => x.status !== 'yetakchida')
  return (
    <>
      <Bosh t="Tuzilmalar" izoh="Tashkilotingizdagi klub, to‘garak va talabalar birlashmalari">
        <Nusxa matn={`${SITE}/uz/kabinet/tuzilmam/ariza`} t="Ariza havolasini nusxalash" />
      </Bosh>
      {kutmoqda.map(({ x, o, tel }) => (
        <section key={x.id} className="yk-k">
          <div className="tz-bosh"><TuzilmaBelgisi id={x.id} logo={x.logo} direction={x.direction} v={o.updatedAt} k={64} /><div><h2 data-asl="">{x.toliq}</h2><p>{`Yuborilgan: ${vaqt(x.sana)}`}</p></div></div>
          <TuzilmaMalumoti o={o} telefon={tel} />
          <p>Ma’lumotlar to‘g‘riligini va rahbari haqiqatan shu odam ekanini tekshiring. Xulosangiz reyestrda ishlaydigan tuzilmalarni ajratishga yordam beradi.</p>
          <Tavsiya id={x.id} />
        </section>
      ))}
      {!l.length && <section className="yk-k"><p>Tashkilotingizdan hali ariza kelmagan. Klub va talabalar birlashmalari rahbarlariga ariza havolasini yuboring.</p></section>}
      {qolgan.length > 0 && (
        <section className="yk-k">
          <h2>{kutmoqda.length ? 'Boshqa tuzilmalar' : 'Ro‘yxat'}</h2>
          <ul className="tz-azolar">
            {qolgan.map((x) => (
              <li key={x.id}>
                <div className="tz-bosh"><TuzilmaBelgisi id={x.id} logo={x.logo} direction={x.direction} k={44} /><div><b data-asl="">{x.toliq}</b><small>{[turi(x.kind).t, yonalish(x.direction).t].map((t) => <span key={t} style={{ display: 'block' }}>{t}</span>)}</small></div></div>
                <div><span className={`yk-n ${x.status === 'qabul' ? 'yashil' : 'sariq'}`}>{TUZILMA_HOLATI[x.status].t}</span>{x.status === 'qabul' && <small>{`${x.certNo}, a’zolari: ${x.size}`}</small>}</div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
