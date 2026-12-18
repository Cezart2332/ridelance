/**
 * Unde duce plata încheiată, în aplicația mobilă. Acolo serverul cere Stripe să nu redirecționeze
 * (`redirect_on_completion: if_required`): pe iPhone adresa aplicației (`capacitor://localhost`) nu e
 * o adresă de întoarcere acceptată. Plata se încheie în pagină, iar aplicația merge singură la adresa
 * de succes, cu identificatorul sesiunii pus în locul șablonului, ca după o redirecționare.
 */
export function completedPath(successUrl: string, clientSecret: string): string {
  const sessionId = clientSecret.split('_secret_')[0]
  const filled = successUrl.replace(/\{\{?CHECKOUT_SESSION_ID\}?\}/g, sessionId)
  const url = new URL(filled, window.location.origin)
  return `${url.pathname}${url.search}${url.hash}`
}
