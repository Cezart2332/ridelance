import { TOKENS } from '../../../constants/tokens'

/**
 * Culorile ecranelor de autentificare: alb și albastrul platformei.
 *
 * Fondul paginii e o tentă de albastru foarte deschisă, ca albul cardului să se desprindă de el.
 * Aceleași valori stau și ca variabile CSS în `auth.css` (`--a-*`); aici rămân pentru aplicația
 * mobilă, care le pune inline.
 */
export const AUTH_COLORS = {
  page: '#EAF6FC',
  card: TOKENS.paper,
  input: TOKENS.surface,
  inputHover: TOKENS.surfaceAlt,
  border: 'rgba(26, 26, 46, 0.09)',
  borderStrong: 'rgba(26, 26, 46, 0.18)',
  text: TOKENS.ink,
  textMuted: TOKENS.textMuted,
  textSubtle: TOKENS.textSubtle,
  primary: TOKENS.primary,
  primaryStrong: TOKENS.primaryStrong,
  /** Text pe butonul albastru, ca pe restul site-ului. */
  onPrimary: '#FFFFFF',
} as const

/** Lățimea conținutului formularului, în jumătatea dreaptă a cardului. */
export const AUTH_FORM_CONTENT = 440
