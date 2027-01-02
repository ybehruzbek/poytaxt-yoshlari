import type { Metadata } from 'next'

import { Koordinatorlar } from '@/components/guvohnoma/Koordinatorlar'
import { Fakultetlar } from '@/components/yetakchi/Fakultetlar'
import { OzSorov } from '@/components/yetakchi/OzSorov'
import { Bosh } from '@/components/yetakchi/Qism'
import { ArizaJoyi, KoordinatorTahrir, Nusxa } from '@/components/yetakchi/Tahrir'
import { KURSLAR, YONALISHLAR } from '@/lib/guvohnoma/kengash-nomi'
import { koribChiqilganlar, kutayotganlar } from '@/lib/guvohnoma/rahbar'
import { sessiyaYetakchisi } from '@/lib/guvohnoma/yetakchi-sessiya'
import { SITE } from '@/lib/seo'
import { fakultetlarim } from '@/lib/yetakchi/fakultet'
import { hamkasblar } from '@/lib/yetakchi/orin'
import { ozSorovlari } from '@/lib/yetakchi/oz-sorov'
import type { Farq } from '@/lib/yetakchi/malumot'
import { koordinatorlarim } from '@/lib/yetakchi/sorov'
import { takrorHolatlari } from '@/lib/yetakchi/takror-ariza'
import { ottFakultetlari } from '@/lib/yetakchi/tuzatish'

import '@/app/(frontend)/guvohnoma.css'
import '@/components/tuzilma/tuzilma.css'

export const metadata: Metadata = { title: 'Koordinatorlar' }

export default async function KoordinatorlarSahifa() {
  const y = await sessiyaYetakchisi()
  if (!y) return null
  const [yangi, tarkib, korilgan, fakultetlar, hamkasb, fak] = await Promise.all([kutayotganlar(y.place), koordinatorlarim(y), koribChiqilganlar(y.place), ottFakultetlari(y.place), hamkasblar(y.place), fakultetlarim(y.place)])
  const tuzatish = await ozSorovlari(y.place)
  const takror = await takrorHolatlari(yangi.map((a) => a.id))
  const royxat = { yonalishlar: YONALISHLAR, fakultetlar }
  const boshqa = korilgan.filter((x) => !x.yaxshi)
  return (
    <>
      <Bosh t="Koordinatorlar" izoh="Tashkilotingiz yoshlar kengashi tarkibi">
        <Nusxa matn={`${SITE}/uz/boglanish/yetakchi-guvohnomasi`} t="Koordinator taklif qilish" />
      </Bosh>
      {tuzatish.length > 0 && (
        <section className="yk-qism">
          <h2>{`Ma’lumotini to‘g‘rilashni so‘raganlar: ${tuzatish.length}`}</h2>
          {tuzatish.map((x) => <OzSorov key={x.id} id={x.id} ism={x.targetName ?? ''} l={(Array.isArray(x.data) ? x.data : []) as Farq[]} />)}
        </section>
      )}
      {yangi.length > 0 && (
        <section className="yk-qism">
          <h2>Yangi arizalar</h2>
          <Koordinatorlar arizalar={yangi.map((a) => ({ ...a, takror: takror.get(a.id), hamkasb: hamkasb({ id: a.id, post: a.joy.post, unit: a.birlik }) }))} royxat={royxat} />
        </section>
      )}
      <section className="yk-qism">
        {yangi.length > 0 && <h2>Tarkib</h2>}
        {tarkib.length ? (
          <div className="yk-koordlar">{tarkib.map((k) => <KoordinatorTahrir key={k.id} k={k} yonalishlar={YONALISHLAR} fakultetlar={fakultetlar} kurslar={KURSLAR} />)}</div>
        ) : (
          <p className="yk-k">Hali koordinator yo‘q. “Koordinator taklif qilish” tugmasi ariza havolasini nusxalaydi, uni nomzodga yuboring.</p>
        )}
      </section>
      {boshqa.length > 0 && (
        <section className="yk-k">
          <h2>Kengashdagi va yakunlangan arizalar</h2>
          <ul className="yk-l">{boshqa.map((x) => {
            return (
              <li key={x.id}>
                <div>
                  <b>{x.name}</b>
                  <span>{x.tur}{x.asosiy ? `: ${x.asosiy}` : ''}{x.fakultet ? `, ${x.fakultet}` : ''}</span>
                </div>
                <span className="yk-n">{x.holat}</span>
                {x.ozgaradi && <ArizaJoyi id={x.id} j={x.joy} l={royxat} />}
              </li>
            )
          })}</ul>
        </section>
      )}
      {fak.length > 0 && <Fakultetlar l={fak} />}
    </>
  )
}
