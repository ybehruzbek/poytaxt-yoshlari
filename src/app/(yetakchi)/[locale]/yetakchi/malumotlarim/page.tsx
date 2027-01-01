import type { Metadata } from 'next'

import { Bosh } from '@/components/yetakchi/Qism'
import { SahifamVaraqlari } from '@/components/yetakchi/SahifamVaraqlari'
import { BiriktirishSorovi, OttForma, OzimForma, SahifaForma } from '@/components/yetakchi/Tahrir'
import { KURSLAR } from '@/lib/guvohnoma/kengash-nomi'
import { kengashOttlari } from '@/lib/guvohnoma/rahbar'
import { sessiyaYetakchisi } from '@/lib/guvohnoma/yetakchi-sessiya'
import { sahifam } from '@/lib/yetakchi/malumot'
import { kutayotganSorov, oxirgiJavob } from '@/lib/yetakchi/sorov'

export const metadata: Metadata = { title: 'Saytdagi sahifam' }

export default async function Malumotlarim(props: { params: Promise<{ locale: string }> }) {
  const [{ locale }, y] = await Promise.all([props.params, sessiyaYetakchisi()])
  if (!y) return null
  const [s, ottlar, kut, javob] = await Promise.all([sahifam(y), kengashOttlari(), kutayotganSorov(y.id), oxirgiJavob(y.id)])
  return (
    <>
      <Bosh t="Saytdagi sahifam" izoh="Saytdagi sahifangiz shu ma’lumotlardan tuziladi">
        {s?.ozimniki && s.slug && <a className="yk-t is-oq" href={`/${locale}/biz-haqimizda/boshlangich-tashkilotlar/oliy-talim/${s.slug}`} target="_blank" rel="noopener noreferrer">Sahifamni ko‘rish</a>}
      </Bosh>
      <SahifamVaraqlari asos={`/${locale}/yetakchi`} joriy="malumot" />
      {s?.ozimniki ? (
        <div className="yk-2 is-tahrir">
          <section className="yk-k">
            <h2>Saqlansa, saytda darhol yangilanadi</h2>
            <SahifaForma m={s.m} />
          </section>
          <section className="yk-k yk-surat">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {s.surat ? <img src={s.surat} alt="Saytdagi suratingiz" /> : <span>Surat yo‘q</span>}
            <p className="yk-izoh">Saytdagi suratni Kengash qo‘yadi.</p>
          </section>
        </div>
      ) : (
        <section className="yk-k">
          <h2>Saytdagi sahifa hali Sizga biriktirilmagan</h2>
          <p>{s?.ism ? `Hozir ${y.place} sahifasida ${s.ism} ko‘rsatilgan.` : `${y.place} sahifasida yetakchi ko‘rsatilmagan.`} Kengash tasdiqlagach, sahifa Sizning nomingizga o‘tadi va uni shu yerda to‘ldirasiz.</p>
          <BiriktirishSorovi kutmoqda={!!kut} />
        </section>
      )}
      <section className="yk-k">
        <h2>Guvohnomadagi ma’lumotlaringiz</h2>
        <p>Saqlansa, darhol kuchga kiradi: yangilangan guvohnomangiz Telegramga yuboriladi, raqami o‘zgarmaydi. Ismingiz saytda ham yangilanadi.</p>
        <OzimForma key={y.updatedAt} m={{ f: y.lastName, i: y.firstName, o: y.patronymic ?? '', jins: y.gender ?? '', kurs: y.course ?? '', talim: y.major ?? '', sana: y.appointedAt }} kurslar={KURSLAR} />
      </section>
      <section className="yk-k">
        <h2>Boshqa oliy ta’lim tashkilotiga o‘tish</h2>
        <p>Bu o‘zgarish Kengash tasdig‘i bilan kuchga kiradi. Saylangan sanani ham Kengash belgilaydi.</p>
        {javob && !kut && <p className={javob.status === 'qabul' ? 'yk-ok' : 'yk-xato'}>{javob.status === 'qabul' ? 'Oxirgi so‘rovingiz tasdiqlangan.' : `Oxirgi so‘rovingiz rad etilgan. Sababi: ${javob.answer ?? ''}`}</p>}
        {kut ? <p className="yk-kut">So‘rovingiz Kengashda ko‘rib chiqilmoqda.</p> : <OttForma key={y.place} ott={y.place} ottlar={ottlar} />}
      </section>
    </>
  )
}
