import { useSyncExternalStore } from 'react'

/**
 * Acordul pentru ce nu e esențial: hărțile Mapbox (pun un identificator în browser și trimit
 * statistici) și statistica vizitelor noastre. Fără alegere nu pornește nimic din ele.
 *
 * Lista completă, pe înțelesul omului, e în `public/cookies-policy.txt`. Ce se adaugă aici se adaugă
 * și acolo; o categorie nouă cere `VERSION + 1`, ca bannerul să întrebe din nou.
 */

export type CookieChoice = 'all' | 'essential'

const KEY = 'ridelance.cookies'
const VERSION = 1

/** După atât întrebăm din nou: 6 luni. */
const VALID_MS = 182 * 24 * 60 * 60 * 1000

/** Ce pun în browser lucrurile opționale; se șterge când acordul lipsește sau se retrage. */
const OPTIONAL_PREFIXES = ['mapbox.eventData', 'ridelance.source', 'vdp_view:']

interface State {
  choice: CookieChoice | null
  /** Bannerul e deschis: fără alegere încă, sau redeschis din subsol. */
  open: boolean
  /** Hărțile cerute cu „Arată harta”, cât stă pagina deschisă. */
  mapsShown: boolean
}

const listeners = new Set<() => void>()
let state: State = initial()

function initial(): State {
  const choice = read()
  return { choice, open: choice === null, mapsShown: false }
}

function read(): CookieChoice | null {
  try {
    const raw = window.localStorage.getItem(KEY)
    if (!raw) return null
    const saved = JSON.parse(raw) as { choice?: unknown; version?: unknown; at?: unknown }
    const fresh = saved.version === VERSION && typeof saved.at === 'number' && Date.now() - saved.at < VALID_MS
    return fresh && (saved.choice === 'all' || saved.choice === 'essential') ? saved.choice : null
  } catch {
    return null
  }
}

function set(next: Partial<State>) {
  state = { ...state, ...next }
  listeners.forEach((listener) => listener())
}

function clearOptional() {
  try {
    for (const storage of [window.localStorage, window.sessionStorage]) {
      for (const key of Object.keys(storage)) {
        if (OPTIONAL_PREFIXES.some((prefix) => key.startsWith(prefix))) storage.removeItem(key)
      }
    }
  } catch {
    // Stocare blocată: n-are ce șterge.
  }
}

// Cine a venit înainte de banner are deja identificatorul hărții: fără acord, nu rămâne.
if (typeof window !== 'undefined' && state.choice !== 'all') clearOptional()

export function saveCookieChoice(choice: CookieChoice) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ choice, version: VERSION, at: Date.now() }))
  } catch {
    // Fără stocare, alegerea ține cât stă pagina deschisă.
  }
  const withdrawn = choice === 'essential'
  if (withdrawn) clearOptional()
  set({ choice, open: false, mapsShown: withdrawn ? false : state.mapsShown })
}

export function openCookieSettings() {
  set({ open: true })
}

/** „Arată harta”: omul a cerut-o, deci se încarcă, fără să schimbe alegerea lui. */
export function showMaps() {
  set({ mapsShown: true })
}

/** Se poate reține statistica vizitei în browser. */
export function statisticsAllowed(): boolean {
  return state.choice === 'all'
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useCookieConsent(): State & { mapsAllowed: boolean } {
  const current = useSyncExternalStore(subscribe, () => state)
  return { ...current, mapsAllowed: current.choice === 'all' || current.mapsShown }
}
