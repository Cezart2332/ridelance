import { API_BASE_URL } from './runtimeConfig'
import axios, { type InternalAxiosRequestConfig } from 'axios'
import { store } from '../store/store'
import { clearCredentials } from '../store/authSlice'
import { isRegistrationPath, refreshAccessToken } from './refreshSession'
import { ROUTES } from '../constants/routes'
import { NATIVE_CLIENT_HEADERS } from '../native/nativeSession'

declare module 'axios' {
  interface AxiosRequestConfig {
    /**
     * Cerere de pe o pagină publică (formularul serviciilor de pe site). Un 401 nu încearcă
     * reîmprospătarea sesiunii și nu trimite la login: vizitatorul n-are cont, iar pagina își
     * arată singură eroarea.
     */
    publicRequest?: boolean
  }
}

// Create the configured Axios instance
export const api = axios.create({
  baseURL: API_BASE_URL,
  // În aplicația mobilă, fiecare cerere se anunță ca venind de la ea: plata, de exemplu, se încheie
  // atunci în pagină, fără redirecționarea Stripe (vezi `pages/checkoutReturn.ts`).
  headers: { 'Content-Type': 'application/json', ...NATIVE_CLIENT_HEADERS },
  withCredentials: true, // Always send cookies (needed for refresh-token cookie)
})

// ── Request Interceptor ──────────────────────────────────────────────────────
// Reads the access token from Redux state (in-memory only) and attaches it.
api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = store.getState().auth.accessToken
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`
    }

    /*
     * Instanța are `Content-Type: application/json` ca implicit, ceea ce e corect pentru aproape
     * toate cererile — dar un upload trimite `FormData`, iar antetul rămas pe JSON îl face pe
     * server să respingă cererea cu 415, deși corpul e perfect valid.
     *
     * Ștergem antetul și lăsăm browserul să-l pună el: doar el cunoaște `boundary`-ul generat
     * pentru corpul respectiv, deci nici scrierea lui de mână nu ajută.
     */
    if (config.data instanceof FormData) {
      config.headers.delete('Content-Type')
    }

    return config
  },
  (error) => Promise.reject(error)
)

// ── Response Interceptor — silent token refresh on 401 ──────────────────────
let isRefreshing = false
let failedQueue: Array<{
  resolve: (token: string) => void
  reject: (error: unknown) => void
}> = []

function processQueue(error: unknown, token: string | null) {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error)
    } else {
      prom.resolve(token!)
    }
  })
  failedQueue = []
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config

    // Cont neconfirmat: serverul nu-l lasă mai departe, deci nici interfața.
    if (
      error.response?.status === 403 &&
      error.response?.data?.code === 'Account.VerificationRequired' &&
      window.location.pathname !== ROUTES.verifyEmail
    ) {
      // Reîncărcare completă: starea confirmării din memorie pornește de la zero.
      window.location.href = ROUTES.verifyEmail
      return Promise.reject(error)
    }

    // Only attempt refresh for 401 errors on non-refresh endpoints
    if (
      error.response?.status !== 401 ||
      originalRequest.publicRequest ||
      originalRequest._retry ||
      originalRequest.url?.includes('/users/refresh-token') ||
      originalRequest.url?.includes('/users/login')
    ) {
      return Promise.reject(error)
    }

    // If a refresh is already in flight, queue this request until it resolves
    if (isRefreshing) {
      return new Promise((resolve, reject) => {
        failedQueue.push({ resolve, reject })
      }).then((token) => {
        originalRequest.headers.Authorization = `Bearer ${token}`
        return api(originalRequest)
      })
    }

    originalRequest._retry = true
    isRefreshing = true

    try {
      const { accessToken } = await refreshAccessToken()

      // Retry all queued requests with the new token
      processQueue(null, accessToken)
      originalRequest.headers.Authorization = `Bearer ${accessToken}`
      return api(originalRequest)
    } catch (refreshError) {
      // Refresh failed — log the user out
      processQueue(refreshError, null)
      store.dispatch(clearCredentials())

      const path = window.location.pathname
      // Potrivire exactă: login și register sunt rute separate acum, fără prefix comun.
      if (path !== ROUTES.login && path !== ROUTES.forgotPassword && !isRegistrationPath(path)) {
        window.location.href = ROUTES.login
      }
      return Promise.reject(refreshError)
    } finally {
      isRefreshing = false
    }
  }
)
