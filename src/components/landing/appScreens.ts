/**
 * Ecranele aplicației de pe prima pagină. Sunt capturi ale dashboardului PFA real, pe date de test;
 * se refac cu `node tests/responsive/landing-shots.mjs` când aplicația își schimbă aspectul.
 */
import acasa from '../../assets/landing/app/acasa.webp'
import acasaBara from '../../assets/landing/app/acasa-bara.webp'
import acasaDesktop from '../../assets/landing/app/acasa-desktop.webp'
import banca from '../../assets/landing/app/banca.webp'
import bancaBara from '../../assets/landing/app/banca-bara.webp'
import cheltuieli from '../../assets/landing/app/cheltuieli.webp'
import cheltuieliDesktop from '../../assets/landing/app/cheltuieli-desktop.webp'
import contabil from '../../assets/landing/app/contabil.webp'
import contabilDesktop from '../../assets/landing/app/contabil-desktop.webp'
import declaratii from '../../assets/landing/app/declaratii.webp'
import documente from '../../assets/landing/app/documente.webp'
import documenteDesktop from '../../assets/landing/app/documente-desktop.webp'
import masina from '../../assets/landing/app/masina.webp'
import masinaBara from '../../assets/landing/app/masina-bara.webp'
import masini from '../../assets/landing/app/masini.webp'
import masiniDesktop from '../../assets/landing/app/masini-desktop.webp'
import suport from '../../assets/landing/app/suport.webp'
import suportDesktop from '../../assets/landing/app/suport-desktop.webp'
import taxe from '../../assets/landing/app/taxe.webp'

export type PhoneScreenKey = 'acasa' | 'banca' | 'cheltuieli' | 'masina' | 'taxe' | 'declaratii'

interface PhoneScreen {
  key: PhoneScreenKey
  src: string
  /** Înălțimea capturii, la 390px lățime. */
  height: number
  /** Cât alunecă ecranul în sus cât stai pe moment, în aceiași pixeli. */
  travel: number
  /** Bara de jos, cu fila lui aprinsă. */
  bar: string
}

export const PHONE_SCREENS: PhoneScreen[] = [
  { key: 'acasa', src: acasa, height: 1180, travel: 330, bar: acasaBara },
  { key: 'banca', src: banca, height: 1180, travel: 300, bar: bancaBara },
  { key: 'cheltuieli', src: cheltuieli, height: 900, travel: 90, bar: bancaBara },
  { key: 'masina', src: masina, height: 860, travel: 70, bar: masinaBara },
  { key: 'taxe', src: taxe, height: 1300, travel: 430, bar: bancaBara },
  { key: 'declaratii', src: declaratii, height: 860, travel: 0, bar: bancaBara },
]

export const DASHBOARD_SCREENS = {
  acasa: { desktop: acasaDesktop, phone: acasa },
  cheltuieli: { desktop: cheltuieliDesktop, phone: cheltuieli },
  documente: { desktop: documenteDesktop, phone: documente },
  contabil: { desktop: contabilDesktop, phone: contabil },
  suport: { desktop: suportDesktop, phone: suport },
  masini: { desktop: masiniDesktop, phone: masini },
}
export type DashboardScreenKey = keyof typeof DASHBOARD_SCREENS
