import type { Metadata } from 'next'
import Link from 'next/link'

import { IjroAmal } from '@/components/yetakchi/Ijro'
import { Bosh, vaqt } from '@/components/yetakchi/Qism'
import { bugunSana, nuqtali } from '@/lib/guvohnoma/muddat'
import { sessiyaYetakchisi } from '@/lib/guvohnoma/yetakchi-sessiya'
import { ijroBelgisi } from '@/lib/yetakchi/belgi'
import { ijroOqildi, ijroTop, joriyBosh, qadamlar } from '@/lib/yetakchi/ijro'
import { IJRO, QADAM, TOMON } from '@/lib/yetakchi/ijro-matn'
import { mavzuNomi } from '@/lib/yetakchi/suhbat'
import type { AppealFile } from '@/payload-types'

export const metadata: Metadata = { title: 'Kengashdan kelgan murojaat' }

export default async function KengashMurojaati(props: { params: Promise<{ locale: string; id: string }> }) {
  const [{ locale, id }, y] = await Promise.all([props.params, sessiyaYetakchisi()])
  if (!y) return null
  const a = await ijroTop(y, Number(id))
  const orqa = <Link className="yk-t is-oq" href={`/${locale}/yetakchi/murojaatlar?manba=kengash`}>Ro‘yxatga qaytish</Link>
  if (!a) return <><Bosh t="Murojaat">{orqa}</Bosh><p className="yk-k">Murojaat topilmadi yoki uni Kengash o‘ziga olgan.</p></>
  if (a.ijroYangi) await ijroOqildi(a.id)
  const belgi = await ijroBelgisi(y, a.id)
  const q = await qadamlar(a.id, await joriyBosh(a.id))
  const kech = a.ijro === 'yetakchida' && (a.ijroMuddat ?? '9') < bugunSana()
  const fayl = a.ijroFayl && a.file && typeof a.file === 'object' ? (a.file as AppealFile) : null
  return (
    <>
      <Bosh t={`${mavzuNomi(a.type)}, № ${a.id}`} izoh={`${a.name}, ${vaqt(a.createdAt)}`}>{orqa}</Bosh>
      <section className="yk-k yk-ijro">
        <p>
          <span className={`yk-n ${kech ? 'qizil' : a.ijro === 'qabul' ? 'yashil' : 'sariq'}`}>{kech ? 'Muddati o‘tgan' : IJRO[a.ijro!].k}</span>
          {a.ijro !== 'qabul' && ` Ijro muddati: ${nuqtali(a.ijroMuddat ?? '')}`}
        </p>
        <h2>Murojaat matni</h2>
        <p className="yk-matn">{a.message}</p>
        {fayl && <p><a href={`/api/ijro/murojaat/${a.id}`} target="_blank" rel="noopener noreferrer">{fayl.filename}</a></p>}
        {!a.tgChat && <p className="yk-izoh">Murojaatchining Telegrami ulanmagan. U bilan bog‘lanish zarur bo‘lsa, Kengashga izoh yozing.</p>}
      </section>
      <IjroAmal key={a.ijro} id={a.id} belgi={belgi} holat={a.ijro!} telegram={!!a.tgChat} />
      <section className="yk-k">
        <h2>Ijro tarixi</h2>
        <ol className="yk-tarix">
          {q.map((x) => (
            <li key={x.id} data-tomon={x.tomon}>
              <p><b>{TOMON[x.tomon]}</b> <span>{QADAM[x.tur]}</span> <time>{vaqt(x.vaqt)}</time></p>
              {x.matn && <p className="yk-matn">{x.matn}</p>}
              {x.fayl && <a href={`/api/ijro/qadam/${x.id}`} target="_blank" rel="noopener noreferrer">{x.fayl}</a>}
              {x.xato && x.tomon === 'yetakchi' && <small>Telegramga yetkazilmadi</small>}
            </li>
          ))}
        </ol>
      </section>
    </>
  )
}
