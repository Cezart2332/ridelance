import type { BlockableSectionId, CompanyPageContent, PublicCompany } from '../../services/company.service'

/**
 * Secțiunile pe care administrarea le poate opri, cu eticheta lor.
 *
 * Antetul, „Flota" și „Contact" lipsesc dinadins: flota arată doar anunțuri deja aprobate, iar
 * contactul doar datele pe care proprietarul le-a marcat publice în Profil. Blocurile scrise liber se
 * opresc pe tip. Lista e sincronizată cu `CompanyPageSections` de pe server.
 */
export const BLOCKABLE_SECTIONS: { id: BlockableSectionId; label: string }[] = [
  { id: 'despre', label: 'Despre' },
  { id: 'avantaje', label: 'De ce noi' },
  { id: 'program', label: 'Program și zone' },
  { id: 'intrebari', label: 'Întrebări frecvente' },
  { id: 'locatie', label: 'Unde ne găsiți' },
  { id: 'text', label: 'Text și fotografie' },
  { id: 'galerie', label: 'Galerie' },
  { id: 'cifre', label: 'Cifre' },
  { id: 'pasi', label: 'Pași' },
  { id: 'tarife', label: 'Tarife' },
  { id: 'recenzii', label: 'Recenzii' },
  { id: 'banner', label: 'Banner' },
]

/**
 * Aceeași pagină, fără conținutul secțiunilor oprite din administrare.
 *
 * Serverul face deja filtrarea pentru vizitator (`GetPublicCompanyQuery`). Asta e pentru
 * previzualizările care randează o ciornă nefiltrată — editorul proprietarului și ecranul de
 * moderare — ca ele să arate pagina așa cum ar ieși, nu așa cum a fost scrisă.
 *
 * Golește conținutul în loc să adauge un semnalizator: blocurile apar oricum doar dacă au ce arăta.
 */
export function withoutBlockedSections(
  company: PublicCompany,
  blocked: readonly BlockableSectionId[],
): PublicCompany {
  if (blocked.length === 0) return company

  const isBlocked = (id: string) => (blocked as readonly string[]).includes(id)
  const schedule = isBlocked('program')
  const { site } = company.content
  const content: CompanyPageContent = {
    ...company.content,
    highlights: isBlocked('avantaje') ? [] : company.content.highlights,
    schedule: schedule ? [] : company.content.schedule,
    coverageAreas: schedule ? [] : company.content.coverageAreas,
    coverageNote: schedule ? null : company.content.coverageNote,
    faq: isBlocked('intrebari') ? [] : company.content.faq,
    site: site ? { ...site, blocks: site.blocks.filter((block) => !isBlocked(block.type)) } : site,
  }

  return {
    ...company,
    publicDescription: isBlocked('despre') ? null : company.publicDescription,
    content,
    pickup: isBlocked('locatie')
      ? { address: null, latitude: null, longitude: null, note: null }
      : company.pickup,
  }
}

/** Un punct pe hartă e valabil doar întreg. */
export function hasPin(pickup: { latitude: number | null; longitude: number | null }): boolean {
  return typeof pickup.latitude === 'number' && typeof pickup.longitude === 'number'
}
