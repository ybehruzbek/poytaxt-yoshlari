import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'

import { Top } from '@/components/boshqaruv/Shell'
import { TuzilmaAmal } from '@/components/boshqaruv/TuzilmaAmal'
import { TuzilmaBelgisi } from '@/components/tuzilma/Belgi'
import { TuzilmaMalumoti } from '@/components/tuzilma/Malumot'
import { requireUser } from '@/lib/boshqaruv/auth'
import { sanaVaqt } from '@/lib/boshqaruv/vaqt'
import { nuqtali } from '@/lib/guvohnoma/muddat'
import { telefonKorinish } from '@/lib/telefon'
import { db } from '@/lib/tgchat/yozish'
import { azolarim, idsi, oxshashlar, shaxsOl, tuzilmaOl } from '@/lib/tuzilma/baza'
import { toliqNomi, TUZILMA_HOLATI } from '@/lib/tuzilma/tur'

import '@/components/tuzilma/tuzilma.css'

export const metadata = { title: 'Tuzilma' }

export default async function TuzilmaPanel({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser()
  if (user.role !== 'admin') redirect('/boshqaruv')
  const o = await tuzilmaOl(Number((await params).id))
  if (!o) notFound()
  const bosh = idsi(o.head)
  const [l, oxshash, chat, s] = await Promise.all([azolarim(o.id, ['yangi', 'qabul']), oxshashlar(o), bosh ? (await db()).findByID({ collection: 'tg-chats', id: bosh, depth: 0, overrideAccess: true, disableErrors: true }) : null, bosh ? shaxsOl(bosh) : null])
  const ism = (m: (typeof l)[number]) => [m.lastName, m.firstName, m.patronymic].filter(Boolean).join(' ')
  const azolar = l.filter((m) => m.status === 'qabul')
  const men = azolar.find((m) => m.role === 'rahbar')
  const ochiq = o.status === 'kengashda' || o.status === 'yetakchida'
  return (
    <>
      <Top title={toliqNomi(o)} crumbs={[{ t: 'Odamlar va tashkilotlar' }, { t: 'Talabalar tuzilmalari', href: '/boshqaruv/tuzilmalar' }, { t: o.certNo ?? 'Ariza' }]} />
      <div className="content yks">
        <article className="card yks__k">
          <div className="tz-bosh"><TuzilmaBelgisi id={o.id} logo={!!o.logo} direction={o.direction} v={o.updatedAt} k={72} /><div><h2>{toliqNomi(o)}</h2><p>{TUZILMA_HOLATI[o.status].t}. Ariza sanasi: {sanaVaqt(o.createdAt)}</p></div></div>
          <TuzilmaMalumoti
            o={o}
            telefon={telefonKorinish(chat?.phone)}
            qoshimcha={[
              ['Yetakchining javobi', o.leaderAt ? `${o.leaderName}: ${o.leaderNote || 'tasdiqladi'} (${sanaVaqt(o.leaderAt)})` : o.status === 'yetakchida' ? 'Hali javob bermagan' : 'So‘ralmagan: tashkilotda amaldagi yetakchi yo‘q yoki qamrov kengroq'],
              ['O‘xshash tuzilma', oxshash.length ? oxshash.map((x) => <span key={x.id} style={{ display: 'block' }}><Link href={`/boshqaruv/tuzilmalar/${x.id}`}>{x.name}</Link>, {x.place || 'shahar miqyosida'}, {TUZILMA_HOLATI[x.status].t.toLowerCase()}</span>) : 'Topilmadi'],
              ['Rahbarning guvohnomasi', s ? 'Amaldagi Ittifoq guvohnomasi bor' : 'Amaldagi guvohnomasi yo‘q: ro‘yxatdan o‘tkazib bo‘lmaydi'],
              ['Sababi', o.reason],
              ['Qaror', o.decidedAt && `${o.decidedBy ?? ''}, ${sanaVaqt(o.decidedAt)}`],
            ]}
          />
          {ochiq && <TuzilmaAmal key={o.status} id={o.id} royxatda={false} ogoh={o.status === 'yetakchida' ? 'Yoshlar yetakchisi hali javob bermagan.' : undefined} />}
          {o.status === 'qabul' && <TuzilmaAmal id={o.id} royxatda azolar={azolar.map((m) => ({ id: m.id, ism: `${ism(m)}${m.role === 'rahbar' ? ' (hozirgi rahbar)' : ''}` }))} />}
        </article>
        {o.status === 'qabul' && (
          <article className="card yks__k">
            <h2>Guvohnomalar</h2>
            <div className="tz-ikki">
              {[{ t: 'Tuzilma guvohnomasi', k: o.certToken, v: o.updatedAt, no: o.certNo }, ...(men ? [{ t: `Rahbar guvohnomasi, ${nuqtali(men.certValidUntil)} gacha`, k: men.certToken, v: men.updatedAt, no: men.certNo }] : [])].map((g) => (
                <div key={g.no}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- shaxsiy rasm, umumiy rasm keshiga tushmasin */}
                  <img className="tz-guv" src={`/api/tuzilma/${g.k}/guvohnoma.webp?v=${encodeURIComponent(g.v)}`} alt={g.t} loading="lazy" />
                  <p>{g.t}: {g.no}. <a href={`/api/tuzilma/${g.k}/guvohnoma.pdf`} download>PDF</a></p>
                </div>
              ))}
            </div>
            <p><a href={`/uz/faoliyat/talabalar-tuzilmalari/${o.certNo!.toLowerCase()}`} target="_blank" rel="noopener noreferrer">Saytdagi sahifasi</a></p>
          </article>
        )}
        {l.length > 0 && (
          <article className="card yks__k">
            <h2>A’zolar: {azolar.length}</h2>
            <ul className="yks__l">{l.map((m) => <li key={m.id}><b>{ism(m)}</b><span>{m.place}</span><span>{m.status === 'yangi' ? 'Rahbar javobini kutmoqda' : `${m.role === 'rahbar' ? 'Rahbar, ' : ''}${m.certNo}`}</span></li>)}</ul>
          </article>
        )}
      </div>
    </>
  )
}
