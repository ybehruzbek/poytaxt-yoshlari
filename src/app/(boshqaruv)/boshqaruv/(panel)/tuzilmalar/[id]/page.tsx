import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'

import { Top } from '@/components/boshqaruv/Shell'
import { TuzilmaAmal } from '@/components/boshqaruv/TuzilmaAmal'
import { TuzilmaBelgisi } from '@/components/tuzilma/Belgi'
import { TuzilmaMalumoti } from '@/components/tuzilma/Malumot'
import { YangilikKartasi } from '@/components/tuzilma/YangilikKartasi'
import { YangilikQarori } from '@/components/tuzilma/Yangiliklar'
import { yangilikPaneldan } from '@/lib/boshqaruv/tuzilma-actions'
import { requireUser } from '@/lib/boshqaruv/auth'
import { sanaVaqt } from '@/lib/boshqaruv/vaqt'
import { bugunSana } from '@/lib/guvohnoma/muddat'
import { telefonKorinish } from '@/lib/telefon'
import { db } from '@/lib/tgchat/yozish'
import { bekorQilingan, hammaYangiligi, idsi, oxshashlar, shaxsOl, tasdiqTosigi, tuzilmaOl } from '@/lib/tuzilma/baza'
import { DARAJA, faollik } from '@/lib/tuzilma/faollik'
import { toliqNomi, TUZILMA_HOLATI, xulosaNomi } from '@/lib/tuzilma/tur'

import '@/components/tuzilma/tuzilma.css'

export const metadata = { title: 'Tuzilma' }

export default async function TuzilmaPanel({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser()
  if (user.role !== 'admin') redirect('/boshqaruv')
  const o = await tuzilmaOl(Number((await params).id))
  if (!o) notFound()
  const bosh = idsi(o.head)
  const [oxshash, chat, s] = await Promise.all([oxshashlar(o), bosh ? (await db()).findByID({ collection: 'tg-chats', id: bosh, depth: 0, overrideAccess: true, disableErrors: true }) : null, bosh ? shaxsOl(bosh) : null])
  const bekor = !!bosh && !s && (await bekorQilingan(bosh))
  const ochiq = o.status === 'kengashda' || o.status === 'yetakchida'
  const tosiq = await tasdiqTosigi(o)
  const yangilik = await hammaYangiligi(o.id)
  const ozgarish = (await (await db()).find({ collection: 'xodim-jurnali', where: { and: [{ tur: { equals: 'student-orgs' } }, { yozuv: { equals: o.id } }] }, sort: '-id', limit: 20, depth: 0, overrideAccess: true })).docs
  const f = faollik({ ...o, news: yangilik.filter((x) => x.status === 'qabul').map((x) => x.day) }, bugunSana())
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
              ['Yetakchining xulosasi', o.leaderView ? `${xulosaNomi(o.leaderView)}. ${o.leaderName}, ${o.leaderAt ? sanaVaqt(o.leaderAt) : 'ariza qayta yuborilgunga qadar'}${o.leaderNote ? `. Izohi: ${o.leaderNote}` : ''}${o.scope !== 'ott' ? '. Diqqat: shundan keyin ariza boshqa qamrovda qayta yuborilgan' : ''}` : o.status === 'yetakchida' ? 'Hali javob bermagan' : 'So‘ralmagan: tashkilotda amaldagi yetakchi yo‘q yoki qamrov kengroq'],
              ['O‘xshash tuzilma', oxshash.length ? oxshash.map((x) => <span key={x.id} style={{ display: 'block' }}><Link href={`/boshqaruv/tuzilmalar/${x.id}`}>{x.name}</Link>, {x.place || 'shahar miqyosida'}, {TUZILMA_HOLATI[x.status].t.toLowerCase()}</span>) : 'Topilmadi'],
              ['Ittifoq a’zoligi', s ? 'Amaldagi guvohnomasi bor' : bekor ? 'Guvohnomasi bekor qilingan: ro‘yxatdan o‘tkazib bo‘lmaydi' : 'A’zo emas. Bu ro‘yxatdan o‘tishga to‘siq bo‘lmaydi'],
              ['Sababi', o.reason],
              ['Qaror', o.decidedAt && `${o.decidedBy ?? ''}, ${sanaVaqt(o.decidedAt)}`],
            ]}
          />
          {bosh && <p><Link className="btn btn-sm btn-ghost" href={`/boshqaruv/suhbatlar?id=${bosh}`}>Rahbar bilan suhbat</Link></p>}
          {ochiq && <TuzilmaAmal key={o.status} id={o.id} royxatda={false} tosiq={tosiq.tur === 'yetakchi' ? tosiq.matn : undefined} ozi={tosiq.tur === 'ozi' ? tosiq.matn : undefined} ogoh={f.daraja === 'nomiga' ? 'Bu tuzilma nomiga ochilgan bo‘lishi mumkin.' : undefined} />}
          {o.status === 'qabul' && <TuzilmaAmal id={o.id} royxatda />}
        </article>
        <article className="card yks__k">
          <h2>Faolligi: {f.daraja === 'malumotsiz' ? '' : `${f.ball} ball, `}{DARAJA[f.daraja].t.toLowerCase()}</h2>
          <p>Baho rahbar yozgan ma’lumot, dalil havolalari va yetakchi xulosasidan hisoblanadi. U faqat shu yerda ko‘rinadi va qaroringiz uchun yordamchi, xolos.</p>
          <ul className="tz-omil">{f.omillar.map((x) => <li key={x.t}><span>{x.t} <small>{x.izoh}</small></span><strong>{x.ball} / {x.eng}</strong><i><b style={{ width: `${(x.ball / x.eng) * 100}%` }} /></i></li>)}</ul>
        </article>
        {ozgarish.length > 0 && <article className="card yks__k"><h2>Sahifadagi o‘zgarishlar</h2><ul className="yks__x">{ozgarish.map((x) => <li key={x.id}><b>{x.kim}</b> <time>{sanaVaqt(x.createdAt)}</time><p>{x.amal}</p>{x.izoh && <p style={{ whiteSpace: 'pre-line' }}>{x.izoh}</p>}</li>)}</ul></article>}
        {yangilik.length > 0 && <article className="card yks__k"><h2>Yangiliklari: {yangilik.length}</h2><div className="tz-yanglar">{yangilik.slice(0, 30).map((x) => <YangilikKartasi key={x.id} x={x}>{x.status === 'rad' ? <p>Chiqarilmagan. Sababi: {x.reason}</p> : <YangilikQarori id={x.id} chiqqan={x.status === 'qabul'} amal={yangilikPaneldan} panel />}</YangilikKartasi>)}</div></article>}
        {o.status === 'qabul' && (
          <article className="card yks__k">
            <h2>Guvohnoma</h2>
            {/* eslint-disable-next-line @next/next/no-img-element -- shaxsiy rasm, umumiy rasm keshiga tushmasin */}
            <img className="tz-guv" style={{ maxWidth: 640 }} src={`/api/tuzilma/${o.certToken}/guvohnoma.webp?v=${encodeURIComponent(o.updatedAt)}`} alt="Tuzilma guvohnomasi" loading="lazy" />
            <p>{o.certNo}. <a href={`/api/tuzilma/${o.certToken}/guvohnoma.pdf`} download>PDF</a>, <a href={`/uz/faoliyat/talabalar-tuzilmalari/${o.certNo!.toLowerCase()}`} target="_blank" rel="noopener noreferrer">saytdagi sahifasi</a></p>
          </article>
        )}
      </div>
    </>
  )
}
