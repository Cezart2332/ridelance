import { SRL_ROOT } from '../../config/srlNavigation'
import { ROUTES } from '../../constants/routes'
import { NATIVE_UNAVAILABLE_PATH } from '../platform'

/**
 * Ecranele de autentificare și de cont nou: au antetul închis la culoare în care se strânge
 * cortina. `/inregistrare/abonament` și `/inregistrare/succes` sunt pagini ale contului, nu formulare.
 */
export const isAuthPath = (pathname: string) =>
  pathname.startsWith(ROUTES.login) ||
  pathname.startsWith(ROUTES.forgotPassword) ||
  pathname.startsWith(ROUTES.verifyEmail) ||
  pathname === ROUTES.register ||
  pathname === `${ROUTES.register}/` ||
  pathname.startsWith(ROUTES.registerCarPoster)

/** Ecranele la care ajunge un cont logat; `/app` singur e doar redirectul după rol. */
export const isAppDestination = (pathname: string) =>
  pathname.startsWith('/app/dashboard') ||
  pathname.startsWith('/app/notificari') ||
  pathname.startsWith(NATIVE_UNAVAILABLE_PATH) ||
  pathname.startsWith(SRL_ROOT) ||
  // Înrolarea și plata: un cont nou ajunge aici după login, nu în dashboard.
  pathname.startsWith('/onboarding') ||
  pathname.startsWith('/inregistrare/abonament') ||
  pathname.startsWith('/inregistrare/succes') ||
  pathname.startsWith('/checkout')
