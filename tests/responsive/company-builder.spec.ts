import { test, expect, type Page, type Route } from '@playwright/test'

import { mockSession } from './fixtures/srlSession'

const API = 'http://localhost:5000'

/**
 * Constructorul paginii de firmă: se alege un template sau se pornește de la zero, se pun și se mută
 * blocuri, se schimbă stilul, iar la salvare pleacă exact ce se vede.
 */

const PHOTO = `${API}/uploads/companies/foto-1.jpg`
const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')

const json = (route: Route, data: unknown, status = 200) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(data) })

/* eslint-disable-next-line @typescript-eslint/no-explicit-any -- corpul trimis se verifică pe câmpuri */
type Saved = { body?: any }

async function openBuilder(page: Page, over: Record<string, unknown> = {}): Promise<Saved> {
  const saved: Saved = {}
  await mockSession(page)
  let profile: Record<string, unknown> = {}
  await page.route(`${API}/companies/profile`, (route) => {
    profile = {
      id: 'company-1', ownerType: 'Srl', legalName: 'TUKI GO SRL', registeredOffice: 'București', phone: '0722000000', email: 'contact@tukigo.test',
      website: null, tagline: 'Mașini gata de drum.', publicDescription: 'Descrierea firmei.', logoUrl: null, coverImageUrl: null, slug: 'tuki-go', isVerified: true,
      visibility: { phone: true, email: true, whatsapp: true, location: true },
      pageTheme: {}, pageContent: { highlights: [], schedule: [], coverageAreas: [], coverageNote: null, faq: [], site: null, images: [PHOTO] },
      pickup: { address: null, latitude: null, longitude: null, note: null },
      pageModeration: { status: 'Draft', blockedSections: [], note: null, submittedAtUtc: null, reviewedAtUtc: null, publishedAtUtc: null },
      ...over,
    }
    return json(route, profile)
  })
  await page.route(`${API}/companies/profile/page`, (route) => {
    saved.body = route.request().postDataJSON()
    return json(route, { ...profile, pageTheme: saved.body.theme, pageContent: saved.body.content, pageModeration: { ...(profile.pageModeration as object), status: 'Pending' } })
  })
  await page.route(PHOTO, (route) => route.fulfill({ contentType: 'image/png', body: PIXEL }))
  await page.goto('/app/dashboard-srl/pagina-firmei')
  return saved
}

const list = (page: Page) => page.getByRole('list', { name: 'Blocurile paginii' })
const canvas = (page: Page) => page.getByRole('region', { name: 'Pagina', exact: true })
const phone = (project: string) => project === 'mobile'
const save = (page: Page) => page.getByRole('button', { name: 'Salvează și trimite la verificare' })

/** Pe telefon pânza stă în spatele butonului „Vezi”. */
async function lookAt(page: Page, project: string, view: 'Vezi' | 'Editează') {
  if (phone(project)) await page.getByRole('button', { name: view, exact: true }).click()
}

const noOverflow = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)

test('un template se alege, se editează și se salvează cu blocurile lui', async ({ page }, info) => {
  const saved = await openBuilder(page)
  await page.getByRole('button', { name: 'Energie', exact: true }).click()

  await expect(list(page).getByRole('listitem')).toHaveCount(8)
  await noOverflow(page)

  await list(page).getByRole('button', { name: 'Cum închiriezi', exact: true }).click()
  await page.getByLabel('Titlu').first().fill('Trei pași')
  await page.getByRole('button', { name: 'Pe verticală' }).click()
  await lookAt(page, info.project.name, 'Vezi')
  await expect(canvas(page).getByRole('heading', { name: 'Trei pași' })).toBeVisible()
  await noOverflow(page)

  await save(page).click()
  await expect(page.getByText('Trimis la verificare')).toBeVisible()
  const { site } = saved.body.content
  expect(site.template).toBe('energie')
  expect(site.style.font).toBe('puternic')
  expect(site.blocks.map((block: { type: string }) => block.type)).toEqual(['hero', 'pasi', 'flota', 'avantaje', 'tarife', 'banner', 'program', 'contact'])
  expect(site.blocks[1]).toMatchObject({ title: 'Trei pași', variant: 'linie' })
  expect(saved.body.publicDescription).toBe('Descrierea firmei.')
  await expect(save(page)).toBeDisabled()
})

test('de la zero: fiecare bloc îl pune omul, îl mută, îl ascunde și îl șterge', async ({ page }, info) => {
  const saved = await openBuilder(page)
  await page.getByRole('button', { name: 'De la zero', exact: true }).click()
  await expect(save(page)).toBeDisabled()

  await page.getByRole('button', { name: 'Antet', exact: true }).click()
  await page.getByRole('button', { name: 'Text mare' }).click()
  await page.getByRole('button', { name: 'Înapoi la blocuri' }).click()

  await page.getByRole('button', { name: 'Adaugă bloc', exact: true }).click()
  // Antetul e deja în pagină, deci nu se mai poate pune o dată.
  await expect(page.getByRole('button', { name: 'Antet', exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Contact', exact: true }).click()
  await page.getByRole('button', { name: 'Înapoi la blocuri' }).click()

  await page.getByRole('button', { name: 'Adaugă bloc', exact: true }).click()
  await page.getByRole('button', { name: 'Text și fotografie' }).click()
  await page.getByLabel('Titlu').fill('Povestea noastră')
  await page.getByRole('button', { name: 'Alege fotografia', exact: true }).click()
  await page.getByRole('button', { name: 'Alege fotografia 1' }).click()
  await page.getByRole('combobox', { name: 'Butonul duce la' }).click()
  await page.getByRole('option', { name: 'Contact' }).click()
  await page.getByRole('button', { name: 'Înapoi la blocuri' }).click()

  await page.getByRole('button', { name: 'Mută mai sus: Povestea noastră' }).click()
  await page.getByRole('button', { name: 'Ascunde: Contact' }).click()
  await page.getByRole('button', { name: 'Arată: Contact' }).click()
  await expect(list(page).getByRole('listitem')).toHaveText(['Antet', 'Povestea noastră', 'Contact'])

  await lookAt(page, info.project.name, 'Vezi')
  await expect(canvas(page).getByRole('heading', { name: 'Povestea noastră' })).toBeVisible()
  await canvas(page).getByRole('heading', { name: 'Povestea noastră' }).click()
  await lookAt(page, info.project.name, 'Vezi')
  await canvas(page).getByRole('toolbar').getByRole('button', { name: 'Dublează' }).click()
  await page.getByRole('button', { name: 'Șterge blocul' }).click()
  await expect(list(page).getByRole('listitem')).toHaveCount(3)

  await save(page).click()
  await expect.poll(() => saved.body?.content.site.blocks.length).toBe(3)
  expect(saved.body.content.site.blocks[1]).toMatchObject({ type: 'text', title: 'Povestea noastră', imageUrl: PHOTO, buttonTarget: 'contact', buttonLabel: 'Contact' })
  expect(saved.body.content.site.blocks[0].variant).toBe('tipografic')
})

test('stilul se schimbă fără să atingă blocurile, iar un pas înapoi îl readuce', async ({ page }, info) => {
  const saved = await openBuilder(page)
  await page.getByRole('button', { name: 'Clasic', exact: true }).click()
  await page.getByRole('tab', { name: 'Stil' }).click()
  await page.getByRole('button', { name: /Volt$/ }).click()
  await page.getByRole('group', { name: 'Colțuri' }).getByRole('button', { name: 'Drepte' }).click()

  await lookAt(page, info.project.name, 'Vezi')
  const site = canvas(page).locator('.cs')
  await expect(site).toHaveAttribute('data-pattern', 'grila')
  await expect(site).toHaveCSS('background-color', 'rgb(11, 13, 10)')
  await expect(site).toHaveCSS('--cs-r', '0px')

  await page.getByRole('button', { name: 'Înapoi un pas' }).click()
  await expect(site).toHaveCSS('--cs-r', '21px')
  await page.getByRole('button', { name: 'Înapoi un pas' }).click()
  await expect(site).toHaveCSS('background-color', 'rgb(255, 255, 255)')
  await page.getByRole('button', { name: 'Înainte un pas' }).click()
  await expect(site).toHaveCSS('background-color', 'rgb(11, 13, 10)')

  await save(page).click()
  await expect.poll(() => saved.body?.content.site.style.font).toBe('tehnic')
  expect(saved.body.content.site.blocks).toHaveLength(8)
})

test('schimbarea template-ului păstrează ce a scris omul și nu aduce resturi din cel vechi', async ({ page }) => {
  const saved = await openBuilder(page)
  await page.getByRole('button', { name: 'Energie', exact: true }).click()
  await list(page).getByRole('button', { name: 'Tarife', exact: true }).click()
  await page.getByRole('button', { name: 'Adaugă tarif' }).click()
  await page.getByLabel('Nume').fill('Hibrid')
  await page.getByLabel('Preț').fill('900 lei')

  await page.getByRole('tab', { name: 'Template-uri' }).click()
  await page.getByRole('button', { name: 'Atelier', exact: true }).click()
  await save(page).click()
  await expect.poll(() => saved.body?.content.site.template).toBe('atelier')
  // Tarifele completate vin cu el, înainte de contact; pașii și bannerul neatinse din Energie, nu.
  expect(saved.body.content.site.blocks.map((block: { type: string }) => block.type)).toEqual(['hero', 'despre', 'flota', 'galerie', 'program', 'recenzii', 'tarife', 'contact'])
  expect(saved.body.content.site.blocks[6].items[0]).toMatchObject({ title: 'Hibrid', value: '900 lei' })
})

test('blocurile se reordonează trăgând de ele', async ({ page }, info) => {
  test.skip(phone(info.project.name), 'Pe telefon se mută cu săgețile.')
  await openBuilder(page)
  await page.getByRole('button', { name: 'Carte de vizită', exact: true }).click()
  const rows = list(page).getByRole('listitem')
  await rows.nth(2).dragTo(rows.nth(0))
  await expect(rows).toHaveText(['Contact', 'Antet', 'Flota'])
})

test('o pagină deja publicată, dinainte de constructor, se poate păstra', async ({ page }, info) => {
  const saved = await openBuilder(page, {
    pageModeration: { status: 'Approved', blockedSections: [], note: null, submittedAtUtc: null, reviewedAtUtc: null, publishedAtUtc: '2026-11-01T10:00:00Z' },
  })
  await page.getByRole('button', { name: 'Păstrează pagina actuală' }).click()
  await expect(list(page).getByRole('listitem')).toHaveCount(8)
  await expect(save(page)).toBeDisabled()
  await list(page).getByRole('button', { name: 'Despre', exact: true }).click()
  await page.getByLabel('Descriere').fill('Alt text.')
  await lookAt(page, info.project.name, 'Vezi')
  await expect(canvas(page).getByText('Alt text.')).toBeVisible()
  await save(page).click()
  await expect.poll(() => saved.body?.publicDescription).toBe('Alt text.')
})
