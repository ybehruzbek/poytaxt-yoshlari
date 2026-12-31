import { Anketa } from '@/components/anketa/Anketa'
import type { anketaAzosi } from '@/lib/anketa/azo'
import { anketaHolati, odamOl } from '@/lib/anketa/baza'
import { OTA_YOSHI, QADAMLAR } from '@/lib/anketa/maydonlar'
import { qadamlar, yoshi } from '@/lib/anketa/tekshiruv'
import { FUQAROLIK } from '@/lib/guvohnoma/daraja'
import { bugunSana, nuqtali } from '@/lib/guvohnoma/muddat'
import type { KabinetMalumot } from '@/lib/kabinet/malumot'
import { jinsNomi } from '@/lib/shaxs'
import { telefonKorinish } from '@/lib/telefon'

/** “Anketam”: bosqichi ma’qullangan yoki Kengash so‘ragan a’zo to‘ldiradi */
export async function AnketaBolimi({ L, x, m: k }: { L: (h: string) => string; x: Awaited<ReturnType<typeof anketaAzosi>>; m: KabinetMalumot }) {
  if (!x)
    return (
      <section className="kbn-k">
        <p>Anketa “Faol” va undan yuqori bosqichga arizangiz ma’qullangandan keyin ochiladi.</p>
      </section>
    )
  const { m, a, daraja } = x
  const odam = odamOl(m)
  const q = new Set(qadamlar(daraja).map((y) => y.k))
  return (
    <Anketa
      ism={m.name}
      raqam={m.certNo ?? ''}
      surat={k.suratId ? `/api/kabinet/surat?v=${k.suratId}` : null}
      bor={(
        [
          ['Tug‘ilgan sanangiz', nuqtali(m.birthDate)],
          ['Jinsingiz', jinsNomi(m.gender)],
          ['Fuqaroligingiz', FUQAROLIK.find((f) => f.v === m.citizenship)?.t ?? ''],
          ['Telefoningiz', telefonKorinish(k.chat.phone || m.phone)],
          ['Elektron pochtangiz', m.email ?? ''],
          ['O‘qish yoki ish joyingiz', m.place],
          ['Hududingiz', m.region ?? ''],
        ] as [string, string][]
      ).filter(([, v]) => v)}
      tuzatish={L('/kabinet/malumotlarim')}
      kabinet={L('/kabinet')}
      odam={odam}
      qadamlar={QADAMLAR.map((y) => y.k).filter((y) => q.has(y))}
      h={await anketaHolati(m, a)}
      toliq={a?.toliqAt && !x.kutmoqda && !a.qoralama ? nuqtali(bugunSana(new Date(a.toliqAt))) : null}
      voyagaYetmagan={!!odam.birthDate && yoshi(odam.birthDate, odam.bugun) < OTA_YOSHI}
    />
  )
}
