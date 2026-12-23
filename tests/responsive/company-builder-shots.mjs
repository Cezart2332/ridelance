// Capturi ale constructorului de site și ale fiecărui template ca pagină publică, fără backend.
//
//   node tests/responsive/company-builder-shots.mjs [template1,template2]
//   SRL_WIDTH=390
//
// Serverul de dezvoltare trebuie să ruleze (npm run dev, 5173).
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { mockSession } from './fixtures/srlSession.ts'

const base = process.env.SRL_BASE ?? 'http://localhost:5173'
const width = Number(process.env.SRL_WIDTH ?? 1440)
const only = process.argv[2]?.split(',')
const out = `test-results/builder/${width}`
mkdirSync(out, { recursive: true })

const browser = await chromium.launch()
const context = await browser.newContext({ viewport: { width, height: 900 }, isMobile: width < 700, hasTouch: width < 700 })
await context.addInitScript(() => localStorage.setItem('ridelance.cookies', JSON.stringify({ choice: 'all', version: 1, at: Date.now() })))
const page = await context.newPage()
page.on('pageerror', (error) => console.log('EROARE', error.message))
await mockSession(page)

if (!only) {
  await page.goto(`${base}/app/dashboard-srl/pagina-firmei`)
  await page.getByRole('button', { name: 'De la zero' }).waitFor()
  await page.waitForTimeout(2500)
  await page.screenshot({ path: `${out}/galerie.png` })
  await page.locator('.p-content').evaluate((element) => element.scrollTo(0, 900))
  await page.waitForTimeout(400)
  await page.screenshot({ path: `${out}/galerie-2.png` })

  await page.getByRole('button', { name: 'Energie', exact: true }).click()
  await page.waitForTimeout(900)
  await page.screenshot({ path: `${out}/e1-blocuri.png` })
  await page.getByRole('list', { name: 'Blocurile paginii' }).getByRole('button', { name: 'Cum închiriezi', exact: true }).click()
  await page.waitForTimeout(900)
  await page.screenshot({ path: `${out}/e2-bloc.png` })
  if (width < 700) await page.getByRole('button', { name: 'Vezi', exact: true }).click()
  await page.waitForTimeout(600)
  await page.screenshot({ path: `${out}/e3-pagina.png` })
  if (width < 700) await page.getByRole('button', { name: 'Editează', exact: true }).click()
  await page.getByRole('tab', { name: 'Stil' }).click()
  await page.waitForTimeout(600)
  await page.screenshot({ path: `${out}/e4-stil.png` })
  await page.getByRole('tab', { name: 'Template-uri' }).click()
  await page.waitForTimeout(1200)
  await page.screenshot({ path: `${out}/e5-template.png` })
  await page.getByRole('button', { name: 'De la zero', exact: true }).click()
  await page.waitForTimeout(500)
  await page.screenshot({ path: `${out}/e6-zero.png` })
}

// Fiecare template, ca pagină publică, cu datele de exemplu din miniaturi.
await page.goto(`${base}/`)
const companies = await page.evaluate(async () => {
  const { TEMPLATES, applyTemplate, demoContent } = await import('/src/components/company/site/templates.ts')
  const { sampleCars } = await import('/src/components/dashboard/srl/data/sampleData.ts')
  const empty = { highlights: [], schedule: [], coverageAreas: [], coverageNote: null, faq: [] }
  const photos = sampleCars.flatMap((car) => car.images.map((image) => image.imageUrl))
  return TEMPLATES.map((template) => ({
    id: template.id,
    company: {
      legalName: 'TUKI GO SRL', slug: 'tuki-go', logoUrl: null, coverImageUrl: null, isVerified: true,
      tagline: 'Mașini pentru ridesharing, pregătite de drum.',
      publicDescription: 'Închiriem mașini pentru șoferii de Uber și Bolt, cu predare în București și contract săptămânal.',
      phone: '0722000000', email: 'contact@tukigo.test', website: 'tukigo.test', whatsAppEnabled: true, location: 'București',
      theme: template.theme, content: demoContent(empty, applyTemplate(null, template), photos),
      pickup: { address: 'Șos. Exemplu 1, București', latitude: null, longitude: null, note: 'Intrarea din spate.' }, cars: sampleCars,
    },
  }))
})
for (const { id, company } of companies) {
  if (only && !only.includes(id)) continue
  await page.unroute('**/companies/tuki-go/public')
  await page.route('**/companies/tuki-go/public', (route) => route.fulfill({ contentType: 'application/json', body: JSON.stringify(company) }))
  await page.goto(`${base}/tuki-go`)
  await page.locator('.cs-block').first().waitFor()
  await page.waitForTimeout(500)
  // Fotografiile de mai jos se încarcă abia la derulare.
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 700) {
      window.scrollTo(0, y)
      await new Promise((done) => setTimeout(done, 60))
    }
    window.scrollTo(0, 0)
  })
  await page.waitForTimeout(300)
  const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  if (over > 0) console.log('DEPĂȘEȘTE', id, over)
  await page.screenshot({ path: `${out}/t-${id}.png`, fullPage: true })
}
await browser.close()
