import { expect, test, type Page } from '@playwright/test'

/** Admin → Developer Rewards: data înțelegerii, câștigat separat de estimat, trimestru marcat plătit. */

const API = 'http://localhost:5000'

type Json = Record<string, unknown>

const bonus = (kind: string, state: string, amountBani: number, reachedOn: string | null, rate = 0.05) => ({ kind, state, rate, collectedBani: 89_700, amountBani, reachedOn })
const line = (clientName: string, clientType: string, amountBani: number, rate: number) => ({
  userId: clientName, clientName, clientType, kind: 'FIRST_MONTHS', reachedOn: '2026-08-16', rate, collectedBani: 89_700, amountBani,
})

const empty = {
  startDate: null as string | null, lastRegistrationDay: '2027-12-31', earnedBani: 0, paidBani: 0, dueBani: 0, estimatedBani: 0, registeredWithoutPayment: 0,
  rules: [
    { kind: 'FIRST_MONTHS', clientType: 'PFA', rate: 0.05, months: 3, clients: 0, earnedBani: 0, estimatedBani: 0 },
    { kind: 'FIRST_MONTHS', clientType: 'SRL', rate: 0.1, months: 3, clients: 0, earnedBani: 0, estimatedBani: 0 },
    { kind: 'RETENTION', clientType: null, rate: 0.02, months: 12, clients: 0, earnedBani: 0, estimatedBani: 0 },
  ],
  due: [] as Json[], estimates: [] as Json[], clients: [] as Json[], payouts: [] as Json[],
}

const lines = [line('Ion Popescu', 'PFA', 4_485, 0.05), line('Flota Transilvania Premium Rent SRL', 'SRL', 8_970, 0.1)]
const full = {
  ...empty, startDate: '2026-06-01', earnedBani: 17_940, dueBani: 17_940, estimatedBani: 21_528, registeredWithoutPayment: 3,
  rules: [
    { ...empty.rules[0], clients: 2, earnedBani: 8_970 },
    { ...empty.rules[1], clients: 1, earnedBani: 8_970 },
    { ...empty.rules[2], estimatedBani: 21_528 },
  ],
  due: [
    { year: 2026, quarter: 3, endsOn: '2026-09-30', canPay: true, amountBani: 13_455, lines },
    { year: 2099, quarter: 4, endsOn: '2099-12-31', canPay: false, amountBani: 4_485, lines: [line('Maria Enache', 'PFA', 4_485, 0.05)] },
  ],
  estimates: [{ year: 2027, quarter: 2, amountBani: 21_528, bonuses: 3 }],
  clients: [
    { userId: '1', name: 'Ion Popescu', type: 'PFA', registeredOn: '2026-06-10', paidMonths: 6, active: true, first: bonus('FIRST_MONTHS', 'EARNED', 4_485, '2026-08-16'), retention: bonus('RETENTION', 'ESTIMATED', 7_176, '2027-05-16', 0.02) },
    { userId: '2', name: 'Flota Transilvania Premium Rent SRL', type: 'SRL', registeredOn: '2026-06-12', paidMonths: 6, active: true, first: bonus('FIRST_MONTHS', 'EARNED', 8_970, '2026-08-16', 0.1), retention: bonus('RETENTION', 'ESTIMATED', 7_176, '2027-05-16', 0.02) },
    { userId: '3', name: 'Vasile Oprit', type: 'PFA', registeredOn: '2026-07-01', paidMonths: 1, active: false, first: bonus('FIRST_MONTHS', 'STOPPED', 0, null), retention: bonus('RETENTION', 'STOPPED', 0, null, 0.02) },
  ],
}

async function open(page: Page, initial: typeof empty, theme: 'light' | 'dark' = 'light') {
  let state = initial
  const calls: Json[] = []
  await page.addInitScript((value) => localStorage.setItem('rl-panel-theme', value), theme)
  await page.route(`${API}/**`, (route) => route.fulfill({ json: [] }))
  await page.route(`${API}/users/refresh-token`, (route) => route.fulfill({ json: { accessToken: 't', userId: 'admin', role: 'Admin' } }))
  await page.route(`${API}/users/profile`, (route) => route.fulfill({ json: { firstName: 'Admin', lastName: 'RL', email: 'a@example.test', role: 'Admin' } }))
  await page.route(`${API}/admin/developer-rewards`, (route) => route.fulfill({ json: state }))
  await page.route(`${API}/admin/developer-rewards/start-date`, (route) => {
    calls.push(route.request().postDataJSON())
    state = { ...state, startDate: route.request().postDataJSON().startDate }
    return route.fulfill({ json: state })
  })
  await page.route(`${API}/admin/developer-rewards/quarters/2026/3/pay`, (route) => {
    calls.push(route.request().postDataJSON())
    if (calls.length === 1) return route.fulfill({ status: 409, json: { detail: 'Suma s-a schimbat între timp. Verifică din nou.' } })
    state = { ...state, dueBani: 4_485, paidBani: 13_455, due: state.due.slice(1), payouts: [{ year: 2026, quarter: 3, paidOn: '2026-10-05', amountBani: 13_455, lines }] }
    return route.fulfill({ json: state })
  })
  await page.goto('/admin?tab=developer_rewards')
  await expect(page.getByRole('heading', { name: 'Developer Rewards', exact: true })).toBeVisible()
  return calls
}

const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)

async function shot(page: Page, name: string) {
  // Pagina derulează în interiorul panoului: captura vede tot doar cu o fereastră înaltă.
  const size = page.viewportSize()!
  await page.setViewportSize({ width: size.width, height: 1900 })
  await page.screenshot({ path: `test-results/developer-rewards-${name}.png` })
  await page.setViewportSize(size)
}

test.beforeEach(async ({ page }, info) => {
  if (info.project.name === 'mobile') await page.setViewportSize({ width: 390, height: 844 })
})

test('fără data înțelegerii nimeni nu e eligibil; după ce o stabilești, secțiunea e goală, nu stricată', async ({ page }, info) => {
  const calls = await open(page, empty)
  await expect(page.getByText('Data înțelegerii nu e stabilită')).toBeVisible()
  await expect(page.getByText('Câștigat')).toHaveCount(0)
  await shot(page, `no-date-${info.project.name}`)

  await page.getByRole('button', { name: 'Stabilește data' }).click()
  await page.getByLabel('Clienți înregistrați din').fill('01.01.2027')
  await page.getByRole('button', { name: 'Salvează' }).click()

  await expect(page.getByText('Niciun client eligibil încă')).toBeVisible()
  await expect(page.getByText('Nimic de plată')).toBeVisible()
  await expect(page.getByText('Nicio estimare')).toBeVisible()
  await expect(page.getByText('Nicio plată încă')).toBeVisible()
  expect(calls).toEqual([{ startDate: '2027-01-01' }])
  expect(await fits(page)).toBe(true)
  await shot(page, `empty-${info.project.name}`)
})

test('un trimestru încheiat se marchează plătit, cu data și suma de pe ecran', async ({ page }) => {
  const calls = await open(page, full)
  const due = page.getByRole('list', { name: 'De plată' })
  // Trimestrul curent nu se poate plăti.
  await expect(due.getByRole('button', { name: 'Marchează plătit' })).toHaveCount(1)
  await expect(due.getByText('În curs')).toBeVisible()

  await due.getByRole('button', { name: '2 bonusuri' }).click()
  await expect(page.getByRole('dialog').getByText('10% din 897,00 lei', { exact: false })).toBeVisible()
  await page.getByRole('dialog').getByRole('button', { name: 'Gata' }).click()

  await due.getByRole('button', { name: 'Marchează plătit' }).click()
  const dialog = page.getByRole('dialog', { name: /T3 2026/ })
  await dialog.getByLabel('Data plății').fill('05.10.2026')
  await dialog.getByRole('button', { name: 'Marchează plătit' }).click()
  await expect(dialog.getByText('Suma s-a schimbat între timp.', { exact: false })).toBeVisible()
  await dialog.getByRole('button', { name: 'Marchează plătit' }).click()
  await expect(dialog).toHaveCount(0)

  await expect(page.getByRole('list', { name: 'Istoricul plăților' }).getByText('Plătit · 05.10.2026')).toBeVisible()
  await expect(due.getByRole('button', { name: 'Marchează plătit' })).toHaveCount(0)
  expect(calls).toEqual(Array(2).fill({ paidOn: '2026-10-05', amountBani: 13_455 }))
})

for (const theme of ['light', 'dark'] as const) {
  test(`câștigat, estimat și clienți, ${theme}`, async ({ page }, info) => {
    await open(page, full, theme)
    await expect(page.getByRole('list', { name: 'Estimări' }).getByText('215,28 lei')).toBeVisible()
    const clients = page.getByRole('table', { name: 'Clienți eligibili' })
    const ion = clients.getByRole('row').filter({ hasText: 'Ion Popescu' })
    await expect(ion.getByText('Câștigat · 16.08.2026')).toBeVisible()
    await expect(ion.getByText('Estimat · 16.05.2027')).toBeVisible()
    expect(await fits(page)).toBe(true)
    await shot(page, `${theme}-${info.project.name}`)

    await page.getByRole('group', { name: 'Tipul clientului' }).getByRole('button', { name: 'SRL' }).click()
    await expect(clients.getByText('Ion Popescu')).toHaveCount(0)
    await expect(clients.getByText('Flota Transilvania Premium Rent SRL')).toBeVisible()
  })
}
