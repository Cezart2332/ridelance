// Capturi ale dashboardului PFA pe date mock (fără backend), pentru verificarea redesign-ului.
//
//   node tests/responsive/pfa-shots.mjs [pagina1,pagina2]
//   PFA_THEME=dark  PFA_WIDTH=390  PFA_OUT=test-results/pfa/after  PFA_PLAN=PfaAlone
//
// Serverul de dezvoltare trebuie să ruleze (npm run dev, 5173).
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { mockPfaSession } from './fixtures/pfaSession.ts'

const base = process.env.PFA_BASE ?? 'http://localhost:5173'
const theme = process.env.PFA_THEME ?? 'light'
const width = Number(process.env.PFA_WIDTH ?? 1440)
const plan = process.env.PFA_PLAN ?? 'PfaFull'
const out = process.env.PFA_OUT ?? `test-results/pfa/${theme}-${width}`
const only = process.argv[2]?.split(',')
const fullPage = process.env.PFA_FULL !== '0'

const pages = {
  home: '',
  financiar: 'contabilitate/situatie-financiara',
  tranzactii: 'contabilitate/tranzactii',
  registre: 'contabilitate/registre',
  spv: 'contabilitate/spv-efactura',
  cheltuieli: 'contabilitate/cheltuieli',
  taxe: 'contabilitate/taxe-declaratii',
  declaratii: 'contabilitate/declaratii',
  'profil-fiscal': 'contabilitate/profil-fiscal',
  banca: 'contabilitate/cont-bancar',
  facturi: 'contabilitate/facturi',
  casa: 'contabilitate/casa-de-marcat',
  'chat-contabil': 'contabilitate/chat-contabil',
  documente: 'documente',
  'doc-personale': 'documente/personale',
  'doc-pfa': 'documente/pfa',
  'doc-masina': 'documente/masina',
  'doc-transport': 'documente/transport',
  'doc-recurente': 'documente/recurente',
  bolt: 'conexiuni/bolt',
  uber: 'conexiuni/uber',
  eldrive: 'conexiuni/eldrive',
  beneficii: 'beneficii',
  recomandari: 'recomandari',
  masini: 'servicii/masini',
  abonamente: 'servicii/abonamente',
  servicii: 'servicii/servicii-individuale',
  asigurari: 'servicii/asigurari',
  suport: 'suport',
  profil: 'profil',
}

mkdirSync(out, { recursive: true })
const browser = await chromium.launch({ channel: process.env.PFA_BROWSER ?? 'msedge' })
const context = await browser.newContext({
  viewport: { width, height: width < 768 ? 844 : 900 },
  deviceScaleFactor: width < 768 ? 2 : 1,
  isMobile: width < 768,
  hasTouch: width < 768,
})
await context.addInitScript((value) => {
  try {
    localStorage.setItem('rl-dashboard-theme', value)
    localStorage.setItem('ridelance.cookies', JSON.stringify({ choice: 'all', version: 1, at: Date.now() }))
  } catch { /* fără stocare */ }
}, theme)
const page = await context.newPage()
page.on('pageerror', (error) => console.error(`  ! ${error.message}`))
page.on('console', (m) => { if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) console.error(`  ✗ ${m.text().slice(0, 300)}`) })
await page.clock.setFixedTime(new Date('2026-12-05T10:00:00+02:00'))
await mockPfaSession(page, { plan })

for (const name of only ?? Object.keys(pages)) {
  const slug = pages[name]
  await page.goto(`${base}/app/dashboard${slug ? `/${slug}` : ''}`)
  await page.waitForSelector('.p-page, .p-head, h1', { timeout: 60_000 }).catch(() => {})
  await page.waitForLoadState('networkidle').catch(() => {})
  await page.waitForTimeout(1200)
  // Conținutul derulează în `.p-content`; pentru o captură întreagă îl lăsăm să curgă în pagină.
  if (fullPage) await page.addStyleTag({ content: '.p-shell{position:relative!important;inset:auto!important;min-height:100vh;overflow:visible!important}.p-side{position:sticky;top:0;height:100vh}.p-content{overflow:visible!important}.p-main{min-height:100vh}.p-tabbar{position:sticky!important}' })
  await page.screenshot({ path: `${out}/${name}.png`, fullPage })
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
  console.log(`${name}${overflow ? '  ⚠ scroll orizontal' : ''}`)
}
await browser.close()
