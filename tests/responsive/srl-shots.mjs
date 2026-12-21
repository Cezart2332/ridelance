// Capturi ale dashboardului SRL, fără backend: pe datele exemplu sau pe un cont gol.
//
//   node tests/responsive/srl-shots.mjs [pagina1,pagina2]
//   SRL_THEME=dark  SRL_WIDTH=390  SRL_OUT=test-results/srl/after  SRL_SAMPLE=0
//
// Serverul de dezvoltare trebuie să ruleze (npm run dev, 5173).
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { mockSession } from './fixtures/srlSession.ts'

const base = process.env.SRL_BASE ?? 'http://localhost:5173'
const theme = process.env.SRL_THEME ?? 'light'
const width = Number(process.env.SRL_WIDTH ?? 1440)
const sample = process.env.SRL_SAMPLE ?? '1'
const out = process.env.SRL_OUT ?? `test-results/srl/${sample === '1' ? '' : 'gol-'}${theme}-${width}`
const only = process.argv[2]?.split(',')

const pages = {
  acasa: '',
  alerte: 'alerte',
  masini: 'masini',
  masina: 'masini/ex-y',
  clienti: 'clienti',
  contracte: 'inchirieri',
  predari: 'predari',
  service: 'mentenanta',
  situatie: 'financiar/situatie',
  sold: 'financiar/sold',
  tranzactii: 'financiar/tranzactii',
  banca: 'financiar/cont-bancar',
  scadente: 'financiar/scadente',
  facturi: 'financiar/facturi',
  spv: 'financiar/spv-efactura',
  cheltuieli: 'financiar/cheltuieli',
  plati: 'financiar/plati-online',
  documente: 'documente-societate',
  'documente-masini': 'documente-masini',
  'pagina-firmei': 'pagina-firmei',
  conexiuni: 'conexiuni',
  profil: 'profil',
  setari: 'setari',
  echipa: 'echipa',
  servicii: 'servicii',
  beneficii: 'beneficii',
  recomandari: 'recomandari',
  suport: 'suport',
  adauga: 'masini/adauga',
  ...(width < 900 ? { meniu: 'meniu' } : {}),
}

mkdirSync(out, { recursive: true })
const browser = await chromium.launch()
const context = await browser.newContext({
  viewport: { width, height: width < 768 ? 844 : 900 },
  deviceScaleFactor: width < 768 ? 2 : 1,
  isMobile: width < 768,
  hasTouch: width < 768,
})
await context.addInitScript(
  ([value, on]) => {
    localStorage.setItem('rl-dashboard-theme', value)
    localStorage.setItem('ridelance.srl.exemplu', on)
    localStorage.setItem('ridelance.cookies', JSON.stringify({ choice: 'all', version: 1, at: Date.now() }))
  },
  [theme, sample],
)

for (const [name, path] of Object.entries(pages)) {
  if (only && !only.includes(name)) continue
  const page = await context.newPage()
  // Cheia Stripe lipsește local și 404-urile vin din pagini fără mock: nu spun nimic despre interfață.
  const noise = /Stripe|Failed to load resource/
  page.on('pageerror', (error) => !noise.test(error.message) && console.log(`  ! ${name}: ${error.message}`))
  page.on('console', (message) => message.type() === 'error' && !noise.test(message.text()) && console.log(`  ? ${name}: ${message.text().slice(0, 200)}`))
  await mockSession(page)
  await page.route('**/referrals/me', (route) => route.fulfill({ json: { code: 'TUKI', link: 'https://ridelance.ro/r/TUKI', referrals: [] } }))
  await page.goto(`${base}/app/dashboard-srl${path ? `/${path}` : ''}`, { waitUntil: 'domcontentloaded' })
  const ready = await page.locator('.p-content').waitFor({ timeout: 30_000 }).then(() => true, () => false)
  if (!ready) {
    console.log(`${name}  (nu s-a încărcat)`)
    await page.close()
    continue
  }
  await page.waitForTimeout(1400)
  // Pagina derulează în `.p-content`: fereastra crește cât conținutul, ca imaginea să prindă tot.
  const height = await page.evaluate(() => {
    const content = document.querySelector('.p-content')
    return content.scrollHeight + content.getBoundingClientRect().top + (document.querySelector('.p-tabbar')?.offsetHeight ?? 0)
  })
  const overflow = await page.evaluate(() => document.querySelector('.p-content').scrollWidth - document.querySelector('.p-content').clientWidth)
  await page.setViewportSize({ width, height: Math.max(width < 768 ? 844 : 900, Math.ceil(height)) })
  await page.waitForTimeout(500)
  await page.screenshot({ path: `${out}/${name}.png` })
  console.log(`${name}${overflow > 0 ? `  (depășire ${overflow}px)` : ''}`)
  await page.close()
}
await browser.close()
