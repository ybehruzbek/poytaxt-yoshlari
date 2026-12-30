'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'

import { ilovada, ilovaOch, imzoli, webApp } from './ilova'

const YOQ = {
  kabinet: 'Bu Telegram hisobi bilan hali ariza berilmagan. Avval a’zo bo‘ling: botda “A’zo bo‘lish” tugmasini bosing.',
  yetakchi: 'Bu Telegram hisobida kabinetga kirish huquqi yo‘q: u amaldagi yetakchi yoki muallifga ochiladi.',
}

/**
 * Kabinet botdagi tugma bilan ochilsa, parol so‘ralmaydi: Telegram imzosi tekshiriladi. Oddiy brauzerda hech narsa qilmaydi.
 * `ochiq` — sessiya bor: baribir tekshiriladi, telefonda Telegram hisobi almashgan bo‘lsa, kabinet ham almashadi. Bunda xato ko‘rsatilmaydi
 */
export function TgKirish({ tur, ochiq = false }: { tur: keyof typeof YOQ; ochiq?: boolean }) {
  const router = useRouter()
  const [kim, setKim] = useState('')
  const [holat, setHolat] = useState<{ kutish: boolean; xato: string }>({ kutish: false, xato: '' })
  const kir = async () => {
    setKim('')
    setHolat({ kutish: !ochiq, xato: '' })
    const r = await ilovaOch()
    setHolat({ kutish: false, xato: !r ? '' : r.ok ? (r[tur] ? '' : YOQ[tur]) : r.message })
    // ochiq kabinet rad etilsa ham yangilanadi: server uni yopgan bo‘lishi mumkin (boshqa Telegram hisobi)
    if (r?.[tur] || ochiq) router.refresh()
  }
  useEffect(() => {
    if (!imzoli()) return
    // eslint-disable-next-line react-hooks/set-state-in-effect -- natija serverdan keladi
    if (ilovada()) return void kir()
    // brauzerda ochilgan havola: birovning kabinetiga bilmay kirib qolmaslik uchun hisob nomi ko‘rsatilib, rozilik so‘raladi
    void webApp().then((w) => {
      const u = w?.initDataUnsafe?.user
      if (w?.initData) setKim([u?.first_name, u?.username && `@${u.username}`].filter(Boolean).join(', ') || 'Telegram hisobi')
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- faqat sahifa ochilganda
  }, [])
  return (
    <>
      {kim && (
        <p className="yk-kut az-izoh" role="status">
          Bu havola <b>{kim}</b> kabinetini ochadi. Bu Sizning hisobingiz bo‘lmasa, davom etmang.{' '}
          <button type="button" className="kbn-kich" onClick={() => void kir()}>
            Ha, bu men
          </button>
        </p>
      )}
      {holat.kutish && <p className="yk-kut az-izoh" role="status">Kabinetingiz ochilmoqda…</p>}
      {holat.xato && !ochiq && <p className="yk-xato az-err" role="alert">{holat.xato}</p>}
    </>
  )
}
