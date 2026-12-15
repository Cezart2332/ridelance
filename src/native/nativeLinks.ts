import { useEffect } from 'react'

import { SRL_ROOT } from '../config/srlNavigation'
import { ROUTES } from '../constants/routes'
import { PUBLIC_SITE_URL } from './platform'

/** Rutele care există în aplicație. Orice altă pagină a site-ului (termeni, politici) e publică. */
const APP_PATHS = ['/app', '/onboarding', '/inregistrare', '/checkout', ROUTES.login, ROUTES.forgotPassword, ROUTES.verifyEmail, SRL_ROOT]

export const isAppPath = (pathname: string) => APP_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`) || pathname.startsWith(`${path}?`))

/**
 * Unde duce un link în aplicație: `null` când rămâne în aplicație, altfel adresa de deschis în
 * browserul telefonului. Termenii și politicile sunt pagini ale site-ului: deschise în aplicație,
 * ajungeau pe ruta necunoscută și scoteau omul din formularul de înrolare.
 */
export function externalTarget(href: string, target: string | null, origin: string): string | null {
  let url: URL
  try {
    url = new URL(href, origin)
  } catch {
    return null
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
  if (url.origin !== origin) return url.toString()
  if (target === '_blank' || !isAppPath(url.pathname)) return `${PUBLIC_SITE_URL}${url.pathname}${url.search}${url.hash}`
  return null
}

/**
 * În aplicație, linkurile spre site și spre alte adrese se deschid în browserul telefonului.
 * Navigarea WebView-ului spre o adresă din afara aplicației e preluată de Capacitor, care o dă
 * browserului și lasă aplicația pe ecranul ei.
 */
export function useNativeExternalLinks() {
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0) return
      const anchor = (event.target as Element | null)?.closest?.('a[href]')
      if (!(anchor instanceof HTMLAnchorElement) || anchor.hasAttribute('download')) return
      const destination = externalTarget(anchor.getAttribute('href') ?? '', anchor.getAttribute('target'), window.location.origin)
      if (!destination) return
      event.preventDefault()
      window.location.href = destination
    }
    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [])
}
