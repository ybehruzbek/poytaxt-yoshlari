'use client'

import { useEffect } from 'react'

import { ilovada, ilovaOch } from './ilova'

/** Sayt Telegram ichida ochilganda odam sahifa ochilishi bilan taniladi: keyin istalgan ariza shakli kod so‘ramaydi */
export function TgIlova() {
  useEffect(() => {
    if (ilovada()) void ilovaOch()
  }, [])
  return null
}
