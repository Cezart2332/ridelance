/**
 * Aplicația mobilă (Capacitor) e același cod ca site-ul, construit cu `vite build --mode native`.
 *
 * Constanta vine din build, nu din `Capacitor.isNativePlatform()`: așa ramurile doar de site se pot
 * tăia la compilare, iar un site deschis dintr-un WebView oarecare nu se crede aplicație.
 *
 * Aplicația are tot drumul unui cont: înregistrarea, înrolarea, abonamentul și plățile (Stripe,
 * în pagină, ca pe site) și dashboardurile PFA și SRL. Lipsesc doar site-ul public (paginile lui se
 * deschid în browser, vezi `nativeLinks.ts`) și zonele de admin și contabil.
 */
// `?.`: testele Playwright importă configurările de meniu direct în Node, unde `import.meta.env` nu există.
export const IS_NATIVE_APP = import.meta.env?.VITE_NATIVE_APP === 'true'

/**
 * Adresa site-ului public, pentru linkurile care se dau mai departe (pagina firmei, un anunț).
 * În aplicație `window.location.origin` e `capacitor://localhost`: un link construit din el nu
 * se deschide nicăieri în afara telefonului, iar în aplicație ruta publică nici nu există.
 */
export const PUBLIC_SITE_URL = IS_NATIVE_APP
  ? 'https://ridelance.ro'
  : typeof window === 'undefined' ? '' : window.location.origin

/** Ecranul pentru conturile care nu au ce vedea încă în aplicație. */
export const NATIVE_UNAVAILABLE_PATH = '/app/indisponibil'

export type NativeUnavailableReason = 'onboarding' | 'abonament' | 'srl' | 'rol' | 'eroare'

export const nativeUnavailablePath = (reason: NativeUnavailableReason) =>
  `${NATIVE_UNAVAILABLE_PATH}?motiv=${reason}`
