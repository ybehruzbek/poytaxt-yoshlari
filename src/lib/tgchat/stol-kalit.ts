export const BOLIM_KALITLARI = ['yet', 'tah', 'bos', 'vol', 'mur', 'suh'] as const
export const isBolimK = (x: string): x is (typeof BOLIM_KALITLARI)[number] => (BOLIM_KALITLARI as readonly string[]).includes(x)
