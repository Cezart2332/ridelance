import { expect, test, type Page } from '@playwright/test'

const API = 'http://localhost:5000'
test.setTimeout(60_000)

async function client(page: Page, subscription: Record<string, unknown>) {
  await page.route(`${API}/**`, route => route.fulfill({ json: [] }))
  await page.route(`${API}/users/refresh-token`, route => route.fulfill({ json: { accessToken: 'test', role: 'Client', userId: 'owner' } }))
  await page.route(`${API}/users/dashboard-summary`, route => route.fulfill({ json: { pfaStatus: 'Approved', pfaRegistrationId: 'own-pfa' } }))
  await page.route(`${API}/users/profile`, route => route.fulfill({ json: { firstName: 'Ana', lastName: 'Ionescu', role: 'Client' } }))
  await page.route(`${API}/payments/subscription`, route => route.fulfill({ json: { pfaStatus: 'Approved', onboardingSectionsValidated: true, ...subscription } }))
}

test('PFAlone bifează opțiunile la plată și ele ajung în checkout', async ({ page }, info) => {
  await client(page, { status: null, dashboardAccessGranted: false, hasPaidInfiintare: true })
  const bodies: Record<string, unknown>[] = []
  await page.route(`${API}/payments/checkout-session`, route => { bodies.push(route.request().postDataJSON()); return route.fulfill({ status: 500, json: {} }) })
  await page.goto('/inregistrare/abonament')
  await expect(page.getByText('PFAlone', { exact: true }).first()).toBeVisible({ timeout: 45_000 })

  await expect(page.getByText(/Open Banking · gratuit prima lună/)).toBeVisible()
  await expect(page.getByRole('checkbox', { name: /Open Banking/ })).toHaveCount(0)
  await page.getByRole('checkbox', { name: /casă de marcat/ }).check()
  await page.getByRole('checkbox', { name: /accept/i }).first().check()
  await page.getByRole('checkbox', { name: /accept/i }).nth(1).check().catch(() => undefined)
  await page.screenshot({ path: `test-results/subscription-select-${info.project.name}.png`, fullPage: true })
  await page.getByRole('button', { name: /Continuă cu/ }).click()
  await expect.poll(() => bodies.length).toBe(1)
  expect(bodies[0]).toMatchObject({ plan: 'pfalone', addons: ['cash-register'] })
})

test('PFAlone fără Open Banking vede opțiunea de cumpărat pe pagina băncii', async ({ page }) => {
  await client(page, { status: 'Active', dashboardAccessGranted: true, plan: 'PfaAlone', canManageRegisters: true, includesOpenBanking: false, includesCashRegister: false })
  await page.goto('/app/dashboard/contabilitate/cont-bancar')
  await expect(page.getByText(/Opțiune PFAlone · \+49 lei/)).toBeVisible({ timeout: 45_000 })
  // Butonul duce la pagina abonamentelor: e un link.
  await expect(page.getByRole('link', { name: 'Adaugă opțiunea' })).toBeVisible()
})

test('după luna gratuită, PFAlone alege: renunță și banca se deconectează', async ({ page }, info) => {
  await client(page, { status: 'Active', dashboardAccessGranted: true, plan: 'PfaAlone', canManageRegisters: true, includesOpenBanking: false, openBankingDecisionDue: true })
  const declined = page.waitForRequest(request => request.method() === 'POST' && request.url().endsWith('/payments/subscription/open-banking/decline'))
  await page.route(`${API}/payments/subscription/open-banking/decline`, route => route.fulfill({ status: 204 }))
  await page.goto('/app/dashboard')
  await expect(page.getByRole('heading', { name: 'Păstrezi Open Banking?' })).toBeVisible({ timeout: 45_000 })
  await expect(page.getByRole('button', { name: /Păstrez · \+49 lei/ })).toBeDisabled()
  await page.screenshot({ path: `test-results/open-banking-decision-${info.project.name}.png`, fullPage: true })
  await page.getByRole('button', { name: 'Renunț și deconectez banca' }).click()
  await declined
  await expect(page.getByRole('heading', { name: 'Păstrezi Open Banking?' })).toHaveCount(0)
})

test('după luna gratuită, PFAlone păstrează Open Banking prin plată, cu opțiunile pe care le avea', async ({ page }) => {
  await client(page, { status: 'Active', dashboardAccessGranted: true, plan: 'PfaAlone', canManageRegisters: true, openBankingDecisionDue: true, hasCashRegisterAddon: true })
  const bodies: Record<string, unknown>[] = []
  await page.route(`${API}/payments/checkout-session`, route => { bodies.push(route.request().postDataJSON()); return route.fulfill({ status: 500, json: {} }) })
  await page.goto('/app/dashboard')
  await expect(page.getByRole('heading', { name: 'Păstrezi Open Banking?' })).toBeVisible({ timeout: 45_000 })
  await page.getByRole('checkbox', { name: /accept/i }).check()
  await page.getByRole('button', { name: /Păstrez · \+49 lei/ }).click()
  await expect.poll(() => bodies.length).toBe(1)
  expect(bodies[0]).toMatchObject({ plan: 'pfalone', isPlanChange: true, addons: ['open-banking', 'cash-register'] })
})

test('clientul își vede emailul operațional în profil, fără parolă', async ({ page }) => {
  await client(page, { status: 'Active', dashboardAccessGranted: true, plan: 'PfaFull' })
  await page.route(`${API}/users/profile`, route => route.fulfill({ json: { firstName: 'Ana', lastName: 'Ionescu', email: 'ana@example.test', role: 'Client' } }))
  await page.route(`${API}/pfa/mailbox`, route => route.fulfill({ json: { address: 'ana.ionescu@pfa.ridelance.ro' } }))
  await page.goto('/app/dashboard/profil')
  await expect(page.getByText('ana.ionescu@pfa.ridelance.ro')).toBeVisible({ timeout: 45_000 })
  await expect(page.getByText('Email operațional', { exact: true })).toBeVisible()
  await expect(page.getByText(/parol/i)).toHaveCount(0)
})

test('reînnoirea refuzată: clientul vede motivul, când reîncercăm și își păstrează accesul', async ({ page }, info) => {
  await client(page, {
    status: 'Active',
    dashboardAccessGranted: true,
    plan: 'PfaFull',
    paymentRetry: {
      failureReason: 'Fonduri insuficiente (insufficient_funds)',
      nextAttemptAtUtc: '2026-11-29T12:30:00Z',
      attemptsMade: 0,
      attemptsTotal: 5,
      suspendsAtUtc: '2026-12-11T12:30:00Z',
      payPage: 'https://invoice.stripe.com/i/in_test',
    },
  })
  // Profilul: pagina principală are nevoie de mult mai multe date simulate decât setul ăsta.
  await page.goto('/app/dashboard/profil')

  const banner = page.getByRole('alert').filter({ hasText: 'Plata abonamentului nu a trecut' })
  await expect(banner).toBeVisible({ timeout: 45_000 })
  await expect(banner).toContainText('Fonduri insuficiente (insufficient_funds)')
  await expect(banner).toContainText('29.11.2026')
  await expect(banner.getByRole('link', { name: 'Plătește acum' })).toHaveAttribute('href', 'https://invoice.stripe.com/i/in_test')
  // Accesul rămâne: e tot în panou, nu trimis la alegerea abonamentului.
  await expect(page).toHaveURL(/\/app\/dashboard/)
  await page.screenshot({ path: `test-results/payment-retry-banner-${info.project.name}.png` })
})
