import Link from 'next/link'

import ikon from '@/lib/tuzilma/ikon.json'
import { turi, yonalish } from '@/lib/tuzilma/tur'

import { TuzilmaBelgisi } from './Belgi'
import './tuzilma-sayt.css'

export type KartaQatori = { id: number; no: string; nom: string; joy: string; toifa: string; kind: string; direction: string; logo: boolean; azo: number; goal: string; surat: number | null }
export const YonalishIkoni = ({ d, k = 24, e = 1.6 }: { d: string; k?: number; e?: number }) => (
  <svg width={k} height={k} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={e} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ikon[yonalish(d).v] }} />
)

/** Tuzilma kartasi: oxirgi yangilik surati (bo‘lmasa yo‘nalish belgisi), logotipi, nomi va maqsadi */
export const TuzilmaKartasi = ({ x, asos, joysiz }: { x: KartaQatori; asos: string; /** universitet sahifasida tashkilot nomi takrorlanmaydi */ joysiz?: boolean }) => (
  <Link className="ts-karta" href={`${asos}/${x.no.toLowerCase()}`}>
    <span className="ts-karta__r">
      {/* eslint-disable-next-line @next/next/no-img-element -- tayyor kichraytirilgan WEBP */}
      {x.surat ? <img src={`/api/tuzilma/rasm/${x.surat}?k=480`} alt="" loading="lazy" /> : <YonalishIkoni d={x.direction} k={230} e={0.7} />}
      <em>{yonalish(x.direction).t}</em>
    </span>
    <span className="ts-karta__l">{x.logo ? <TuzilmaBelgisi id={x.id} logo direction={x.direction} k={52} /> : <YonalishIkoni d={x.direction} k={34} />}</span>
    <b data-asl="">{x.nom}</b>
    {!joysiz && <small>{x.joy}</small>}
    <span className="ts-karta__m" data-asl="">{x.goal}</span>
    <span className="ts-karta__p"><span>{turi(x.kind).t}</span>{x.azo > 0 && <span>{`${x.azo} a’zo`}</span>}</span>
  </Link>
)
export const TuzilmaKartalari = ({ l, asos, joysiz }: { l: KartaQatori[]; asos: string; joysiz?: boolean }) => (
  <ul className={`ts-kartalar ${joysiz ? 'is-joysiz' : ''}`}>{l.map((x) => <li key={x.id}><TuzilmaKartasi x={x} asos={asos} joysiz={joysiz} /></li>)}</ul>
)
