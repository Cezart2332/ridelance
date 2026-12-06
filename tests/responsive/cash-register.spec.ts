import { test, expect, type Page, type Route } from '@playwright/test'

const API = 'http://localhost:5000'
const PATH = '/app/dashboard/contabilitate/casa-de-marcat'

type Report = { id: string; date: string; number: string; cash: number; file: { id: string; name: string } | null; state: string; canEdit: boolean }
type Register = { active: boolean; today: string; reports: Report[]; months: { period: string; cash: number; state: string; files: { id: string; name: string }[] }[] }

const report = (number: string, date: string, cash: number, extra: Partial<Report> = {}): Report => ({
  id: `z-${number}`, date, number, cash, file: null, state: 'REGISTERED', canEdit: true, ...extra,
})

const FULL: Register = {
  active: true,
  today: '2026-11-27',
  reports: [
    report('0024', '2026-11-27', 285.5, { file: { id: 'doc-1', name: 'z24.pdf' } }),
    report('0023', '2026-11-26', 420.9),
    report('0022', '2026-11-25', 315.2, { canEdit: false }),
    report('0019', '2026-10-30', 340),
  ],
  months: [{ period: '2026-10', cash: 340, state: 'CONFIRMED', files: [] }],
}

async function mock(page: Page, register: Register) {
  await page.route(`${API}/**`, (route) => route.fulfill({ json: [] }))
  await page.route(`${API}/users/refresh-token`, (route) => route.fulfill({ json: { accessToken: 'test-token', role: 'Client', userId: 'user-1' } }))
  await page.route(`${API}/users/dashboard-summary`, (route) => route.fulfill({ json: { pfaStatus: 'Approved', pfaRegistrationId: 'pfa-1' } }))
  await page.route(`${API}/payments/subscription`, (route) => route.fulfill({
    // PFAlone fără opțiune plătită: declararea rapoartelor Z e gratuită.
    json: { pfaStatus: 'Approved', onboardingSectionsValidated: true, status: 'Active', dashboardAccessGranted: true, plan: 'PfaAlone', includesCashRegister: false },
  }))
  await page.route(`${API}/pfa/cash-register`, (route) => route.fulfill({ json: register }))
}

const form = (route: Route) => route.request().postData() ?? ''
const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)

test.describe('Casă de marcat', () => {
  test.setTimeout(90_000)

  test('se activează și arată evidența', async ({ page }, testInfo) => {
    await mock(page, { ...FULL, active: false, reports: [], months: [] })
    await page.route(`${API}/pfa/cash-register/activate`, (route) => route.fulfill({ json: { ...FULL, reports: [], months: [] } }))
    await page.goto(PATH)
    const activate = page.getByRole('button', { name: 'Activează casa de marcat' })
    await expect(activate).toBeVisible({ timeout: 60_000 })
    await page.screenshot({ path: `test-results/cash-register-inactive-${testInfo.project.name}.png`, fullPage: true })
    await activate.click()
    await expect(page.getByText('Niciun raport în perioadă')).toBeVisible()
    expect(await fits(page)).toBe(true)
  })

  test('declară un raport Z cu suma în format românesc', async ({ page }, testInfo) => {
    await mock(page, FULL)
    let body = ''
    await page.route(`${API}/pfa/cash-register/z-reports`, (route) => {
      body = form(route)
      return route.fulfill({ json: { ...FULL, reports: [report('0025', '2026-11-27', 1234.5), ...FULL.reports] } })
    })
    await page.goto(`${PATH}?actiune=raport-z`)
    const dialog = page.getByRole('dialog')
    // Câmpul de dată al kitului afișează data românește (zz.ll.aaaa), nu ISO.
    await expect(dialog.getByLabel('Data raportului Z')).toHaveValue('27.11.2026', { timeout: 60_000 })
    await dialog.getByLabel('Număr raport Z').fill('0025')
    await dialog.getByLabel('Numerar încasat (lei)').fill('12,345')
    await expect(dialog.getByRole('button', { name: 'Trimite' })).toBeDisabled()
    await dialog.getByRole('checkbox').check()
    await dialog.getByRole('button', { name: 'Trimite' }).click()
    await expect(dialog.getByText(/maximum două zecimale/)).toBeVisible()
    await dialog.getByLabel('Numerar încasat (lei)').fill('1.234,50')
    await dialog.getByTestId('cash-file').setInputFiles({ name: 'z25.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF') })
    await page.screenshot({ path: `test-results/cash-register-dialog-${testInfo.project.name}.png` })
    await dialog.getByRole('button', { name: 'Trimite' }).click()

    await expect(dialog).toHaveCount(0)
    expect(body).toContain('1234.50')
    expect(body).toContain('z25.pdf')
    await expect(page).not.toHaveURL(/actiune/)
    await expect(page.getByTestId('z-reports').getByText('Raport Z nr. 0025')).toBeVisible()
    await expect(page.getByTestId('z-reports').getByText('1.234,50 lei')).toBeVisible()
    await page.screenshot({ path: `test-results/cash-register-${testInfo.project.name}.png`, fullPage: true })
    expect(await fits(page)).toBe(true)
  })

  test('filtrează, caută și păstrează rapoartele contabilului needitabile', async ({ page }) => {
    await mock(page, FULL)
    await page.goto(PATH)
    const rows = page.getByTestId('z-reports').getByText(/^Raport Z nr\./)
    await expect(rows).toHaveCount(3, { timeout: 60_000 })
    await expect(page.getByText('3 rapoarte · 1.021,60 lei')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Editează raportul 0022' })).toHaveCount(0)

    await page.getByRole('button', { name: 'Toate', exact: true }).click()
    await expect(rows).toHaveCount(4)
    await page.getByLabel('Caută număr Z').fill('0019')
    await expect(rows).toHaveCount(1)

    await page.getByLabel('Caută număr Z').fill('')
    await page.getByRole('button', { name: /^26 nov\. 2026/ }).click()
    await expect(rows).toHaveCount(1)
    await expect(page.getByTestId('z-reports').getByText('Raport Z nr. 0023')).toBeVisible()
  })

  test('șterge un raport doar după confirmare', async ({ page }) => {
    await mock(page, FULL)
    let deleted = 0
    await page.route(`${API}/pfa/cash-register/z-reports/z-0023`, (route) => {
      expect(route.request().method()).toBe('DELETE')
      deleted++
      return route.fulfill({ json: { ...FULL, reports: FULL.reports.filter((item) => item.number !== '0023') } })
    })
    await page.goto(PATH)
    await page.getByRole('button', { name: 'Șterge raportul 0023' }).click({ timeout: 60_000 })
    await page.getByRole('button', { name: 'Renunță' }).click()
    expect(deleted).toBe(0)
    await page.getByRole('button', { name: 'Șterge raportul 0023' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Șterge', exact: true }).click()
    await expect(page.getByText('Raport Z nr. 0023')).toHaveCount(0)
    expect(deleted).toBe(1)
  })

  test('închide luna cu raportul MF și arată diferența', async ({ page }, testInfo) => {
    await mock(page, FULL)
    let body = ''
    await page.route(`${API}/pfa/cash-register/months/2026-11`, (route) => {
      body = form(route)
      return route.fulfill({ json: { ...FULL, months: [{ period: '2026-11', cash: 1000, state: 'TO_VERIFY', files: [{ id: 'mf-1', name: 'mf.pdf' }] }, ...FULL.months] } })
    })
    await page.goto(PATH)
    await page.getByRole('tab', { name: 'Închidere lunară' }).click({ timeout: 60_000 })
    await page.getByRole('button', { name: 'Închide luna' }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog.getByText('1.021,60 lei')).toBeVisible()
    await dialog.getByLabel('Numerar total din MF (lei)').fill('1000')
    await dialog.getByTestId('cash-file').setInputFiles({ name: 'mf.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF') })
    await dialog.getByRole('checkbox').check()
    await dialog.getByRole('button', { name: 'Confirmă luna' }).click()

    await expect(dialog).toHaveCount(0)
    expect(body).toContain('1000.00')
    await expect(page.getByText('−21,60 lei').first()).toBeAttached()
    await expect(page.getByTestId('mf-months').getByText('mf.pdf')).toBeVisible()
    await page.screenshot({ path: `test-results/cash-register-mf-${testInfo.project.name}.png`, fullPage: true })
    expect(await fits(page)).toBe(true)
  })

  test('link-ul vechi FiscalLink duce la Casă de marcat', async ({ page }) => {
    await mock(page, FULL)
    await page.goto('/app/dashboard/conexiuni/fiscallink')
    await expect(page).toHaveURL(new RegExp(`${PATH}$`), { timeout: 60_000 })
  })
})
