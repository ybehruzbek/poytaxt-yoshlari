import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'

import { AzoOsishi, TarkibSonlari } from '@/components/yetakchi/Dinamika'
import { Bosh } from '@/components/yetakchi/Qism'
import { fakultetGuruhlari } from '@/lib/guvohnoma/kengash-nomi'
import { amaldagi } from '@/lib/guvohnoma/rahbar'
import { sessiyaEgasi } from '@/lib/guvohnoma/yetakchi-sessiya'
import { foizMatn } from '@/lib/boshqaruv/qamrov'
import { kengashim } from '@/lib/hisobot'
import { son, tarkib, yonalishlar } from '@/lib/hisobot-turi'
import { azoStat, qamrovim } from '@/lib/yetakchi/azolar'

export const metadata: Metadata = { title: 'Statistika' }

/** Yetakchining o‘z tashkiloti: a’zolar o‘sishi, yo‘nalishlar va fakultetlar qanchalik to‘lgani */
export default async function Statistika(props: { params: Promise<{ locale: string }> }) {
  const [{ locale }, y] = await Promise.all([props.params, sessiyaEgasi()])
  if (!y) return null
  if (!amaldagi(y)) redirect(`/${locale}/yetakchi/materiallar`)
  const [st, l, qm] = await Promise.all([azoStat(y.place), kengashim(y.place), qamrovim(y.place)])
  const t = tarkib(l)
  const yon = yonalishlar(l)
  const asosiy = yon.filter((x) => x.asosiy)
  const belgilangan = asosiy.filter((x) => x.uni > 0).length
  // eski yozuvlarda bosh koordinatorning fakulteti faqat `unit` da turadi
  const fak = fakultetGuruhlari(l.filter((o) => o.post !== 'yonalish').map((o) => ({ ...o, faculty: o.faculty || (o.post === 'fakultet' ? o.unit : null) })))
  return (
    <>
      <Bosh t="Statistika" izoh={y.place}>
        <Link className="yk-t" href={`/${locale}/yetakchi/koordinatorlar`}>Koordinatorlar</Link>
      </Bosh>
      <ul className="yk-son">
        {([['guvohnomali a’zo', st.jami], ['shu oyda qo‘shildi', st.shuOy], ['koordinatori bor fakultet', t.fakultetlar]] as const).map(([nom, n]) => (
          <li key={nom}><div><b>{son(n)}</b><span>{nom}</span></div></li>
        ))}
        <li><div><b>{belgilangan}{`\u00a0/\u00a0${asosiy.length}`}</b><span>asosiy yo‘nalish belgilangan</span></div></li>
      </ul>
      {qm && (
        <section className="yk-k yk-qam">
          <h2>A’zolik qamrovi</h2>
          <p><b>{foizMatn(qm.foiz)}</b> {`${son(qm.talaba)} nafar talabadan ${son(st.jami)}\u00a0nafari a’zo`}</p>
          <p>{`Shahardagi oliy ta’lim tashkilotlari bo‘yicha o‘rtacha: ${foizMatn(qm.ortacha)}`}</p>
        </section>
      )}
      <section className="yk-k">
        <h2>A’zolar o‘sishi</h2>
        <AzoOsishi l={st.kunlar} />
      </section>
      <section className="yk-k">
        <h2>Yoshlar kengashi tarkibi</h2>
        <TarkibSonlari t={t} />
      </section>
      <div className="yk-2 is-teng">
        <section className="yk-k">
          <h2>Yo‘nalishlar</h2>
          <ul className="yk-l yk-hol">
            {yon.map((x) => (
              <li key={x.nom}>
                <div><b>{x.nom}</b>{x.fak > 0 && <span>{`fakultetlarda: ${son(x.fak)}`}</span>}</div>
                {x.uni > 0 ? <span className="yk-n yashil">Belgilangan</span> : <span className="yk-n">{x.asosiy ? 'Hali belgilanmagan' : 'Faqat fakultetda'}</span>}
              </li>
            ))}
          </ul>
        </section>
        <section className="yk-k">
          <h2>Fakultetlar</h2>
          {fak.length ? (
            <ul className="yk-l yk-hol">
              {fak.map((f) => {
                const bosh = f.azolar.some((o) => o.post === 'fakultet')
                return (
                  <li key={f.nom}>
                    <div><b>{f.nom}</b><span>{`yo‘nalish koordinatorlari: ${son(f.azolar.filter((o) => o.post === 'fakyonalish').length)}`}</span></div>
                    <span className={bosh ? 'yk-n yashil' : 'yk-n'}>{bosh ? 'Bosh koordinator bor' : 'Bosh koordinator yo‘q'}</span>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p>Fakultet koordinatorlari hali yo‘q. Taklif havolasini “Koordinatorlar” bo‘limidan yuborishingiz mumkin.</p>
          )}
        </section>
      </div>
      <p className="yk-izoh">Hisobga faqat amaldagi guvohnoma egalari kiradi.</p>
    </>
  )
}
