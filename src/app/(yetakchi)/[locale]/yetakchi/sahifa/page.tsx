import type { Metadata } from 'next'
import Link from 'next/link'

import { Bosh } from '@/components/yetakchi/Qism'
import { SahifamVaraqlari } from '@/components/yetakchi/SahifamVaraqlari'
import { SuratKadr } from '@/components/yetakchi/SuratKadr'
import { sessiyaYetakchisi } from '@/lib/guvohnoma/yetakchi-sessiya'
import { sahifam } from '@/lib/yetakchi/malumot'
import { koordinatorlarim } from '@/lib/yetakchi/sorov'

export const metadata: Metadata = { title: 'Koordinatorlar surati' }

/** Yoshlar kengashi sahifasidagi suratlar: yetakchi koordinatorlarnikini almashtiradi, o‘zinikini Kengash qo‘yadi. Guvohnomadagi suratga tegilmaydi */
export default async function SahifaKorinishi(props: { params: Promise<{ locale: string }> }) {
  const [{ locale }, y] = await Promise.all([props.params, sessiyaYetakchisi()])
  if (!y) return null
  const [s, hammasi] = await Promise.all([sahifam(y), koordinatorlarim(y)])
  const saytda = hammasi.filter((k) => k.saytda)
  const yoq = hammasi.length - saytda.length
  return (
    <>
      <Bosh t="Saytdagi sahifam" izoh="Boshlang‘ich tashkilotingiz yoshlar kengashi sahifasidagi suratlar">
        {s?.slug && <a className="yk-t is-oq" href={`/${locale}/biz-haqimizda/boshlangich-tashkilotlar/oliy-talim/${s.slug}/yoshlar-kengashi`} target="_blank" rel="noopener noreferrer">Sahifani ko‘rish</a>}
      </Bosh>
      <SahifamVaraqlari asos={`/${locale}/yetakchi`} joriy="surat" />
      <p className="yk-izoh">Bu yerda ijodiy yoki tadbirda olingan suratni qo‘yish mumkin: u saytda darhol ko‘rinadi, guvohnomadagi rasmiy surat o‘zgarmaydi. Suratni uning egasi roziligi bilan joylang.</p>
      <p className="yk-izoh">Yetakchining saytdagi suratini Kengash qo‘yadi. Uni almashtirish kerak bo‘lsa, Kengashga yozing.</p>
      <div className="yk-skl">
        {saytda.map((k) => (
          <SuratKadr key={`${k.id}-${k.sahifaSurati ?? 0}`} id={k.id} ism={k.ism} nom={`${k.nom}${k.post !== 'yonalish' && k.fakultet ? `, ${k.fakultet}` : ''}`} src={k.surat || k.sahifaSurati ? `/api/kengash/${k.id}?v=${k.sahifaSurati ?? 0}` : ''} almashgan={!!k.sahifaSurati} />
        ))}
      </div>
      {!saytda.length && <p className="yk-k">Saytda ko‘rinadigan koordinator hali yo‘q. Kengash guvohnomasini tasdiqlagan va o‘zi saytda ko‘rsatishga rozilik bergan bo‘lsa, shu yerda chiqadi.</p>}
      {yoq > 0 && <p className="yk-izoh">Saytda ko‘rsatishga rozilik bermagan koordinatorlar: {yoq}. Ular bu ro‘yxatda chiqmaydi.</p>}
    </>
  )
}
