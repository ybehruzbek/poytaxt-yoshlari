/** Yuborilgan e’londagi fayl: rasm ko‘rinadi, video va hujjat havola bo‘ladi. Kabinetda ham, panelda ham shu */
export function ElonFayl({ id, tur, nom }: { id: number; tur?: string | null; nom?: string | null }) {
  const url = `/api/yetakchi/elon/${id}`
  return (
    <a className="elon-fayl" href={url} target="_blank" rel="noopener noreferrer">
      {tur === 'rasm' ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={nom || 'E’lon rasmi'} loading="lazy" />
      ) : (
        `${tur === 'video' ? 'Video' : 'Hujjat'}${nom ? `: ${nom}` : ''}`
      )}
    </a>
  )
}
