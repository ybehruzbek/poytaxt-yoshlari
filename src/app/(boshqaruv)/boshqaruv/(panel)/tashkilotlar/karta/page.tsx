/* eslint-disable @next/next/no-img-element -- maxfiy surat, faqat xodim sessiyasi bilan ochiladi */
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'

import { IshShakli } from '@/components/boshqaruv/tashkilot/IshShakli'
import { Royxatcha } from '@/components/boshqaruv/tashkilot/Royxatcha'
import { Top } from '@/components/boshqaruv/Shell'
import { requireUser } from '@/lib/boshqaruv/auth'
import { foizMatn } from '@/lib/boshqaruv/qamrov'
import { tashkilot } from '@/lib/boshqaruv/tashkilot'
import { son } from '@/lib/hisobot-turi'

export const metadata = { title: 'Tashkilot kartasi' }


/** Bitta oliy ta’lim tashkiloti haqida hamma narsa: yetakchi, koordinatorlar, arizalar, a’zolar, murojaatlar va materiallar */
export default async function Karta({ searchParams }: { searchParams: Promise<{ ott?: string }> }) {
  const user = await requireUser()
  if (user.role !== 'admin' && user.role !== 'operator') redirect('/boshqaruv')
  const ott = (await searchParams).ott
  const t = typeof ott === 'string' ? await tashkilot(ott) : null
  if (!t) notFound()
  const y = t.yetakchi
  const p = encodeURIComponent(t.ott)
  return (
    <>
      <Top title={t.ott} crumbs={[{ t: 'Tashkilotlar', href: '/boshqaruv/tashkilotlar' }, { t: 'Tashkilot kartasi' }]} />
      <div className="content karta">
        <section className="card karta__bosh">
          {y ? (
            <>
              {y.surat && <img src={y.surat} alt="" width={96} height={128} />}
              <div>
                <small>Yoshlar yetakchisi</small>
                <h2>{y.ism}</h2>
                <p>
                  {[y.telefon, y.pochta].filter(Boolean).join(', ')}
                  <br />
                  Guvohnoma: {y.raqam}, muddati {y.muddat}. Saylangan sana: {y.saylangan}
                </p>
                <div className="karta__t">
                  <Link className="btn btn-ghost btn-sm" href={`/boshqaruv/kiruvchi/yetakchilar?holat=all&id=${y.id}`}>
                    Guvohnoma va kabinet
                  </Link>
                  {y.suhbat && (
                    <Link className="btn btn-ghost btn-sm" href={`/boshqaruv/suhbatlar?id=${y.suhbat}`}>
                      Telegramda yozish
                    </Link>
                  )}
                  {t.saytda && (
                    <a className="btn btn-ghost btn-sm" href={t.saytda.href} target="_blank" rel="noopener noreferrer">
                      Saytdagi sahifasi
                    </a>
                  )}
                </div>
              </div>
            </>
          ) : (
            <div>
              <span className="pill no-dot t-orange">Guvohnomali yetakchi yo‘q</span>
              <p>{t.saytda ? `Saytda ko‘rsatilgan yetakchi: ${t.saytda.ism}. U guvohnoma olish uchun ariza berishi kerak.` : 'Saytda ham bu tashkilot uchun yetakchi ko‘rsatilmagan.'}</p>
              <IshShakli ott={t.ott} ish={t.ish} />
            </div>
          )}
        </section>
        <div className="karta__son">
          {(
            [
              [t.talaba ? son(t.talaba) : '–', 'talaba', t.talaba ? 'rasmiy ma’lumot bo‘yicha' : 'soni kiritilmagan', ''],
              [son(t.son.azo), 'a’zo', `shu oyda ${t.son.oy}`, `/boshqaruv/azolar?ott=${p}`],
              [foizMatn(t.qamrov), 'talabalar qamrovi', t.talaba ? `${son(t.talabaAzo)} talaba a’zo` : '', ''],
              [t.son.yuqori, 'yuqori bosqichdagi a’zo', '', ''],
              [t.son.koord, 'koordinator', '', `/boshqaruv/koordinatorlar?ott=${p}`],
              [t.son.ariza, 'kutayotgan ariza', '', ''],
            ] as const
          ).map(([n, nom, izoh, href]) => {
            const ich = (
              <>
                <b>{n}</b>
                <span>{nom}</span>
                {izoh && <small>{izoh}</small>}
              </>
            )
            return href ? (
              <Link key={nom} className="card" href={href} prefetch={false}>
                {ich}
              </Link>
            ) : (
              <div key={nom} className="card">
                {ich}
              </div>
            )
          })}
        </div>
        <div className="karta__g">
          <Royxatcha t="Kutayotgan arizalar" l={t.ariza} yoq="Kutayotgan ariza yo‘q" />
          <Royxatcha t="Koordinatorlar" l={t.koord} yoq="Koordinator hali yo‘q" />
          <Royxatcha t="Murojaatlar ijrosi" l={t.murojaat} yoq="Bu tashkilotga murojaat yo‘naltirilmagan" />
          <Royxatcha t="Oxirgi a’zolar" l={t.azolar} yoq="A’zo hali yo‘q" />
          <Royxatcha t="Materiallar" l={t.material} yoq="Material yuborilmagan" />
        </div>
      </div>
    </>
  )
}
