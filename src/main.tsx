import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Provider } from 'react-redux'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import { store } from './store/store'
import { AuthInitializer } from './components/auth/AuthInitializer'
import { reloadForMissingChunk } from './utils/lazyWithRetry'
import { watchForNewVersion } from './utils/appVersion'
import { IS_NATIVE_APP } from './native/platform'
import '@fontsource-variable/geist'
// Display face pentru onboarding (titluri de pas, progres) — body-ul rămâne Geist.
import '@fontsource-variable/bricolage-grotesque'
import './base.css'
import './components/dashboard/pfa-ui/pfa.css'

// Rădăcina kitului e chiar `<body>`: orice pagină, banner sau dialog are variabilele lui. Zonele cu
// temă proprie (dashboardurile) își pun o `.p-root` în interior, care o suprascrie.
document.body.classList.add('p-root')
document.body.dataset.theme = 'light'

watchForNewVersion()

window.addEventListener('vite:preloadError', (event) => {
  // Reîncărcarea înlocuiește eroarea; fără ea (a doua oară în 30 s), eroarea rămâne vizibilă.
  if (reloadForMissingChunk()) event.preventDefault()
})

// Site-ul nu mai e PWA. Browserele care au instalat service worker-ul de push îl păstrează până îl
// scoate cineva — iar `/sw.js` nu mai există pe server ca să se actualizeze singur.
if (!IS_NATIVE_APP && 'serviceWorker' in navigator) {
  void navigator.serviceWorker
    .getRegistrations()
    .then((registrations) => Promise.all(registrations.map((registration) => registration.unregister())))
    .catch(() => {})
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Provider store={store}>
      <AuthInitializer>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </AuthInitializer>
    </Provider>
  </StrictMode>,
)
