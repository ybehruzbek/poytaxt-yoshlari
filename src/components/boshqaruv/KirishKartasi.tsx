import type { ReactNode } from 'react'

import { LoginForm } from './LoginForm'

/** Kirish sahifasi: alohida manzilda ham, kirmagan xodim ochgan bo‘limning o‘zida ham shu chiqadi */
export function KirishKartasi({ joyida, children }: { joyida?: boolean; children?: ReactNode }) {
  return (
    <main className="login">
      <div className="login__card">
        <img className="login__logo" src="/img/logo-uz.webp" width={322} height={180} alt="O‘zbekiston yoshlar ittifoqi Toshkent shahar hududiy Kengashi" />
        <h1>Boshqaruv paneliga kirish</h1>
        <p className="login__sub">Faqat Kengash xodimlari uchun</p>
        {children}
        <LoginForm joyida={joyida} />
        <p className="login__foot">Parolni unutgan bo‘lsangiz, administratorga murojaat qiling.</p>
      </div>
    </main>
  )
}
