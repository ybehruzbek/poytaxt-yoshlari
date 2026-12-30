import { koordSoni, type Kun, son, type Tarkib } from '@/lib/hisobot-turi'

const OY = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr']
const kunNomi = (s: string) => `${Number(s.slice(8))}-${OY[Number(s.slice(5, 7)) - 1]}`

/** Kunlik yangi a’zolar: bugungi kun ajralib turadi */
export function AzoOsishi({ l }: { l: Kun[] }) {
  const eng = Math.max(1, ...l.map((x) => x.n))
  const jami = l.reduce((s, x) => s + x.n, 0)
  return (
    <>
      <p className="yk-osish">
        <b>{son(jami)}</b> {`nafar yangi a’zo, oxirgi ${l.length}\u00a0kunda`}
      </p>
      <div className="yk-ustun is-kun" role="img" aria-label={jami ? `Kunlar bo‘yicha: ${l.filter((x) => x.n).map((x) => `${kunNomi(x.kun)} ${x.n}`).join(', ')}` : 'Bu davrda yangi a’zo qo‘shilmagan'}>
        {l.map((x) => (
          <div key={x.kun}>
            <b>{x.n > 0 ? x.n : ''}</b>
            <i style={{ height: `${Math.round((x.n / eng) * 130)}px` }} />
            <span>{Number(x.kun.slice(8))}</span>
          </div>
        ))}
      </div>
      <p className="yk-izoh yk-oraliq">{`${kunNomi(l[0].kun)} – ${kunNomi(l[l.length - 1].kun)}`}</p>
    </>
  )
}

/** Kengash tarkibi: koordinatorlarning uch turi va ular qamragan fakultetlar */
export function TarkibSonlari({ t }: { t: Tarkib }) {
  return (
    <dl className="yk-tarkib">
      {([['Jami koordinatorlar', koordSoni(t)], ['Universitet yo‘nalish koordinatorlari', t.yonalish], ['Fakultet bosh koordinatorlari', t.fakultet], ['Fakultet yo‘nalish koordinatorlari', t.fakyonalish]] as const).map(([nom, n]) => (
        <div key={nom}>
          <dt>{nom}</dt>
          <dd>{son(n)}</dd>
        </div>
      ))}
    </dl>
  )
}
