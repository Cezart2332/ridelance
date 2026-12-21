/**
 * „Date exemplu”: dashboardul SRL arătat pe o flotă inventată.
 *
 * Unele module (sold, facturi, SPV, plăți online) au doar interfață, fără server. Pe contul real ele
 * spun asta; cu exemplul pornit se văd și se pot încerca întregi. Exemplul e ales de om, scris în
 * antet cât timp e pornit, și nu atinge nimic din cont: cererile despre flotă primesc răspunsuri din
 * memorie (`sampleApi`), iar scrierile rămân tot acolo.
 *
 * Se citește o dată, la încărcarea paginii, ca tema: jumătate de pagină pe date reale și jumătate pe
 * exemplu ar fi mai rău decât oricare dintre ele.
 */
const KEY = 'ridelance.srl.exemplu'
/** `?exemplu=1` / `?exemplu=0` pornește sau oprește exemplul dintr-un link. */
const PARAM = 'exemplu'

function read(): boolean {
  try {
    const requested = new URLSearchParams(window.location.search).get(PARAM)
    if (requested !== null) window.localStorage.setItem(KEY, requested === '1' ? '1' : '0')
    return window.localStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}

export const IS_SAMPLE = read()

export function setSampleMode(on: boolean): void {
  try {
    window.localStorage.setItem(KEY, on ? '1' : '0')
  } catch {
    // Fără stocare, exemplul nu are unde să rămână.
    return
  }
  // Fără parametru: altfel reîncărcarea l-ar citi din nou și ar anula alegerea.
  window.location.replace(window.location.pathname)
}
