import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'

import { Top } from '@/components/boshqaruv/Shell'
import { TuzilmaAmal } from '@/components/boshqaruv/TuzilmaAmal'
import { Eslatish, LogoOlish, QaytaYuborish } from '@/components/boshqaruv/TuzilmaTugmalar'
import { TuzilmaMatni } from '@/components/boshqaruv/TuzilmaMatni'
import { ArizaYoli, type QadamHolati } from '@/components/boshqaruv/TuzilmaYoli'
import { TuzilmaBelgisi } from '@/components/tuzilma/Belgi'
import { TuzilmaMalumoti } from '@/components/tuzilma/Malumot'
import { YangilikKartasi } from '@/components/tuzilma/YangilikKartasi'
import { YangilikQarori } from '@/components/tuzilma/Yangiliklar'
import { yangilikPaneldan } from '@/lib/boshqaruv/tuzilma-actions'
import { requireUser } from '@/lib/boshqaruv/auth'
import { sanaVaqt } from '@/lib/boshqaruv/vaqt'
import { bugunSana } from '@/lib/guvohnoma/muddat'
import { amaldagiYetakchi } from '@/lib/guvohnoma/rahbar'
import { telefonKorinish } from '@/lib/telefon'
import { db } from '@/lib/tgchat/yozish'
import { bekorQilingan, hammaYangiligi, idsi, oxshashlar, shaxsOl, tasdiqTosigi, tuzilmaOl } from '@/lib/tuzilma/baza'
import { DARAJA, faollik } from '@/lib/tuzilma/faollik'
import { ishlar, MATN, toifasi, toliqNomi, TUZILMA_HOLATI, xulosaNomi } from '@/lib/tuzilma/tur'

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
  const yetakchi = o.scope === 'ott' && o.place ? await amaldagiYetakchi(o.place) : null
  const yangilik = await hammaYangiligi(o.id)
  const ozgarish = (await (await db()).find({ collection: 'xodim-jurnali', where: { and: [{ tur: { equals: 'student-orgs' } }, { yozuv: { equals: o.id } }] }, sort: '-id', limit: 20, depth: 0, overrideAccess: true })).docs
  const f = faollik({ ...o, news: yangilik.filter((x) => x.status === 'qabul').map((x) => x.day) }, bugunSana())
  const yetdi = o.certNo && bosh ? (await (await db()).find({ collection: 'tg-messages', where: { and: [{ chat: { equals: bosh } }, { dir: { equals: 'out' } }, { fileName: { equals: `guvohnoma-${o.certNo}.jpg` } }] }, sort: '-createdAt', limit: 1, depth: 0, overrideAccess: true })).docs[0]?.createdAt : null
  const [A, Y, K, G] = o.status === 'qabul' ? [3, 3, 3, 3] : o.status === 'kengashda' ? [3, o.leaderAt ? 3 : 0, 1, 0] : o.status === 'yetakchida' ? [3, 1, 0, 0] : o.status === 'tuzatish' ? [1, 0, 0, 0] : [3, 3, 3, 0]
  const h = (n: number): QadamHolati => (n === 3 ? 'bajarildi' : n === 1 ? 'hozir' : 'kutadi')
  const yol = [
    { t: 'Ariza', d: o.status === 'tuzatish' ? 'Rahbar tuzatmoqda' : sanaVaqt(o.createdAt), h: h(A) },
    { t: 'Yetakchi tasdig‘i', d: o.leaderAt ? `${o.leaderName}, ${sanaVaqt(o.leaderAt)}` : o.status === 'yetakchida' ? (yetakchi ? 'Javobi kutilmoqda' : 'Hali ro‘yxatdan o‘tmagan') : o.status === 'qabul' ? 'Kengash tekshirgan' : tosiq.tur === 'ozi' ? 'Qamrovi keng, Kengash tekshiradi' : 'Navbati kelmagan', h: h(Y) },
    { t: 'Kengash qarori', d: o.status === 'kengashda' ? 'Sizning qaroringiz kerak' : o.decidedAt ? `${o.decidedBy ?? ''}, ${sanaVaqt(o.decidedAt)}` : 'Navbati kelmagan', h: h(K) },
    { t: 'Guvohnoma va sayt', d: o.status === 'qabul' ? (o.certNo ?? '') : 'Qarordan keyin o‘zi chiqadi', h: h(G) },
  ]
  return (
    <>
      <Top title={toliqNomi(o)} crumbs={[{ t: 'Odamlar va tashkilotlar' }, { t: 'Talabalar tuzilmalari', href: '/boshqaruv/tuzilmalar' }, { t: o.certNo ?? 'Ariza' }]} />
      <div className="content yks">
        <ArizaYoli l={yol} />
        <section className="card yks__k tz-karor" aria-label="Guvohnoma">
          {/* eslint-disable-next-line @next/next/no-img-element -- shaxsiy rasm, umumiy rasm keshiga tushmasin */}
          {(ochiq || o.status === 'qabul') && <img className="tz-guv" src={`/api/xodim/tuzilmalar/${o.id}?v=${encodeURIComponent(o.updatedAt)}`} alt={o.status === 'qabul' ? 'Tuzilma guvohnomasi' : 'Guvohnoma namunasi'} loading="lazy" />}
          <div>
            {o.status === 'qabul' ? (
              <>
                <h2>Guvohnoma berilgan: {o.certNo}</h2>
                <p>Bergan: {o.decidedBy}, <span className="nb">{sanaVaqt(o.certIssuedAt!)}</span>. {yetdi ? <>Rahbarning Telegramiga yetib borgan: <span className="nb">{sanaVaqt(yetdi)}</span>.</> : 'Rahbarning Telegramiga hali yetib bormagan, tizim qayta urinib turadi.'}</p>
                <div className="yks__t">
                  <a className="btn btn-sm btn-primary" href={`/api/tuzilma/${o.certToken}/guvohnoma.pdf`} download>PDF yuklab olish</a>
                  <a className="btn btn-sm btn-ghost" href={`/uz/faoliyat/talabalar-tuzilmalari/${o.certNo!.toLowerCase()}`} target="_blank" rel="noopener noreferrer">Saytdagi sahifasi</a>
                  <QaytaYuborish id={o.id} />
                </div>
                <TuzilmaAmal id={o.id} royxatda />
              </>
            ) : ochiq ? (
              <>
                <h2>{tosiq.tur === 'yetakchi' ? 'Yetakchi tasdig‘i kutilmoqda' : 'Guvohnoma berish'}</h2>
                <p>{tosiq.tur === 'yetakchi' ? yetakchi ? 'Yetakchi kabinetida tuzilma borligini tasdiqlagach, shu yerda “Guvohnoma berish” tugmasi chiqadi.' : 'Universitetda yetakchi bor, lekin u tizimda hali kabinet ochmagan. Yetakchi ro‘yxatdan o‘tgach, ariza unga o‘zi ko‘rinadi.' : tosiq.tur === 'ozi' ? `${tosiq.matn} Pastdagi ma’lumotni ko‘ring, rahbari bilan gaplashing. Hammasi to‘g‘ri bo‘lsa, guvohnoma bering.` : `${o.leaderName} tuzilma borligini va ma’lumotlari haqqoniyligini tasdiqlagan. Guvohnoma shu ko‘rinishda chiqadi, raqami berilganda qo‘yiladi.`}</p>
                <TuzilmaAmal key={o.status} id={o.id} royxatda={false} tosiq={tosiq.tur === 'yetakchi' ? tosiq.matn : undefined} ozi={tosiq.tur === 'ozi' ? tosiq.matn : undefined} ogoh={f.daraja === 'nomiga' ? 'Bu tuzilma nomiga ochilgan bo‘lishi mumkin.' : undefined} />
                {tosiq.tur === 'yetakchi' && o.place && <Eslatish joy={o.place} bor={!!yetakchi} />}
              </>
            ) : (
              <>
                <h2>{TUZILMA_HOLATI[o.status].t}</h2>
                <p>{o.reason ? `Sababi: ${o.reason}` : ''}</p>
              </>
            )}
            {bosh && <p><Link className="btn btn-sm btn-ghost" href={`/boshqaruv/suhbatlar?id=${bosh}`}>Rahbar bilan suhbat</Link></p>}
          </div>
        </section>
        <article className="card yks__k">
          <div className="tz-bosh"><TuzilmaBelgisi id={o.id} logo={!!o.logo} direction={o.direction} v={o.updatedAt} k={72} /><div><h2>{toliqNomi(o)}</h2><p>{toifasi(o).t}. Ariza sanasi: {sanaVaqt(o.createdAt)}</p>{o.logo && <LogoOlish id={o.id} />}</div></div>
          <TuzilmaMatni id={o.id} v={o.updatedAt} matn={Object.fromEntries(MATN.map((m) => [m.k, o[m.k] ?? '']))} ishlar={ishlar(o.works).map((x) => x.t)} />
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
        </article>
        <article className="card yks__k">
          <h2>Faolligi: {f.daraja === 'malumotsiz' ? '' : `${f.ball} ball, `}{DARAJA[f.daraja].t.toLowerCase()}</h2>
          <p>Baho rahbar yozgan ma’lumot, dalil havolalari va yetakchi xulosasidan hisoblanadi. U faqat shu yerda ko‘rinadi va qaroringiz uchun yordamchi, xolos.</p>
          <ul className="tz-omil">{f.omillar.map((x) => <li key={x.t}><span>{x.t} <small>{x.izoh}</small></span><strong>{x.ball} / {x.eng}</strong><i><b style={{ width: `${(x.ball / x.eng) * 100}%` }} /></i></li>)}</ul>
        </article>
        {ozgarish.length > 0 && <article className="card yks__k"><h2>Sahifadagi o‘zgarishlar</h2><ul className="yks__x">{ozgarish.map((x) => <li key={x.id}><b>{x.kim}</b> <time>{sanaVaqt(x.createdAt)}</time><p>{x.amal}</p>{x.izoh && <p style={{ whiteSpace: 'pre-line' }}>{x.izoh}</p>}</li>)}</ul></article>}
        {yangilik.length > 0 && <article className="card yks__k"><h2>Yangiliklari: {yangilik.length}</h2><div className="tz-yanglar">{yangilik.slice(0, 30).map((x) => <YangilikKartasi key={x.id} x={x}>{x.status === 'rad' ? <p>Chiqarilmagan. Sababi: {x.reason}</p> : <YangilikQarori id={x.id} chiqqan={x.status === 'qabul'} amal={yangilikPaneldan} panel />}</YangilikKartasi>)}</div></article>}
      </div>
    </>
  )
}
