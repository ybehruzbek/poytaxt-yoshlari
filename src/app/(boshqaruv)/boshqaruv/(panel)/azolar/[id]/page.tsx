import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'

import { Bolaklar } from '@/components/boshqaruv/anketa/Bolaklar'
import { Sora } from '@/components/boshqaruv/anketa/Sora'
import { Top } from '@/components/boshqaruv/Shell'
import { anketaSahifasi } from '@/lib/boshqaruv/anketa'
import { requireUser } from '@/lib/boshqaruv/auth'
import { isId } from '@/lib/boshqaruv/guard'

import '@/components/boshqaruv/anketa/anketa.css'

export const metadata = { title: 'A’zo anketasi' }

/** Bitta a’zoning anketasi: ochiq javoblari, yopiq hujjat ma’lumoti va tizim hisoblagan faolligi */
export default async function AzoAnketasi({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser()
  if (user.role !== 'admin' && user.role !== 'operator') redirect('/boshqaruv')
  const id = Number((await params).id)
  const a = isId(id) ? await anketaSahifasi(id) : null
  if (!a) notFound()
  const admin = user.role === 'admin'
  return (
    <>
      <Top title={a.ism} crumbs={[{ t: 'Iqtidorlar bazasi', href: '/boshqaruv/iqtidorlar' }, { t: 'A’zo anketasi' }]} />
      <div className="content an">
        <section className="card an__bosh">
          {/* eslint-disable-next-line @next/next/no-img-element -- maxfiy surat, faqat xodim sessiyasi bilan ochiladi */}
          {a.surat ? <img src={a.surat} alt="" width={78} height={104} /> : <i aria-hidden="true">{[...a.ism][0]}</i>}
          <div>
            <h2>{a.ism}</h2>
            <p>{[a.daraja, a.raqam, a.joy, a.yosh !== null && `${a.yosh} yosh`].filter(Boolean).join(', ')}</p>
            <p className="an__holat">
              <span className={`pill no-dot t-${a.toliq ? 'green' : 'yellow'}`}>{a.toliq ? `Anketa to‘liq, ${a.toliq}` : a.sorov ? `Anketa kutilmoqda, ${a.sorov} dan beri` : 'Anketa to‘ldirilmagan'}</span>
              {!a.amalda && <span className="pill no-dot t-pink">Guvohnomasi amalda emas</span>}
            </p>
          </div>
          <nav>
            {admin && a.amalda && <Sora id={a.id} yangilash={!!a.toliq} />}
            {a.chat && (
              <Link className="btn btn-ghost btn-sm" href={`/boshqaruv/suhbatlar?id=${a.chat}`} prefetch={false}>
                Telegramda yozish
              </Link>
            )}
            <Link className="btn btn-ghost btn-sm" href={`/boshqaruv/kiruvchi/azolik?holat=all&id=${a.id}`} prefetch={false}>
              A’zolik yozuvi
            </Link>
          </nav>
        </section>
        <Bolaklar id={a.id} admin={admin} bolaklar={a.bolaklar} asosiy={a.asosiy} ota={a.ota} korgan={a.korgan} />
        <section className="card an__son" aria-label="Tizim o‘zi hisoblaydi">
          <h3>Tizim o‘zi hisoblaydi</h3>
          {(
            [
              [a.son.tadbir, 'tadbir'],
              [a.son.soat, 'volontyorlik soati'],
              [a.son.yutuq, 'tasdiqlangan yutuq'],
            ] as const
          ).map(([n, t]) => (
            <span key={t}>
              <b>{String(n).replace('.', ',')}</b> {t}
            </span>
          ))}
        </section>
      </div>
    </>
  )
}
