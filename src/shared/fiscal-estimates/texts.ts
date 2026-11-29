/** Textele motorului de taxe estimate. Sumele vin din backend; aici e doar formularea. */

export const COMPONENT_LABEL: Record<string, string> = {
  CAS: 'CAS (pensie)',
  CASS: 'CASS (sănătate)',
  INCOME_TAX: 'Impozit pe venit',
  PLATFORM_TAXES: 'TVA intracomunitar',
}

export function formatLei(value: number): string {
  return `${Math.round(value).toLocaleString('ro-RO')} lei`
}

/**
 * Perioada fără date nu intră în calcul (nu inventăm venituri din media altor luni). Doar
 * contabilul vede mesajul: el o poate completa.
 */
export function coverageGapText(period: string, mode: 'admin' | 'accounting'): string {
  const where = mode === 'accounting' ? 'în tab-ul Venituri' : 'mai jos'
  return `Fără venituri pentru ${period}. Completează-le ${where}, la „Perioada dinainte de RIDElance”.`
}

/**
 * Informațiile pe care le completează contabilul, nu PFA-ul: pentru ele PFA-ul primește
 * „Scrie contabilului”, nu trimiterea la profilul fiscal.
 */
export function accountantCompletes(reasonCode: string | null, missing: string[]): boolean {
  switch (reasonCode) {
    case 'OTHER_INDEPENDENT_TOTAL':
    case 'CASS_OPT_IN':
    case 'CARRIED_LOSSES':
    case 'CROSS_BORDER':
      return true
    case 'CASS_EXCEPTION_UNKNOWN':
      return !missing.includes('salaryAboveCassMin')
    default:
      return false
  }
}

/** Ce lipsește, pe înțelesul PFA-ului. */
export function reasonText(reasonCode: string | null, missing: string[], taxYear: number): string {
  switch (reasonCode) {
    case 'COVERAGE_GAP':
      return missing.length
        ? `Nu avem veniturile pentru perioada ${missing.join(', ')}. Fără ele nu putem estima anul.`
        : 'Nu avem încă venituri înregistrate pentru acest an.'
    case 'SHORT_HISTORY':
      return 'Avem nevoie de cel puțin o săptămână de încasări.'
    case 'DATA_CORRECTION_PENDING':
      return 'Așteptăm corectarea datelor PFA pe care le-ai semnalat.'
    case 'PENSIONER_MID_YEAR':
      return `Avem nevoie de detalii despre pensionarea din ${taxYear}.`
    case 'OTHER_INDEPENDENT_TOTAL':
      return 'Contabilul completează, din evidența lui, cât câștigi net pe an din celelalte activități independente.'
    case 'CASS_EXCEPTION_UNKNOWN':
      return missing.includes('salaryAboveCassMin')
        ? 'Spune-ne dacă salariul tău din acest an trece de pragul minim CASS.'
        : 'Contabilul verifică dacă plătești deja CASS pentru chirii, dividende sau investiții.'
    case 'CASS_OPT_IN':
      return 'Contabilul completează baza pe care ai optat să plătești CASS.'
    case 'CARRIED_LOSSES':
      return 'Contabilul completează suma din pierderile reportate pe care o mai poți recupera.'
    case 'CROSS_BORDER':
      return 'Situația din alt stat trebuie discutată cu contabilul.'
    case 'TAX_PAYMENTS_MISSING':
      return `Ai spus că ai plătit deja taxe pentru ${taxYear}, dar plățile nu apar încă la noi. Contabilul le va înregistra.`
    default:
      return 'Nu avem încă toate datele pentru estimare.'
  }
}
