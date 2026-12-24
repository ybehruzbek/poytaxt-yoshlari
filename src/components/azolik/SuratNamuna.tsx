/** 3×4 surat talablari: bitta to‘g‘ri va uchta noto‘g‘ri namuna (chizma — haqiqiy odam surati emas) */
function Odam({ kichik, kozoynak, fon }: { kichik?: boolean; kozoynak?: boolean; fon?: boolean }) {
  return (
    <svg viewBox="0 0 300 400" aria-hidden="true">
      <rect width="300" height="400" fill={fon ? '#c9dfc4' : '#eef2f5'} />
      {fon && (
        <>
          <rect width="90" height="250" fill="#b98f66" />
          <rect x="14" y="20" width="60" height="70" fill="#8fc1e8" />
          <circle cx="256" cy="90" r="60" fill="#5c9a58" />
          <rect x="248" y="130" width="16" height="140" fill="#7a5638" />
        </>
      )}
      <g transform={kichik ? 'translate(84 222) scale(.44)' : undefined}>
        <path d="M8 410C14 326 76 300 122 286V240H178V286C224 300 286 326 292 410Z" fill="#2f5f9e" />
        <path d="M122 284L150 322L178 284V236H122Z" fill="#e3ad88" />
        <path d="M118 288L150 326L182 288L196 300L160 356L150 336L140 356L104 300Z" fill="#fff" />
        <ellipse cx="150" cy="176" rx="62" ry="78" fill="#f0c09c" />
        <path d="M84 176C74 88 112 72 152 72S228 90 216 176C212 146 200 128 176 122C146 130 112 124 100 138C90 150 90 162 84 176Z" fill="#33231d" />
        {kozoynak ? (
          <path d="M92 168H146V186Q144 204 120 204T92 186ZM154 168H208V186Q204 204 180 204T154 186ZM144 172H156V178H144Z" fill="#1b1b1f" />
        ) : (
          <>
            <circle cx="126" cy="180" r="6" fill="#33231d" />
            <circle cx="174" cy="180" r="6" fill="#33231d" />
            <path d="M113 162Q126 155 138 161M162 161Q174 155 187 162" stroke="#33231d" strokeWidth="5" fill="none" strokeLinecap="round" />
          </>
        )}
        <path d="M150 186V206" stroke="#d99a74" strokeWidth="5" strokeLinecap="round" />
        <path d="M132 226Q150 234 168 226" stroke="#b5654c" strokeWidth="5" fill="none" strokeLinecap="round" />
      </g>
    </svg>
  )
}

export function SuratNamuna() {
  return (
    <ul className="az-namuna" aria-label="Surat namunalari">
      <li className="is-ok">
        <Odam />
        <b>To‘g‘ri</b>
        <span>Yuz to‘g‘ridan, fon och</span>
      </li>
      <li>
        <Odam kichik />
        <b>Noto‘g‘ri</b>
        <span>Yuz juda kichik</span>
      </li>
      <li>
        <Odam kozoynak />
        <b>Noto‘g‘ri</b>
        <span>Qora ko‘zoynak</span>
      </li>
      <li>
        <Odam fon />
        <b>Noto‘g‘ri</b>
        <span>Fonda ortiqcha narsalar</span>
      </li>
    </ul>
  )
}
