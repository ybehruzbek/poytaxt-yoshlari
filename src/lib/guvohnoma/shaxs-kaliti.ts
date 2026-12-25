import { tekis } from '../qidir'

type Shaxs = { lastName?: string | null; firstName?: string | null; birthDate?: string | null }
const kalit = (s: Shaxs) => [s.lastName, s.firstName].map((x) => tekis(x ?? '').replace(/ /g, '')).join('|')

/** Bitta odammi: familiya, ism (imlo farqisiz) va tug‘ilgan sana. Otasining ismi har xil yozilishi yoki yozilmasligi mumkin, hisobga olinmaydi */
export const birOdam = (a: Shaxs, b: Shaxs) => !!a.birthDate && a.birthDate === b.birthDate && kalit(a) === kalit(b) && kalit(a).length > 3
