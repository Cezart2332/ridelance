import type { CSSProperties } from 'react'

import type { Car } from '../../../services/cars.service'
import type { CompanyPageBlock, CompanyPageTheme, PublicCompany } from '../../../services/company.service'

/** Ce știe fiecare bloc despre pagina din jurul lui. */
export interface SiteContext {
  company: PublicCompany
  theme: CompanyPageTheme
  /** Blocurile care chiar se văd: un buton nu trimite la unul care lipsește. */
  blocks: CompanyPageBlock[]
  preview: boolean
  /** Pânza constructorului: blocurile goale spun ce le lipsește. */
  editing: boolean
}

/** Inițialele iau culoarea firmei când nu există logo: altfel o pastilă albastră stă într-un antet verde. */
export const avatarStyle = (company: PublicCompany): CSSProperties | undefined =>
  company.logoUrl ? undefined : { background: 'var(--cs-accent)', color: 'var(--cs-button-text)' }

export function hasCarPin(car: Car): boolean {
  return car.details?.latitude != null && car.details?.longitude != null
}

/** Un website scris „firma.ro" e tot un website; fără schemă, browserul l-ar lua ca rută internă. */
export function normalizeUrl(website: string): string {
  return /^https?:\/\//i.test(website) ? website : `https://${website}`
}

/** Unde duce butonul unui bloc; `null` când ținta nu există pe pagină, deci butonul nu apare. */
export function buttonHref(target: string, url: string | null, { company, blocks }: SiteContext): string | null {
  switch (target) {
    case 'flota':
    case 'contact':
    case 'locatie':
      return blocks.some((block) => block.type === target) ? `#sectiune-${target}` : null
    case 'telefon':
      return company.phone ? `tel:${company.phone.replace(/\s/g, '')}` : null
    case 'whatsapp':
      return company.whatsAppEnabled && company.phone ? `https://wa.me/${company.phone.replace(/\D/g, '')}` : null
    case 'link':
      return url && /^https:\/\//i.test(url) ? url : null
    default:
      return null
  }
}

/**
 * Link către aplicația de hărți a dispozitivului.
 *
 * `google.com/maps/search/?api=1&query=` e forma pe care Android o predă aplicației Google Maps,
 * iOS o deschide în Apple Maps prin redirecționare, iar un desktop o arată în browser.
 */
export function directionsUrl(latitude: number, longitude: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`
}
