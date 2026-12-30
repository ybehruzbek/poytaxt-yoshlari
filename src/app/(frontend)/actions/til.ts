'use server'

import { kabinetChat } from '@/lib/kabinet/sessiya'
import { logError } from '@/lib/log-error'
import { ilovaChati } from '@/lib/tgchat/ilova-sessiya'
import { tilBelgila } from '@/lib/tgchat/til'
import { isTil } from '@/lib/til/til'
import { tilYoz } from '@/lib/til/til-server'

/** Til almashtirildi: shu brauzerda eslab qolinadi, odam tanilgan bo‘lsa, bot ham shu tilda yozadi */
export async function tilTanla(til: string): Promise<void> {
  if (!isTil(til)) return
  await tilYoz(til)
  try {
    const id = (await kabinetChat())?.id ?? (await ilovaChati())
    if (id) await tilBelgila(id, til)
  } catch (e) {
    logError('til', e)
  }
}
