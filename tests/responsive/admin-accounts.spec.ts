import { expect, test, type Page } from '@playwright/test'

/**
 * Clienții în admin: „PFA înrolate” și „SRL înrolate”, cu active / inactive / șterse, plus firmele
 * în privirea de ansamblu. Închiderea unui cont nu șterge nimic — contul trece la „Șterse”.
 */

const pfa = (id: string, extra: Record<string, unknown>) => ({
  id: `pfa-${id}`,
  userId: `user-${id}`,
  userName: `Client ${id}`,
  userEmail: `${id}@example.test`,
  fullName: `Client ${id}`,
  phone: '0722123456',
  registrationType: 'ExistingPfa',
  status: 'Approved',
  accountStatus: 'Activ',
  documentCount: 4,
  awaitingAdminAction: false,
  onboardingCompletedAtUtc: '2026-09-01T10:00:00Z',
  createdAtUtc: '2026-08-01T10:00:00Z',
  lastActivityAtUtc: '2026-09-20T08:00:00Z',
  subscriptionStatus: 'Active',
  subscriptionPlan: 'Start',
  deletedAtUtc: null,
  ...extra,
})

const firm = (id: string, extra: Record<string, unknown>) => ({
  userId: `firm-${id}`,
  companyName: `Firma ${id} SRL`,
  cui: `RO1000${id.length}`,
  contactName: `Contact ${id}`,
  email: `${id}@firma.test`,
  phone: '0733000000',
  plan: 'Fleet',
  subscriptionStatus: 'Activ',
  billingCycle: 'Lunar',
  nextBillingDateUtc: '2026-10-01T00:00:00Z',
  subscriptionActive: true,
  enrolled: true,
  onboardingStep: 7,
  carsTotal: 6,
  carsPublished: 4,
  paidExtraListings: 0,
  includedListings: 10,
  companySlug: `firma-${id}`,
  createdAtUtc: '2026-07-01T00:00:00Z',
  lastActivityAtUtc: '2026-09-20T08:00:00Z',
  deletedAtUtc: null,
  deletionReason: null,
  ...extra,
})

async function mockAdmin(page: Page) {
  const firms = [
    firm('alfa', {}),
    firm('beta', { subscriptionActive: false, subscriptionStatus: 'Anulat', plan: 'Fleet' }),
    firm('gama', { enrolled: false, onboardingStep: 2, subscriptionActive: false, subscriptionStatus: 'Fără abonament' }),
    firm('delta', { deletedAtUtc: '2026-09-10T10:00:00Z', deletionReason: 'Cererea clientului', subscriptionActive: false }),
  ]
  const closed: { userId: string; reason: string | null }[] = []

  await page.route('**/users/refresh-token', (route) => route.fulfill({ json: { accessToken: 'test', userId: 'admin', role: 'Admin' } }))
  await page.route('**/users/profile', (route) => route.fulfill({ json: { firstName: 'Cezar', lastName: 'Popescu', role: 'Admin' } }))
  await page.route('**/notifications', (route) => route.fulfill({ json: [] }))
  await page.route(/\/pfa-registrations(\?.*)?$/, (route) =>
    route.fulfill({
      json: {
        items: [
          pfa('activ', {}),
          pfa('inactiv', { subscriptionStatus: 'Cancelled', accountStatus: 'Inactiv' }),
          pfa('inchis', { deletedAtUtc: '2026-09-15T10:00:00Z', accountStatus: 'Închis', subscriptionStatus: 'Cancelled' }),
          pfa('onboarding', { onboardingCompletedAtUtc: null, status: 'Pending', accountStatus: 'Nou', subscriptionStatus: null }),
        ],
      },
    }),
  )
  await page.route('**/admin/srl-accounts', (route) => route.fulfill({ json: firms }))
  await page.route('**/admin/accounts/*/close', async (route) => {
    const userId = new URL(route.request().url()).pathname.split('/').at(-2)!
    const body = route.request().postDataJSON() as { reason: string | null }
    closed.push({ userId, reason: body.reason })
    const index = firms.findIndex((f) => f.userId === userId)
    if (index >= 0) firms[index] = { ...firms[index], deletedAtUtc: '2026-09-21T10:00:00Z', deletionReason: body.reason }
    await route.fulfill({ json: { userId, deletedAtUtc: '2026-09-21T10:00:00Z', deletionReason: body.reason } })
  })
  await page.route('**/admin/overview?*', (route) =>
    route.fulfill({
      json: {
        generatedAtUtc: '2026-09-21T10:00:00Z',
        financialKpis: { totalCurrentMonthRevenueBani: 1845200, estimatedMonthlyRecurringRevenueBani: 1345000, oneTimeCurrentMonthRevenueBani: 500200, partnerCommissionsBani: 0, successfulPayments: 32, failedPayments: 2 },
        revenueCategories: [
          { label: 'Abonamente PFA', amountBani: 1345000, count: 32 },
          { label: 'Abonamente SRL', amountBani: 59800, count: 2 },
          { label: 'Anunțuri extra SRL', amountBani: 6000, count: 2 },
        ],
        pfaSubscriptions: [{ label: 'Start active', value: 32 }],
        carSubscriptions: [],
        srlSubscriptions: [{ label: 'Abonamente lunare active', value: 2 }],
        recentPayments: [],
        failedPayments: [],
        serviceSales: [],
        enrolledPfas: [],
        carStats: { totalListed: 42, paidActive: 28, pendingReview: 3, failedPayment: 1, leadsGenerated: 86, monthlyRevenueBani: 134500 },
        pfaStats: { totalEnrolled: 38, active: 32, newRequests: 4, clientBlocked: 2, inactive: 6, failedPayment: 2, inOnboarding: 6, deleted: 3 },
        srlStats: {
          totalEnrolled: 5, active: 2, inactive: 3, deleted: 1, inOnboarding: 1, failedPayment: 0,
          subscriptionMonthlyRevenueBani: 59800, carsTotal: 18, carsPublished: 12, paidExtraListings: 2,
          extraListingsRevenueBani: 6000, extraListingsPayments: 2,
        },
      },
    }),
  )
  return closed
}

const sidebar = (page: Page) => page.getByRole('complementary', { name: 'Meniu principal' })
const tab = (page: Page, label: string, count?: number) => page.getByRole('tab', { name: new RegExp(`^${label}${count === undefined ? '' : `\\s*${count}$`}`) })

test('Clienți PFA: active, inactive și închise, fiecare cu numărul lui', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'lista e aceeași pe telefon; verificăm filtrarea o dată')
  await mockAdmin(page)
  // Linkul vechi („PFA înrolate”) duce în lista unică, pe clienții activi.
  await page.goto('/admin?tab=pfa_inrolate')

  // Primul ecran de admin al rulării: serverul de dezvoltare îl compilează acum.
  await expect(page.getByRole('heading', { name: 'Clienți', exact: true })).toBeVisible({ timeout: 30_000 })
  await expect(sidebar(page).getByRole('link', { name: 'Clienți' })).toHaveAttribute('aria-current', 'page')
  await expect(tab(page, 'Activi')).toHaveAttribute('aria-selected', 'true')
  await expect(tab(page, 'Activi', 1)).toBeVisible()
  await expect(tab(page, 'Inactivi', 1)).toBeVisible()
  await expect(tab(page, 'Închiși', 1)).toBeVisible()
  await expect(page.getByText('Client activ', { exact: true })).toBeVisible()

  await tab(page, 'Închiși').click()
  await expect(page.getByText('Client inchis', { exact: true })).toBeVisible()
  await expect(page.getByRole('table').getByText('Închis', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Acțiuni pentru Client inchis' }).click()
  await expect(page.getByRole('menuitem', { name: 'Redeschide contul' })).toBeVisible()
  await page.keyboard.press('Escape')

  // Contul închis nu apare printre cele în onboarding.
  await tab(page, 'Onboarding').click()
  await expect(page.getByText('Client onboarding', { exact: true })).toBeVisible()
  await expect(page.getByText('Client inchis', { exact: true })).toHaveCount(0)
})

test('Contabilitate: rezumatul, declarațiile și codurile TVA sub o singură intrare', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'pe telefon e tabul de jos; navigarea e aceeași')
  await mockAdmin(page)
  await page.goto('/admin?tab=contab_declaratii')

  const hubItem = sidebar(page).getByRole('link', { name: 'Contabilitate' })
  await expect(hubItem).toHaveAttribute('aria-current', 'page')
  await expect(page.getByRole('tab', { name: 'Declarații', exact: true })).toHaveAttribute('aria-selected', 'true')
  // Declarațiile și fișele nu mai au intrări separate în meniu.
  await expect(sidebar(page).getByRole('link', { name: 'Declarații' })).toHaveCount(0)

  await page.getByRole('tab', { name: 'Cod TVA', exact: true }).click()
  await expect(page).toHaveURL(/tab=contab_cod_tva/)
  await expect(hubItem).toHaveAttribute('aria-current', 'page')

  // „Fișe contabile” nu mai e altă listă de clienți: duce în „Clienți”.
  await page.goto('/admin?tab=contab_pfa')
  await expect(page.getByRole('heading', { name: 'Clienți', exact: true })).toBeVisible()
  await expect(sidebar(page).getByRole('link', { name: 'Clienți' })).toHaveAttribute('aria-current', 'page')
})

test('meniul adminului: puține intrări, iar adresele vechi duc în locul nou', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'pe telefon meniul e în tabul „Meniu”')
  await mockAdmin(page)
  await page.goto('/admin?tab=overview')

  const links = sidebar(page).getByRole('navigation').getByRole('link')
  await expect(links).toHaveCount(13)
  for (const gone of ['Onboarding', 'Sarcini', 'Notificări', 'SRL înrolate', 'Chat']) {
    await expect(sidebar(page).getByRole('link', { name: gone, exact: true })).toHaveCount(0)
  }

  await page.goto('/admin?tab=sarcini')
  await expect(sidebar(page).getByRole('navigation').getByRole('link', { name: 'Acasă' })).toHaveAttribute('aria-current', 'page')
  await page.goto('/admin?tab=reduceri')
  await expect(sidebar(page).getByRole('link', { name: 'Reduceri' })).toHaveAttribute('aria-current', 'page')
})

test('SRL: filtrele, detaliile și închiderea unui cont', async ({ page }, info) => {
  const closed = await mockAdmin(page)
  await page.goto('/admin?tab=srl_inrolate')

  await expect(page.getByRole('heading', { name: 'Clienți', exact: true })).toBeVisible()
  await expect(tab(page, 'Active', 1)).toBeVisible()
  await expect(tab(page, 'Inactive', 1)).toBeVisible()
  await expect(tab(page, 'Onboarding', 1)).toBeVisible()
  await expect(tab(page, 'Închise', 1)).toBeVisible()
  await expect(page.getByText('Firma alfa SRL')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Intră în contul Firma alfa SRL' })).toBeVisible()

  await page.getByRole('button', { name: 'Detalii', exact: true }).click()
  await expect(page.getByText('4 din 10')).toBeVisible()
  await page.screenshot({ path: `test-results/admin-srl-${info.project.name}.png`, fullPage: true })

  // Închiderea: dialogul spune ce rămâne, iar firma trece la „Închise”.
  await page.getByRole('button', { name: 'Acțiuni pentru Firma alfa SRL' }).click()
  await page.getByRole('menuitem', { name: 'Închide contul' }).click()
  await expect(page.getByText('Dosarul, documentele, plățile și facturile rămân', { exact: false })).toBeVisible()
  await page.getByLabel('Motiv (intern)').fill('Neplată repetată')
  await page.getByRole('dialog').getByRole('button', { name: 'Închide contul' }).click()

  await expect(page.getByText('a fost închis. Datele rămân păstrate.', { exact: false })).toBeVisible()
  expect(closed).toEqual([{ userId: 'firm-alfa', reason: 'Neplată repetată' }])
  await expect(tab(page, 'Închise', 2)).toBeVisible()
})

test('Acasă arată și firmele', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'aceleași date pe telefon')
  await mockAdmin(page)
  await page.goto('/admin?tab=overview')

  await expect(page.getByText('SRL activi', { exact: true })).toBeVisible()
  await expect(page.getByText('SRL în onboarding', { exact: true })).toBeVisible()
  await page.screenshot({ path: `test-results/admin-overview-srl-${info.project.name}.png`, fullPage: true })
})
