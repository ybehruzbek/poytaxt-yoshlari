import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { Tavsiya, XulosaYangilash } from '@/components/tuzilma/Amallar'
import { TuzilmaBelgisi } from '@/components/tuzilma/Belgi'
import { TuzilmaMalumoti } from '@/components/tuzilma/Malumot'
import { YangilikKartasi } from '@/components/tuzilma/YangilikKartasi'
import { YangilikQarori } from '@/components/tuzilma/Yangiliklar'
import { Bosh, vaqt } from '@/components/yetakchi/Qism'
import { sessiyaYetakchisi } from '@/lib/guvohnoma/yetakchi-sessiya'
import { telefonKorinish } from '@/lib/telefon'
import { db } from '@/lib/tgchat/yozish'
import { idsi, tuzilmaOl, yangiliklari } from '@/lib/tuzilma/baza'
import { joyi, toliqNomi, TUZILMA_HOLATI, xulosaNomi } from '@/lib/tuzilma/tur'

import '@/components/tuzilma/tuzilma.css'

export const metadata: Metadata = { title: 'Tuzilma' }

/** Yetakchi o‘z tashkilotidagi bitta tuzilma haqidagi hamma ma’lumotni ko‘radi: rahbari, telefoni, ishlari va guvohnomasi */
export default async function TuzilmaYetakchida({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const y = await sessiyaYetakchisi()
  if (!y) return null
  const { locale, id } = await params
  const o = await tuzilmaOl(Number(id))
  // faqat o‘z tashkilotiniki: boshqa tashkilot tuzilmasi “topilmadi”
  if (!o || o.scope !== 'ott' || o.place !== y.place || o.status === 'rad' || o.status === 'bekor') notFound()
  const c = idsi(o.head) ? await (await db()).findByID({ collection: 'tg-chats', id: idsi(o.head)!, depth: 0, overrideAccess: true, disableErrors: true }) : null
  const qabul = o.status === 'qabul'
  const yangilik = qabul ? await yangiliklari(o.id) : []
  return (
    <>
      <Bosh t={toliqNomi(o)} izoh={qabul ? `${o.certNo}, ro‘yxatdan o‘tgan` : TUZILMA_HOLATI[o.status].t}>
        {qabul && <Link className="yk-t is-oq" href={`/${locale}/faoliyat/talabalar-tuzilmalari/${o.certNo!.toLowerCase()}`}>Saytdagi sahifasi</Link>}
      </Bosh>
      <section className="yk-k">
        <div className="tz-bosh"><TuzilmaBelgisi id={o.id} logo={!!o.logo} direction={o.direction} v={o.updatedAt} k={64} /><div><h2 data-asl="">{toliqNomi(o)}</h2><p>{joyi(o)}</p></div></div>
        <TuzilmaMalumoti
          o={o}
          telefon={telefonKorinish(c?.phone)}
          qoshimcha={[
            ['Sizning xulosangiz', o.leaderView ? `${xulosaNomi(o.leaderView)}${o.leaderAt ? `, ${vaqt(o.leaderAt)}` : ''}` : 'Hali belgilanmagan'],
            ['Ma’lumot yangilangan', vaqt(o.updatedAt)],
          ]}
        />
        {o.status === 'yetakchida' && <Tavsiya id={o.id} />}
      </section>
      {qabul && (
        <>
          <section className="yk-k">
            <h2>Tuzilma hozir ham ishlayaptimi?</h2>
            <p>Faoliyati to‘xtagan yoki kuchaygan bo‘lsa, xulosangizni yangilang. Uni faqat Kengash ko‘radi.</p>
            <XulosaYangilash id={o.id} hozir={o.leaderView ?? ''} />
          </section>
          {yangilik.length > 0 && <section className="yk-k"><h2>{`Saytdagi yangiliklari: ${yangilik.length}`}</h2><div className="tz-yanglar">{yangilik.slice(0, 20).map((x) => <YangilikKartasi key={x.id} x={x}><YangilikQarori id={x.id} chiqqan /></YangilikKartasi>)}</div></section>}
          <section className="yk-k">
            <h2>Guvohnomasi</h2>
            {/* eslint-disable-next-line @next/next/no-img-element -- shaxsiy rasm, umumiy rasm keshiga tushmasin */}
            <img className="tz-guv" style={{ maxWidth: 620 }} src={`/api/yetakchi/tuzilma/${o.id}?v=${encodeURIComponent(o.updatedAt)}`} alt="Tuzilma guvohnomasi" loading="lazy" />
          </section>
        </>
      )}
      <p><Link href={`/${locale}/yetakchi/tuzilmalar`}>Hamma tuzilmalar</Link></p>
    </>
  )
}
