import { Qator } from '@/components/ilova/Qismlar'
import { DOST_BALL, VAZIFA, type Vazifa } from '@/lib/tadbir/ball'
import { ozObro } from '@/lib/tadbir/baza'
import { tadbirlarim } from '@/lib/tadbir/korish'
import type { TgChat } from '@/payload-types'

import { TaklifSozlama } from './Tadbir'
import './tadbir.css'

const HOLAT: Record<string, string> = { boradi: 'Borasiz', navbat: 'Navbatdasiz', bormaydi: 'Bormaysiz' }
/** Kabinetdagi “Tadbirlar”: oldinda turganlari va qatnashganlari */
export async function Tadbirlarim({ L, chat }: { L: (h: string) => string; chat: TgChat }) {
  const { oldinda, otgan } = await tadbirlarim(chat.id)
  const q = (t: (typeof oldinda)[number], o: boolean) => <Qator key={t.id} b="taqvim" t={t.title} izoh={`${t.kun}, soat ${t.soat}. ${t.joy}`} qiymat={o ? 'Qatnashdingiz' : HOLAT[t.holat]} href={L(`/kabinet/tadbirlar/t${t.id}`)} />
  return (
    <div className="il-b">
      {oldinda.length ? <ul className="il-l">{oldinda.map((t) => q(t, false))}</ul> : <section className="il-k"><p>Hozircha yangi tadbir yo‘q. E’lon qilinsa, shu yerda ko‘rinadi.</p></section>}
      {otgan.length > 0 && (
        <section className="il-guruh">
          <h2>Qatnashganlarim</h2>
          <ul className="il-l">{otgan.map((t) => q(t, true))}</ul>
        </section>
      )}
      <ul className="il-l"><Qator b="taqvim" t="Saytdagi hamma tadbirlar" href={L('/faoliyat/tadbirlar')} /></ul>
      <TaklifSozlama on={!chat.tadbirYoq} />
    </div>
  )
}

/** Obro‘: joriy yildagi ball, o‘rin va ball nimadan yig‘ilgani */
export async function Obro({ chat }: { chat: number }) {
  const { men, orin, jami } = await ozObro(chat)
  const qator = (Object.keys(VAZIFA) as Vazifa[]).filter((k) => men?.[k])
  return (
    <section className="td-k">
      <h3>Bu yilgi obro‘yim</h3>
      <div className="td-ball">
        <div><b>{men?.ball ?? 0}</b><small>ball</small></div>
        <div><b>{orin ?? '–'}</b><small>{orin ? `o‘rin, ${jami} kishidan` : 'o‘rin'}</small></div>
        <div><b>{men?.keldiDost ?? 0}</b><small>olib kelgan do‘stim</small></div>
      </div>
      {men && men.ball > 0 ? (
        <dl className="td-dl">
          {qator.map((k) => <div key={k}><dt>{VAZIFA[k].t}</dt><dd>{`${men[k]} × ${VAZIFA[k].b}`}</dd></div>)}
          {men.dost > 0 && <div><dt>Olib kelgan do‘stlarim</dt><dd>{`${men.dost} × ${DOST_BALL}`}</dd></div>}
          {men.ishonch !== null && <div><dt>“Boraman” deb kelganim</dt><dd>{men.ishonch}%</dd></div>}
        </dl>
      ) : (
        <p className="td-iz">Tadbirda qatnashsangiz, yordam bersangiz yoki do‘stingizni olib kelsangiz, ball yig‘iladi. Ball faqat kelganingiz tasdiqlangandan keyin beriladi.</p>
      )}
    </section>
  )
}
