import { expect, test, type Page } from '@playwright/test'

/** Admin → Facturi: doar facturile noastre (RLN), starea din SPV, acțiunile potrivite fiecărei stări și setările. */

const API = 'http://localhost:5000'

const invoice = (number: string, extra: Record<string, unknown>) => ({
  id: `inv-${number}`,
  clientName: `CLIENT ${number} PFA`,
  clientCif: '12345674',
  clientEmail: 'client@example.test',
  clientAddress: 'Str. A 1',
  clientCity: 'Cluj-Napoca',
  clientCounty: 'Cluj',
  description: 'Abonament RIDElance PFAlone',
  amountBani: 13900,
  currency: 'RON',
  seriesName: 'RLN',
  number,
  link: null,
  status: 'Issued',
  errorMessage: null,
  isTest: false,
  sentToSpv: false,
  createdAtUtc: '2026-12-01T10:00:00Z',
  provider: 'Ridelance',
  kind: 'Invoice',
  stornoOfInvoiceId: null,
  hasStorno: false,
  stornoBani: 0,
  issueDate: '2026-12-01',
  spvStatus: 'Pending',
  spvError: null,
  spvUploadId: null,
  emailedAtUtc: null,
  ...extra,
})

async function mockAdmin(page: Page) {
  const calls: string[] = []
  const invoices = [
    invoice('000001', {}),
    invoice('000002', { spvStatus: 'Accepted', sentToSpv: true, spvUploadId: '5001' }),
    invoice('000003', { spvStatus: 'Rejected', spvError: 'BR-RO-100 localitate gresita' }),
    invoice('000004', { spvStatus: 'NeedsData', clientCif: null, clientAddress: null }),
    invoice('000005', { spvStatus: 'Uncertain' }),
    invoice('000006', { kind: 'Storno', amountBani: -13900, spvStatus: 'Pending' }),
    invoice('000007', { spvStatus: 'Accepted', hasStorno: true, stornoBani: 5000 }),
    invoice('000008', { spvStatus: 'Accepted', hasStorno: true, stornoBani: 13900 }),
    invoice('900', { provider: 'Oblio', seriesName: 'OBL', spvStatus: 'None', link: 'https://example.test/f' }),
  ]
  await page.route(`${API}/**`, (route) => route.fulfill({ json: [] }))
  await page.route(`${API}/users/refresh-token`, (route) => route.fulfill({ json: { accessToken: 't', userId: 'admin', role: 'Admin' } }))
  await page.route(`${API}/users/profile`, (route) => route.fulfill({ json: { firstName: 'Admin', lastName: 'RL', email: 'a@example.test', role: 'Admin' } }))
  await page.route(`${API}/admin/oblio/invoices*`, (route) => route.fulfill({ json: invoices }))
  await page.route(`${API}/admin/invoicing/status`, (route) =>
    route.fulfill({
      json: { enabled: true, series: 'RLN', sendToSpv: false, startDate: '2026-12-01', companyName: 'RENTEAZA MOBILITY SOLUTIONS SRL', cui: '51787316', spvAccess: true, spvError: null, vatPayer: false },
    }),
  )
  await page.route(`${API}/admin/invoicing/check`, (route) => {
    calls.push(`check ${route.request().postData()}`)
    return route.fulfill({ json: { xmlErrors: [], testState: null, testUploadId: null, testError: null } })
  })
  await page.route(`${API}/admin/invoicing/invoices/**`, (route) => {
    calls.push(`${route.request().method()} ${new URL(route.request().url()).pathname} ${route.request().postData() ?? ''}`.trim())
    return route.fulfill({ status: 204 })
  })
  return calls
}

const row = (page: Page, number: string) => page.locator(`[data-invoice="${number}"]`)

test('facturile arată starea din SPV și doar acțiunile care au sens', async ({ page }, info) => {
  const calls = await mockAdmin(page)
  await page.goto('/admin?tab=facturare')
  await expect(page.getByRole('heading', { name: 'Facturi', exact: true })).toBeVisible({ timeout: 45_000 })

  await expect(row(page, 'RLN 000001').getByText('De trimis în SPV').filter({ visible: true })).toBeVisible()
  await expect(row(page, 'RLN 000002').getByText('În SPV', { exact: true }).filter({ visible: true })).toBeVisible()
  await expect(row(page, 'RLN 000002').getByRole('button', { name: 'Trimite în SPV' })).toHaveCount(0)
  await row(page, 'RLN 000002').getByRole('button', { name: 'Acțiuni pentru RLN 000002' }).click()
  await expect(page.getByRole('menuitem', { name: 'Arhiva ANAF' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(row(page, 'RLN 000003').getByText('BR-RO-100 localitate gresita')).toBeVisible()
  // Fără adresă se trimite ca oricare alta.
  await expect(row(page, 'RLN 000004').getByRole('button', { name: 'Trimite în SPV' })).toBeVisible()
  await expect(page.getByText('Lipsește adresa')).toHaveCount(0)
  await row(page, 'RLN 000006').getByRole('button', { name: 'Acțiuni pentru RLN 000006' }).click()
  await expect(page.getByRole('menuitem', { name: 'Stornează' })).toHaveCount(0)
  await page.keyboard.press('Escape')

  // Oblio nu mai emite: facturile vechi nu apar printre ale noastre, doar la Arhivă.
  await expect(row(page, 'OBL 900')).toHaveCount(0)
  await expect(page.getByText('Oblio')).toHaveCount(0)
  await expect(page.getByRole('tab', { name: 'Oblio' })).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.screenshot({ path: `test-results/admin-invoicing-${info.project.name}.png`, fullPage: true })

  // Nimic nu pleacă fără confirmare.
  await row(page, 'RLN 000001').getByRole('button', { name: 'Trimite în SPV' }).click()
  await expect(page.getByText('nu se mai poate retrage', { exact: false })).toBeVisible()
  await page.getByRole('button', { name: 'Renunță' }).click()
  expect(calls).toEqual([])

  await row(page, 'RLN 000001').getByRole('button', { name: 'Trimite în SPV' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Trimite', exact: true }).click()
  await expect.poll(() => calls).toEqual(['POST /admin/invoicing/invoices/inv-000001/send'])
})

test('adresa se poate completa din meniu, iar o factură incertă se marchează', async ({ page }) => {
  const calls = await mockAdmin(page)
  await page.goto('/admin?tab=facturare')
  await row(page, 'RLN 000004').getByRole('button', { name: 'Acțiuni pentru RLN 000004' }).click()
  await page.getByRole('menuitem', { name: 'Modifică adresa' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Stradă și număr').fill('Str. Nouă 2')
  await dialog.getByRole('button', { name: 'Salvează' }).click()
  await expect.poll(() => calls.length).toBe(1)
  expect(calls[0]).toBe('PUT /admin/invoicing/invoices/inv-000004/address {"address":"Str. Nouă 2","city":"Cluj-Napoca","county":"Cluj"}')

  await row(page, 'RLN 000005').getByRole('button', { name: 'E deja în SPV' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Marchează' }).click()
  await expect.poll(() => calls[1]).toBe('POST /admin/invoicing/invoices/inv-000005/confirm')

  await page.getByRole('group', { name: 'Arată' }).getByRole('button', { name: /^De rezolvat/ }).click()
  await expect(page.locator('[data-invoice]')).toHaveCount(2)

  await page.getByRole('group', { name: 'Arată' }).getByRole('button', { name: 'Arhivă' }).click()
  await expect(page.locator('[data-invoice]')).toHaveCount(1)
  await expect(row(page, 'OBL 900').getByRole('link', { name: 'Deschide' })).toHaveAttribute('href', 'https://example.test/f')
})

test('stornarea: totală, parțială și restul rămas', async ({ page }, info) => {
  const calls = await mockAdmin(page)
  await page.goto('/admin?tab=facturare')
  const reverse = async (number: string) => {
    await row(page, number).getByRole('button', { name: `Acțiuni pentru ${number}` }).click()
    await page.getByRole('menuitem', { name: 'Stornează' }).click()
  }
  const dialog = page.getByRole('dialog')

  await reverse('RLN 000002')
  await dialog.getByRole('button', { name: 'Parțial' }).click()
  await expect(dialog.getByRole('button', { name: 'Stornează', exact: true })).toBeDisabled()
  await dialog.getByLabel(/Suma în lei/).fill('139,01')
  await expect(dialog.getByText('Scrie o sumă între 0,01 și 139,00 lei.')).toBeVisible()
  await dialog.getByLabel(/Suma în lei/).fill('49,5')
  await page.screenshot({ path: `test-results/admin-storno-${info.project.name}.png` })
  await dialog.getByRole('button', { name: 'Stornează 49,50 lei' }).click()
  await expect.poll(() => calls[0]).toBe('POST /admin/invoicing/invoices/inv-000002/storno {"amountBani":4950}')
  await expect(dialog).toHaveCount(0)

  // Cea stornată parțial se poate storna doar cu restul; cea integrală, deloc.
  await expect(row(page, 'RLN 000007').getByText('Stornată parțial · 50,00 lei')).toBeVisible()
  await reverse('RLN 000007')
  await dialog.getByRole('button', { name: 'Stornează 89,00 lei' }).click()
  await expect.poll(() => calls[1]).toBe('POST /admin/invoicing/invoices/inv-000007/storno {"amountBani":null}')
  await row(page, 'RLN 000008').getByRole('button', { name: 'Acțiuni pentru RLN 000008' }).click()
  await expect(page.getByRole('menuitem', { name: 'Descarcă XML' })).toBeVisible()
  await expect(page.getByRole('menuitem', { name: 'Stornează' })).toHaveCount(0)
})

test('setările arată accesul în SPV și verifică XML-ul', async ({ page }, info) => {
  const calls = await mockAdmin(page)
  await page.goto('/admin?tab=facturare&view=setari')
  const card = page.getByTestId('invoicing-status')
  await expect(card.getByText('Pornită · seria RLN')).toBeVisible({ timeout: 45_000 })
  await expect(card.getByText('Oprită', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Verifică XML-ul la ANAF' }).click()
  await expect(page.getByText('XML-ul e corect.')).toBeVisible()
  expect(calls).toEqual(['check {"uploadToTest":false}'])
  await page.screenshot({ path: `test-results/admin-invoicing-settings-${info.project.name}.png`, fullPage: true })
})
