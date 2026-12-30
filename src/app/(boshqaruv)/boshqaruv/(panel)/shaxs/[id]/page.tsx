/* eslint-disable @next/next/no-img-element -- maxfiy surat, faqat xodim sessiyasi bilan ochiladi */
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'

import { Top } from '@/components/boshqaruv/Shell'
import { requireUser } from '@/lib/boshqaruv/auth'
import { shaxs } from '@/lib/boshqaruv/shaxs'

export const metadata = { title: 'Shaxs kartasi' }

/** Bitta odamning hamma guvohnomasi, arizasi, murojaati va oxirgi yozishmasi */
export default async function ShaxsKartasi({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser()
  if (user.role !== 'admin' && user.role !== 'operator') redirect('/boshqaruv')
  const id = Number((await params).id)
  const s = Number.isSafeInteger(id) && id > 0 ? await shaxs(id) : null
  if (!s) notFound()
  const turlar = [...new Set(s.yozuvlar.map((x) => x.tur))]
  return (
    <>
      <Top title={s.ism} crumbs={[{ t: 'Odamlar va tashkilotlar' }, { t: 'Shaxs kartasi' }]} />
      <div className="content karta">
        <section className="card karta__bosh">
          {s.surat && <img src={s.surat} alt="" width={96} height={128} />}
          <div>
            {s.joy && <small>{s.joy}</small>}
            <h2>{s.ism}</h2>
            <p>{[s.telefon, s.username && `@${s.username}`, s.pochta].filter(Boolean).join(', ') || 'Aloqa ma’lumoti yo‘q'}</p>
            <div className="karta__t">
              <Link className={s.kutmoqda ? 'btn btn-primary btn-sm' : 'btn btn-ghost btn-sm'} href={`/boshqaruv/suhbatlar?id=${s.id}`}>
                {s.kutmoqda ? 'Javob kutmoqda: yozishmani ochish' : 'Telegram yozishmasi'}
              </Link>
              {s.bloklangan && <span className="pill no-dot t-pink">Botni bloklagan</span>}
            </div>
          </div>
        </section>
        <div className="karta__son">
          {(
            [
              [s.son.soat, 'volontyorlik soati'],
              [s.son.tadbir, 'qatnashgan tadbir'],
              [s.son.yutuq, 'tasdiqlangan yutuq'],
              [s.son.murojaat, 'murojaat'],
            ] as const
          ).map(([n, t]) => (
            <div key={t} className="card">
              <b>{n}</b>
              <span>{t}</span>
            </div>
          ))}
        </div>
        <div className="karta__g">
          {turlar.map((t) => (
            <section key={t} className="card">
              <h3>{t}</h3>
              <ul className="karta__r">
                {s.yozuvlar
                  .filter((x) => x.tur === t)
                  .map((x) => (
                    <li key={x.kalit}>
                      <Link href={x.href} prefetch={false}>
                        <span>
                          <b>{x.nom}</b>
                          <small>{[x.izoh.replace(/\.$/, ''), x.vaqt].filter(Boolean).join('. ')}</small>
                          {x.taxminiy && <small>Faqat telefon raqami bir xil, Telegram hisobi boshqa</small>}
                        </span>
                        <span className={`pill no-dot t-${x.belgi.tone}`}>{x.belgi.t}</span>
                      </Link>
                    </li>
                  ))}
              </ul>
            </section>
          ))}
          <section className="card">
            <h3>Oxirgi yozishma</h3>
            {s.xabarlar.length === 0 ? (
              <p className="empty">Yozishma yo‘q</p>
            ) : (
              <ul className="karta__r is-matn">
                {s.xabarlar.map((x) => (
                  <li key={x.id}>
                    <b>{x.kim}</b>
                    <span>{x.matn}</span>
                    <small>{x.vaqt}</small>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </>
  )
}
