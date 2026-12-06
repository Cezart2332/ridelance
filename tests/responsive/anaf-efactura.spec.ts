import { expect, test, type Page } from '@playwright/test'
import { mockAccountingClient } from './fixtures/accountingClient'

const PFA_ID = '11111111-1111-1111-1111-111111111111'
const CLIENT_USER_ID = '22222222-2222-2222-2222-222222222222'

const connected = {
  configured: true,
  status: 'ACTIVE',
  connectedBy: 'Admin RIDElance',
  connectedAtUtc: '2026-09-28T09:00:00Z',
  accessExpiresAtUtc: '2026-12-27T09:00:00Z',
  refreshExpiresAtUtc: '2027-09-28T09:00:00Z',
  lastError: null,
}
const notConnected = { ...connected, status: null, connectedBy: null, connectedAtUtc: null, accessExpiresAtUtc: null, refreshExpiresAtUtc: null }
const messages = [
  {
    id: 'm1', kind: 'RECEIVED', anafType: 'FACTURA PRIMITA', createdAtUtc: '2026-09-15T11:30:00Z', invoiceNumber: 'OMV-2026-0915', issueDate: '2026-09-15',
    supplierName: 'OMV PETROM MARKETING SRL', supplierCif: 'RO11201891', customerName: 'POPESCU ION PFA', customerCif: '12345674', currency: 'RON',
    totalAmount: 363, vatAmount: 63, downloaded: true, downloadError: null, details: null,
  },
  {
    id: 'm2', kind: 'SENT', anafType: 'FACTURA TRIMISA', createdAtUtc: '2026-09-16T08:00:00Z', invoiceNumber: 'RDL-0042', issueDate: '2026-09-16',
    supplierName: 'POPESCU ION PFA', supplierCif: '12345674', customerName: 'CLIENT CURSA SRL', customerCif: 'RO45000000', currency: 'RON',
    totalAmount: 120, vatAmount: 0, downloaded: true, downloadError: null, details: null,
  },
]

async function mock(page: Page, role: 'Admin' | 'Contabil', state: object) {
  await page.route('**/users/refresh-token', (route) => route.fulfill({ json: { accessToken: 'test', userId: 'staff', role } }))
  await page.route('**/users/profile', (route) => route.fulfill({ json: { firstName: 'Ana', lastName: role, email: 'staff@example.test', role } }))
  await mockAccountingClient(page, { pfaId: PFA_ID, userId: CLIENT_USER_ID, name: 'POPESCU ION PFA', email: 'ion@example.test' })
  await page.route(`**/accounting/pfas/${PFA_ID}/efactura`, (route) => route.fulfill({ json: state }))
  await page.route(`**/accounting/pfas/${PFA_ID}/spv`, (route) => route.fulfill({ json: spv }))
  await page.route('**/anaf/spv', (route) => route.fulfill({ json: { keys: [], lastSuccessAtUtc: null, lastError: null, needsAttention: 0, queuedRequests: 0 } }))
  // Adminul deschide fișa unică a clientului: o găsește în lista lui de clienți după id-ul înrolării.
  await page.route(/\/pfa-registrations(\?.*)?$/, (route) => route.fulfill({ json: { items: [{
    id: PFA_ID, userId: CLIENT_USER_ID, userName: 'POPESCU ION PFA', userEmail: 'ion@example.test', fullName: 'Popescu Ion', phone: null,
    registrationType: 'ExistingPfa', status: 'Approved', accountStatus: 'Activ', documentCount: 0, awaitingAdminAction: false,
    onboardingCompletedAtUtc: '2026-08-01T10:00:00Z', createdAtUtc: '2026-07-01T10:00:00Z', lastActivityAtUtc: '2026-09-28T09:00:00Z',
    subscriptionStatus: 'Active', subscriptionPlan: 'Start', deletedAtUtc: null, hasRegistration: true,
  }] } }))
}

const spv = {
  lastSyncAtUtc: '2026-09-28T09:00:00Z',
  messages: [
    {
      id: 's1', type: 'RECIPISA', createdAtUtc: '2026-09-25T08:00:00Z', details: 'recipisa pentru CIF 12345674, tip D100, perioada raportare 8.2026',
      status: 'PROCESSED', note: 'Recipisă D100 2026-08 atașată declarației.', hasDocument: true, read: false, requestType: null,
    },
  ],
  requests: [],
}

const url = (root: string) => `${root}?tab=${root === '/admin' ? 'contab_pfa' : 'clienti'}&pfa=${PFA_ID}&sectiune=anaf`

test('admin: conectarea ANAF din fișa clientului deschide secțiunea ANAF din contabilitate', async ({ page }) => {
  await mock(page, 'Admin', { connection: notConnected, link: null, messages: [] })
  await page.route('**/anaf/connection', (route) => route.fulfill({ json: notConnected }))
  let authorizationStarted = false
  await page.route('**/anaf/oauth/start', async (route) => {
    authorizationStarted = true
    await route.abort()
  })
  await page.goto(url('/admin'))

  // Primul test din fișier prinde serverul Vite rece: fișa clientului se compilează acum.
  await expect(page.getByText('Neconectat').first()).toBeVisible({ timeout: 45_000 })
  await page.getByRole('button', { name: 'Conectează contul ANAF' }).click()
  await expect(page).toHaveURL(/\/admin\?tab=contab_anaf$/)
  await expect(page.getByText('Cont ANAF · e-Factura')).toBeVisible()
  expect(authorizationStarted).toBe(false)
})

test('admin: facturile e-Factura ale clientului, filtre și sincronizare', async ({ page }, info) => {
  await mock(page, 'Admin', {
    connection: connected,
    link: { status: 'ACTIVE', enabledAtUtc: '2026-09-28T09:05:00Z', lastSyncAtUtc: '2026-09-28T09:05:00Z', lastError: null },
    messages,
  })
  let synced = 0
  await page.route(`**/accounting/pfas/${PFA_ID}/efactura/sync`, (route) => {
    synced++
    return route.fulfill({ json: { newMessages: 0, downloaded: 0 } })
  })
  // Întoarcerea de la ANAF: mesajul apare o dată, iar parametrul dispare din URL.
  await page.goto(`${url('/admin')}&anaf=conectat`)

  await expect(page.getByText('Contul ANAF e conectat.')).toBeVisible()
  await expect(page).not.toHaveURL(/anaf=conectat/)
  await expect(page.getByText('OMV PETROM MARKETING SRL')).toBeVisible()
  await expect(page.getByText('CLIENT CURSA SRL')).toBeVisible()
  await page.screenshot({ path: `test-results/anaf-efactura-${info.project.name}.png`, fullPage: true })

  // Contabilul mută o factură între curse și trimise.
  const marked: unknown[] = []
  await page.route(`**/accounting/pfas/${PFA_ID}/efactura/m2/ride`, (route) => {
    marked.push(route.request().postDataJSON())
    return route.fulfill({ status: 204 })
  })
  await page.getByRole('button', { name: 'E cursă', exact: true }).click()
  await expect.poll(() => marked).toEqual([{ isRide: true }])

  await page.getByRole('button', { name: 'Curse 0' }).click()
  await expect(page.getByText('CLIENT CURSA SRL')).toHaveCount(0)
  await page.getByRole('button', { name: 'Primite 1' }).click()
  await expect(page.getByText('CLIENT CURSA SRL')).toHaveCount(0)

  await page.getByRole('button', { name: 'Sincronizează' }).click()
  await expect(page.getByText('Sincronizat.')).toBeVisible()
  expect(synced).toBe(1)
})

test('SPV: recipisa adusă de aplicația desktop și o cerere nouă în coadă', async ({ page }) => {
  await mock(page, 'Contabil', { connection: connected, link: null, messages: [] })
  const queued: unknown[] = []
  await page.route(`**/accounting/pfas/${PFA_ID}/spv/requests`, (route) => {
    queued.push(route.request().postDataJSON())
    return route.fulfill({ status: 204 })
  })
  await page.goto(url('/contabil'))

  await expect(page.getByText('Recipisă D100 2026-08 atașată declarației.')).toBeVisible()
  await expect(page.getByText('Procesat', { exact: true })).toBeVisible()
  // Cheile aplicației sunt doar la admin.
  await expect(page.getByText('Aplicația SPV')).toHaveCount(0)

  await page.getByRole('button', { name: 'Cere document' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Cere', exact: true }).click()
  await expect(page.getByText('Cererea pleacă la următoarea trimitere a aplicației SPV.')).toBeVisible()
  expect(queued).toEqual([{ type: 'VECTOR FISCAL', parameters: {} }])
})

test('contabil: vede facturile, dar nu conectează și nu sincronizează', async ({ page }) => {
  await mock(page, 'Contabil', {
    connection: connected,
    link: { status: 'ACTIVE', enabledAtUtc: '2026-09-28T09:05:00Z', lastSyncAtUtc: '2026-09-28T09:05:00Z', lastError: null },
    messages,
  })
  await page.goto(url('/contabil'))

  await expect(page.getByText('OMV PETROM MARKETING SRL')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Sincronizează' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /Conectează/ })).toHaveCount(0)
})

test('admin: secțiunea ANAF are contul e-Factura și cheile aplicației SPV', async ({ page }, info) => {
  await page.route('**/users/refresh-token', (route) => route.fulfill({ json: { accessToken: 'test', userId: 'staff', role: 'Admin' } }))
  await page.route('**/users/profile', (route) => route.fulfill({ json: { firstName: 'Ana', lastName: 'Admin', email: 'staff@example.test', role: 'Admin' } }))
  await page.route('**/anaf/connection', (route) => route.fulfill({ json: connected }))
  let keys: { id: string; name: string; prefix: string; createdAtUtc: string; lastUsedAtUtc: string | null }[] = []
  await page.route('**/anaf/spv', (route) => route.fulfill({ json: { keys, lastSuccessAtUtc: '2026-09-29T08:30:00Z', lastError: null, needsAttention: 2, queuedRequests: 0 } }))
  await page.route('**/anaf/spv/keys', (route) => {
    const key = { id: 'k1', name: route.request().postDataJSON().name, prefix: 'rdl_spv_AB12CD', createdAtUtc: '2026-09-29T09:00:00Z', lastUsedAtUtc: null }
    keys = [key]
    return route.fulfill({ json: { key, secret: 'rdl_spv_AB12CD0000' } })
  })
  await page.goto('/admin?tab=contab_anaf')

  await expect(page.getByRole('heading', { name: 'ANAF', exact: true })).toBeVisible({ timeout: 45_000 })
  await expect(page.getByText('Cont ANAF · e-Factura')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Deconectează' })).toBeVisible()
  await expect(page.getByText('Mesaje de verificat')).toBeVisible()

  await page.getByRole('button', { name: 'Cheie nouă' }).click()
  await page.getByRole('dialog').getByLabel('Nume').fill('Laptop birou')
  await page.getByRole('dialog').getByRole('button', { name: 'Creează' }).click()
  await expect(page.getByRole('dialog').getByLabel('Cheia')).toHaveValue('rdl_spv_AB12CD0000')
  await page.screenshot({ path: `test-results/anaf-admin-${info.project.name}.png`, fullPage: true })
  await page.getByRole('dialog').getByRole('button', { name: 'Gata' }).click()
  await expect(page.getByText('Laptop birou')).toBeVisible()
})
