/** Sinov fayllari bitta bazada parallel ishlaydi: tozalashda ikki fayl bir-birini kutib qolsa (40P01), qayta uriniladi */
export async function qaytaUrin(f: () => Promise<unknown>, n = 5): Promise<void> {
  for (let i = 1; ; i++) {
    try {
      return void (await f())
    } catch (e) {
      if (i >= n || (e as { cause?: { code?: string } }).cause?.code !== '40P01') throw e
      await new Promise((r) => setTimeout(r, 100 * i))
    }
  }
}
