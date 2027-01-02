// Ecranele aplicației de pe prima pagină: dashboardul PFA real, pe datele mock din teste.
//
//   node tests/responsive/landing-shots.mjs
//
// Serverul de dezvoltare trebuie să ruleze (npm run dev, 5173). Scrie în `src/assets/landing/app`.
// Se rulează din nou când se schimbă aspectul aplicației, ca prima pagină să nu rămână în urmă.
import { chromium } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { mockPfaSession } from './fixtures/pfaSession.ts'

const base = process.env.PFA_BASE ?? 'http://localhost:5173'
const out = 'src/assets/landing/app'

/** `phone`/`desktop`: înălțimea captată, în pixeli CSS. Pe telefon ecranul alunecă, deci e mai înalt decât el. */
const SCREENS = [
  { name: 'acasa', path: '', phone: 1180, desktop: true, tab: true },
  { name: 'banca', path: 'contabilitate/tranzactii', phone: 1180, tab: true },
  { name: 'cheltuieli', path: 'contabilitate/cheltuieli', phone: 900, desktop: true },
  { name: 'masina', path: 'documente/masina', phone: 860, tab: true },
  { name: 'taxe', path: 'contabilitate/taxe-declaratii', phone: 1300 },
  { name: 'declaratii', path: 'contabilitate/declaratii', phone: 860 },
  { name: 'documente', path: 'documente', phone: 860, desktop: true },
  { name: 'contabil', path: 'contabilitate/chat-contabil', phone: 860, desktop: true },
  { name: 'suport', path: 'suport', phone: 860, desktop: true },
  { name: 'masini', path: 'servicii/masini', phone: 860, desktop: true },
]

const CHAT = [
  ['client', 'Bună! Am încărcat bonurile de motorină din noiembrie.', '2026-12-04T08:12:00Z'],
  ['staff', 'Bună, Andrei! Le-am văzut, sunt toate în registru.', '2026-12-04T08:31:00Z'],
  ['staff', 'D100 și D301 pe noiembrie sunt pregătite. Le depun azi.', '2026-12-04T08:32:00Z'],
  ['client', 'Super. Cât am de plătit?', '2026-12-04T08:40:00Z'],
  ['staff', '1.176,80 lei, până pe 25 decembrie. Îi vezi și la Taxe și declarații.', '2026-12-04T08:44:00Z'],
  ['client', 'Mulțumesc!', '2026-12-04T08:45:00Z'],
]

/** În datele de test camera contabilului e goală; aici are o conversație. */
async function mockAccountantChat(page) {
  const json = (route, body) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) })
  await page.route('**/chat/accountant-room', (route) => json(route, { roomId: 'room-2', supportUserId: 'staff', supportUserName: 'Ioana' }))
  await page.route('**/chat/rooms/room-2/messages*', (route) =>
    json(route, {
      totalCount: CHAT.length,
      messages: CHAT.map(([from, content, sentAtUtc], index) => ({
        id: `c${index}`,
        senderId: from === 'client' ? 'user-1' : 'staff',
        senderName: from === 'client' ? 'Andrei Popescu' : 'Ioana',
        senderRole: from === 'client' ? undefined : 'Contabil',
        content,
        sentAtUtc,
        isRead: true,
      })),
    }),
  )
}

mkdirSync(out, { recursive: true })
const browser = await chromium.launch()

/** PNG → WebP chiar în browser, ca scriptul să nu aibă nevoie de o bibliotecă de imagini. */
async function save(page, png, width, file, quality = 0.84) {
  const data = await page.evaluate(
    async ([source, target, q]) => {
      const image = new Image()
      image.src = `data:image/png;base64,${source}`
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = target
      canvas.height = Math.round((image.height * target) / image.width)
      const context = canvas.getContext('2d')
      context.imageSmoothingQuality = 'high'
      context.drawImage(image, 0, 0, canvas.width, canvas.height)
      return canvas.toDataURL('image/webp', q).split(',')[1]
    },
    [png.toString('base64'), width, quality],
  )
  const bytes = Buffer.from(data, 'base64')
  writeFileSync(`${out}/${file}.webp`, bytes)
  console.log(`${file}.webp  ${Math.round(bytes.length / 1024)} KB`)
}

for (const phone of [true, false]) {
  const context = await browser.newContext({
    viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 820 },
    deviceScaleFactor: 2,
    isMobile: phone,
    hasTouch: phone,
  })
  await context.addInitScript(() => {
    localStorage.setItem('rl-dashboard-theme', 'light')
    localStorage.setItem('ridelance.cookies', JSON.stringify({ choice: 'all', version: 1, at: Date.now() }))
  })
  const page = await context.newPage()
  const canvas = await context.newPage()
  await page.clock.setFixedTime(new Date('2026-12-05T10:00:00+02:00'))
  await mockPfaSession(page, { plan: 'PfaFull' })
  await mockAccountantChat(page)

  for (const screen of SCREENS.filter((item) => phone || item.desktop)) {
    // Pe telefon, fereastra e cât captura: conținutul derulează în `.p-content`, nu în pagină.
    if (phone) await page.setViewportSize({ width: 390, height: screen.phone })
    await page.goto(`${base}/app/dashboard${screen.path ? `/${screen.path}` : ''}`)
    await page.waitForSelector('.p-page, .p-head, h1', { timeout: 60_000 })
    await page.waitForLoadState('networkidle').catch(() => {})
    await page.waitForTimeout(1500)
    if (!phone) {
      await save(canvas, await page.screenshot(), 1680, `${screen.name}-desktop`, 0.8)
      continue
    }
    // Bara de jos stă pe loc cât alunecă ecranul: se salvează separat, o dată pentru fiecare filă.
    if (screen.tab) await save(canvas, await page.locator('.p-tabbar').screenshot(), 780, `${screen.name}-bara`, 0.9)
    await page.addStyleTag({ content: '.p-tabbar{display:none!important}' })
    await page.waitForTimeout(150)
    await save(canvas, await page.screenshot(), 780, screen.name)
  }
  await context.close()
}
await browser.close()
