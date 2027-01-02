import Link from 'next/link'
import { redirect } from 'next/navigation'

import { Top } from '@/components/boshqaruv/Shell'
import { SanaSorovi, TugilganKun } from '@/components/boshqaruv/TugilganKun'
import { requireUser } from '@/lib/boshqaruv/auth'
import { sanaVaqt } from '@/lib/boshqaruv/vaqt'
import { bugunSana, nuqtali, sanaTogri } from '@/lib/guvohnoma/muddat'
import { HOLAT } from '@/lib/tabrik/bayramlar'
import { FASLLAR, isToifa, kunOy, kunQosh, nechaYosh, oyna, SOAT_DAN, SOAT_GACHA, TOIFALAR } from '@/lib/tabrik/tugilgan/umumiy'
import { kunlarSoni, kunRoyxati, tugilganHolati } from '@/lib/tabrik/tugilgan/yubor'
import { botYoqilgan } from '@/lib/tgchat/api'
import { joyHolati } from '@/lib/tgchat/hamma-joy'
import { sorovHolati } from '@/lib/tgchat/tugilgan-sana'

export const metadata = { title: 'Tug‘ilgan kunlar' }

const YOL = '/boshqaruv/tugilgan-kun'
const FASL_NOMI = { bahor: 'Bahor', yoz: 'Yoz', kuz: 'Kuz', qish: 'Qish' } as const

/** Tug‘ilgan kun tabriknomalari: har kuni o‘zi boradi. Kimning tug‘ilgan kuni, kimga yetgani va dizaynlar. Faqat administrator. */
export default async function TugilganKunRoute({ searchParams }: { searchParams: Promise<{ kun?: string; toifa?: string }> }) {
  const user = await requireUser()
  if (user.role !== 'admin') redirect('/boshqaruv')
  const q = await searchParams
  const bugun = bugunSana()
  const kun = q.kun && sanaTogri(q.kun) ? q.kun : bugun
  const toifa = isToifa(q.toifa) ? q.toifa : 'azo'
  const orqa = oyna(bugun)
  const [h, l, kunlar, s, j] = await Promise.all([tugilganHolati(), kunRoyxati(kun), kunlarSoni(orqa[0], orqa.length + 7), sorovHolati(), joyHolati()])
  const bugungi = kun === bugun ? l : await kunRoyxati(bugun)
  const otgan = kunlar.filter((x) => x.sana <= bugun)
  const son = (holat: string) => bugungi.filter((x) => x.holat === holat).length
  const nomi = (s: string) => (s === bugun ? 'Bugun' : s === kunQosh(bugun, -1) ? 'Kecha' : s === kunQosh(bugun, 1) ? 'Ertaga' : kunOy(s))
  return (
    <>
      <Top title="Tug‘ilgan kunlar" crumbs={[{ t: 'Odamlar va tashkilotlar' }, { t: 'Tug‘ilgan kunlar' }]} />
      <div className="content">
        <div className="xg tbk">
          {botYoqilgan() ? (
            <TugilganKun yoqilgan={h.yoqilgan} kim={h.kim} navbatda={otgan.reduce((n, x) => n + x.jami - x.yetdi, 0)} yetmagan={son('xato')} vaqt={`${SOAT_DAN}:00 dan ${SOAT_GACHA}:00 gacha`} telegram={!!user.tgId} />
          ) : (
            <div className="card empty-state">Telegram bot ulanmagan.</div>
          )}
          <section className="card xg__k">
            <h2>Bugun, {kunOy(bugun)}</h2>
            <dl className="tbk__s">
              <div><dt>Tug‘ilgan kuni</dt><dd>{bugungi.length}</dd></div>
              <div><dt>Yetib bordi</dt><dd>{son('yetdi')}</dd></div>
              <div><dt>Navbatda</dt><dd>{son('navbat')}</dd></div>
              <div><dt>Yetmadi</dt><dd>{son('xato')}</dd></div>
              <div><dt>Botni bloklagan</dt><dd>{son('blok')}</dd></div>
              <div><dt>Jami yuborilgan</dt><dd>{h.yetdi}</dd></div>
            </dl>
          </section>
          <section className="card xg__k">
            <h2>Kunlar bo‘yicha</h2>
            <nav className="tbk__n" aria-label="Kunlar">
              {kunlar.map((x) => (
                <Link key={x.sana} href={`${YOL}?kun=${x.sana}`} scroll={false} className={`btn btn-sm ${x.sana === kun ? 'btn-primary' : 'btn-ghost'}`} aria-current={x.sana === kun ? 'page' : undefined}>{nomi(x.sana)}: {x.jami}</Link>
              ))}
            </nav>
            <form className="tbk__k2" action={YOL}>
              <input className="inp" type="date" name="kun" defaultValue={kun} required aria-label="Boshqa kun" />
              <button className="btn btn-primary btn-sm">Ko‘rsatish</button>
            </form>
            <p>{nuqtali(kun)}: {l.length} kishi</p>
            {l.length > 0 && (
              <ul className="tbk__l">
                {l.map((x) => (
                  <li key={x.kim}>
                    <span><b>{x.nom}</b><small>{nechaYosh(x.tug, kun)} yosh. {x.raqam}</small></span>
                    <span>{TOIFALAR.find((t) => t.v === x.toifa)!.t}</span>
                    <span>{kun > bugun ? 'Kuni kelmagan' : HOLAT[x.holat]}{(x.vaqt || (x.holat === 'xato' && x.sabab)) && <small>{x.vaqt ? sanaVaqt(x.vaqt) : x.sabab}</small>}</span>
                    <Link className="btn btn-ghost btn-sm" href={`/boshqaruv/suhbatlar?id=${x.chat}`}>Suhbat</Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="card xg__k">
            <h2>Tug‘ilgan sanasi bor rahbarlar</h2>
            <p>Yetakchi va koordinatorlarning sanasi o‘zi yozgan ma’lumotdan yoki a’zolik va volontyorlik arizasidan olinadi. Sanasi yo‘qlarga tabrik bormaydi.</p>
            <dl className="tbk__s">
              {h.sanasiz.map((x) => <div key={x.toifa}><dt>{TOIFALAR.find((t) => t.v === x.toifa)!.t}</dt><dd>{x.bor} / {x.jami}</dd></div>)}
            </dl>
            <h3>Yetishmayotgan ma’lumotni so‘rash</h3>
            <p>Bot har bir yetakchi va koordinatordan tug‘ilgan sanasi, joyi va surati bo‘lmasa, suratini so‘raydi. Sana va joyini kiritgach, unga a’zolik guvohnomasi o‘zi beriladi. Xuddi shu ma’lumotni kabinetidagi “Ma’lumotlarim” bo‘limida ham to‘ldirishi mumkin.</p>
            <dl className="tbk__s">
              <div><dt>Ma’lumoti yetishmaydi</dt><dd>{s.kerak}</dd></div>
              <div><dt>Hali so‘ralmagan</dt><dd>{s.soralmagan}</dd></div>
              <div><dt>Javobi kutilmoqda</dt><dd>{s.kutilmoqda}</dd></div>
              <div><dt>Botda to‘ldirgan</dt><dd>{s.toldirgan}</dd></div>
            </dl>
            {botYoqilgan() && <SanaSorovi yoqilgan={s.yoqilgan} soralmagan={s.soralmagan} />}
          </section>
          <section className="card xg__k">
            <h2>A’zo va volontyorlarning tug‘ilgan joyi</h2>
            <p>Bot har bir a’zo va volontyordan tug‘ilgan viloyati va tumanini, sanasi yozilmagan bo‘lsa, sanasini ham tugmalar orqali so‘raydi. Xabarlar soat {SOAT_DAN}:00 dan {SOAT_GACHA}:00 gacha, daqiqasiga 30 tadan boradi.</p>
            <dl className="tbk__s">
              <div><dt>Ma’lumoti yetishmaydi</dt><dd>{j.kerak}</dd></div>
              <div><dt>Hali so‘ralmagan</dt><dd>{j.soralmagan}</dd></div>
              <div><dt>Javobi kutilmoqda</dt><dd>{j.kerak - j.soralmagan}</dd></div>
              <div><dt>Botda to‘ldirgan</dt><dd>{j.toldirgan}</dd></div>
            </dl>
            {botYoqilgan() && <SanaSorovi hamma yoqilgan={j.yoqilgan} soralmagan={j.soralmagan} />}
          </section>
          <section className="card xg__k">
            <h2>Dizaynlar</h2>
            <nav className="seg tbk__s2" aria-label="Toifalar">
              {[...TOIFALAR].reverse().map((t) => <Link key={t.v} href={`${YOL}?kun=${kun}&toifa=${t.v}`} scroll={false} className={t.v === toifa ? 'is-act' : undefined} aria-current={t.v === toifa ? 'page' : undefined}>{t.t}</Link>)}
            </nav>
            <div className="tbk__d">
              {(['erkak', 'ayol'] as const).flatMap((j) => FASLLAR.map((f) => (
                <figure key={`${toifa}${f}${j}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/tugilgan/${toifa}-${f}-${j}`} alt={`${FASL_NOMI[f]}, ${j === 'erkak' ? 'erkaklar' : 'ayollar'} uchun tabriknoma`} loading="lazy" width={540} height={960} />
                  <figcaption>{FASL_NOMI[f]}, {j === 'erkak' ? 'erkaklar' : 'ayollar'}</figcaption>
                </figure>
              )))}
            </div>
          </section>
        </div>
      </div>
    </>
  )
}
