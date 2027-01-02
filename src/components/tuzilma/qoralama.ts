/** Kabinetdan chiqilganda yozib bo‘linmagan tuzilma savolnomalari shu qurilmadan o‘chadi */
export function qoralamaOchir() {
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith('tuzilma-')) localStorage.removeItem(k)
  } catch {}
}
