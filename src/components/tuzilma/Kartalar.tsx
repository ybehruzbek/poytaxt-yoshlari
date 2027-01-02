import Link from 'next/link'

import ikon from '@/lib/tuzilma/ikon.json'
import { yonalish } from '@/lib/tuzilma/tur'

import { TuzilmaBelgisi } from './Belgi'
import './tuzilma-sayt.css'

/** Minglar orasiga ajralmas bo‘shliq: toLocaleString server va brauzerda har xil chiqadi */
export const son = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, '\u00a0')
export type KartaQatori = { id: number; no: string; nom: string; joy: string; toifa: string; kind: string; direction: string; logo: boolean; azo: number; goal: string; surat: number | null }
export const YonalishIkoni = ({ d, k = 24, e = 1.6 }: { d: string; k?: number; e?: number }) => (
  <svg width={k} height={k} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={e} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ikon[yonalish(d).v] }} />
)

/** Tuzilma kartasi: logotipi (bo‘lmasa yo‘nalish belgisi), nomi, tashkiloti va toifasi. Surat va uzun matn tuzilmaning o‘z sahifasida */
export const TuzilmaKartasi = ({ x, asos, joysiz }: { x: KartaQatori; asos: string; /** universitet sahifasida tashkilot nomi takrorlanmaydi */ joysiz?: boolean }) => (
  <Link className="ts-karta" href={`${asos}/${x.no.toLowerCase()}`}>
    <span className={`ts-karta__l ${x.logo ? 'is-logo' : ''}`}>{x.logo ? <TuzilmaBelgisi id={x.id} logo direction={x.direction} k={72} /> : <YonalishIkoni d={x.direction} k={38} />}</span>
    <b data-asl="">{x.nom}</b>
    {!joysiz && <small>{x.joy}</small>}
    <span className="ts-karta__p"><span>{yonalish(x.direction).t}</span>{x.azo > 0 && <span className="nb">{`${son(x.azo)} a’zo`}</span>}</span>
  </Link>
)
export const TuzilmaKartalari = ({ l, asos, joysiz }: { l: KartaQatori[]; asos: string; joysiz?: boolean }) => (
  <ul className={`ts-kartalar ${joysiz ? 'is-joysiz' : ''}`}>{l.map((x) => <li key={x.id}><TuzilmaKartasi x={x} asos={asos} joysiz={joysiz} /></li>)}</ul>
)
