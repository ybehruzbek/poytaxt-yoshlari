import type { Metadata } from 'next'
import Link from 'next/link'

import { Tavsiya, XatlovJavobi } from '@/components/tuzilma/Amallar'
import { TuzilmaBelgisi } from '@/components/tuzilma/Belgi'
import { TuzilmaMalumoti } from '@/components/tuzilma/Malumot'
import { YangilikKartasi } from '@/components/tuzilma/YangilikKartasi'
import { YangilikQarori } from '@/components/tuzilma/Yangiliklar'
import { Bosh, vaqt } from '@/components/yetakchi/Qism'
import { Nusxa } from '@/components/yetakchi/Tahrir'
import { sessiyaYetakchisi } from '@/lib/guvohnoma/yetakchi-sessiya'
import { SITE } from '@/lib/seo'
import { telefonKorinish } from '@/lib/telefon'
import { db } from '@/lib/tgchat/yozish'
import { idsi, kutayotganYangiliklar, ottTakliflari, ottTuzilmalari, tuzilmaOl } from '@/lib/tuzilma/baza'
import { toifasi, toliqNomi, turi, TUZILMA_HOLATI, yonalish } from '@/lib/tuzilma/tur'

import '@/components/tuzilma/tuzilma.css'

export const metadata: Metadata = { title: 'Tuzilmalar' }

/** Tashkilotdagi klub, to‘garak va talabalar kengashlari: yetakchi javobini kutayotgan arizalar va ro‘yxat */
export default async function Tuzilmalar({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  const y = await sessiyaYetakchisi()
  if (!y) return null
  const l = await ottTuzilmalari(y.place)
  const yangilik = await kutayotganYangiliklar(y.place)
  const p = await db()
  const kutmoqda = await Promise.all(l.filter((x) => x.status === 'yetakchida').slice(0, 30).map(async (x) => {
    const o = (await tuzilmaOl(x.id))!
    const c = idsi(o.head) ? await p.findByID({ collection: 'tg-chats', id: idsi(o.head)!, depth: 0, overrideAccess: true, disableErrors: true }) : null
    return { x, o, tel: telefonKorinish(c?.phone) }
  }))
  // bir tuzilmani bir necha kishi yozgan bo‘lishi mumkin: yetakchiga bir marta ko‘rinadi
  const xatlov = [...new Map((await ottTakliflari(y.place)).map((x) => [x.name, x])).values()]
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
      {yangilik.length > 0 && (
        <section className="yk-k">
          <h2>{`Saytga chiqishini kutayotgan yangiliklar: ${yangilik.length}`}</h2>
          <div className="tz-yanglar">{yangilik.map((x) => <YangilikKartasi key={x.id} x={x} ust={<b data-asl="">{x.nom}</b>}><YangilikQarori id={x.id} /></YangilikKartasi>)}</div>
        </section>
      )}
      {xatlov.length > 0 && (
        <section className="yk-k">
          <h2>{`Xatlov: ${xatlov.length} ta tuzilma`}</h2>
          <p>Bu tuzilmalar tashkilotingizda faoliyat yuritishini rahbarlari aytgan, lekin savolnomani hali to‘ldirmagan. Har biri haqiqatan bor-yo‘qligini belgilang. Javobingizni faqat Kengash ko‘radi.</p>
          <ul className="tz-xatlov">{xatlov.map((x) => <li key={x.id}><div><b data-asl="">{x.kind ? toliqNomi(x) : x.name}</b><small>{[toifasi(x).t, x.person && `yozgan: ${x.person}`].filter(Boolean).join(', ')}</small></div><XatlovJavobi id={x.id} hozir={x.yetakchi} /></li>)}</ul>
        </section>
      )}
      {!l.length && !xatlov.length && <section className="yk-k"><p>Tashkilotingizdan hali ariza kelmagan. Klub va talabalar birlashmalari rahbarlariga ariza havolasini yuboring.</p></section>}
      {qolgan.length > 0 && (
        <section className="yk-k">
          <h2>{`Tashkilotimdagi tuzilmalar: ${qolgan.length}`}</h2>
          <ul className="tz-royxat">
            {qolgan.map((x) => (
              <li key={x.id}>
                <Link className="tz-karta" href={`/${locale}/yetakchi/tuzilmalar/${x.id}`} prefetch={false}>
                  <TuzilmaBelgisi id={x.id} logo={x.logo} direction={x.direction} />
                  <b data-asl="">{x.toliq}</b>
                  <small>{yonalish(x.direction).t}</small>
                  <div><span className={`yk-n ${x.status === 'qabul' ? 'yashil' : 'sariq'}`}>{x.status === 'qabul' ? x.certNo : TUZILMA_HOLATI[x.status].t}</span><span className="tz-chip">{turi(x.kind).t}</span>{x.size > 0 && <span className="tz-chip">{`${x.size} a’zo`}</span>}</div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
