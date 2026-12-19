import { expect, test, type Page } from '@playwright/test'

const API = 'http://localhost:5000'

async function mockApi(page: Page, opts: { active: boolean }) {
  const seen = { loginNativeHeader: false, refreshHeaderToken: null as string | null }
  await page.route(`${API}/**`, (route) => route.fulfill({ json: [] }))
  await page.route(`${API}/users/login`, (route) => {
    seen.loginNativeHeader = route.request().headers()['x-ridelance-client'] === 'native'
    return route.fulfill({ json: { accessToken: 'a1', role: 'Client', userId: 'u1', refreshToken: 'r1' } })
  })
  await page.route(`${API}/users/refresh-token`, (route) => {
    const token = route.request().headers()['x-refresh-token'] ?? null
    seen.refreshHeaderToken = token
    if (!token) return route.fulfill({ status: 401, json: {} })
    return route.fulfill({ json: { accessToken: 'a2', role: 'Client', userId: 'u1', refreshToken: 'r2' } })
  })
  await page.route(`${API}/payments/subscription`, (route) =>
    route.fulfill({
      json: {
        id: 's', plan: 'PfaFull', status: opts.active ? 'Active' : null, stripeSubscriptionId: null, firstBillingDateUtc: null,
        nextBillingDateUtc: null, createdAtUtc: null, dashboardAccessGranted: opts.active, billingCycle: null,
        pfaStatus: opts.active ? 'Approved' : 'Pending', pfaRegistrationType: 'AmPfa', pendingPlan: null,
        hasPaidInfiintare: false, onboardingSectionsValidated: opts.active,
      },
    }),
  )
  await page.route(`${API}/users/dashboard-summary`, (route) =>
    route.fulfill({ json: { pfaStatus: opts.active ? 'Approved' : 'Pending', pfaRegistrationId: 'p1' } }),
  )
  return seen
}

/** Pașii înrolării, cu primul în lucru: exact cum îi întoarce `GET /onboarding/state`. */
const onboardingSteps = [
  { order: 0, key: 'eligibility', label: 'Eligibilitate', status: 'InProgress', state: 'in_progress', ownedBy: 'user', userPartDone: false, blockReason: null, path: '/onboarding/eligibility' },
  { order: 1, key: 'pfa', label: 'PFA', status: 'Locked', state: 'locked', ownedBy: 'admin', userPartDone: false, blockReason: 'Finalizează întâi eligibilitatea.', path: '/onboarding/pfa' },
  { order: 2, key: 'fiscal', label: 'Fiscal, bancă & semnături', status: 'Locked', state: 'locked', ownedBy: 'admin', userPartDone: false, blockReason: 'Finalizează întâi pasul PFA.', path: '/onboarding/step2' },
  { order: 3, key: 'arr_fleet', label: 'ARR & Cont Flotă', status: 'Locked', state: 'locked', ownedBy: 'admin', userPartDone: false, blockReason: 'Finalizează întâi pasul fiscal.', path: '/onboarding/arr-fleet' },
]

async function mockOnboarding(page: Page) {
  await page.route(`${API}/onboarding/state`, (route) =>
    route.fulfill({
      json: {
        pfaRegistrationId: 'p1', pfaStatus: 'Pending', registrationType: 'AmPfa', pfaReviewNote: null, hasPaidInfiintare: false,
        sections: [], allSectionsValidated: false, steps: onboardingSteps, currentStep: 'eligibility', canPay: false,
        paymentStatus: 'NOT_REQUIRED', companyFormationStatus: null, companyFormationStage: null, testSkipEnabled: false,
        contactEmail: 'sofer@example.test', contactPhone: '0712345678', primaryCounty: null, onboardingAdvanceBani: 39900,
        onboardingAdvanceIsRefundable: false, requiresManualIdentityReview: false, isDevSession: false, devToolsEnabled: false,
      },
    }),
  )
  await page.route(`${API}/onboarding/eligibility`, (route) => route.fulfill({ json: null }))
}

/** Bara de stare a telefonului, ca în aplicație: Capacitor dă înălțimea ei paginii ca variabilă CSS. */
async function withStatusBar(page: Page, height = 32) {
  await page.addInitScript((px) => {
    document.addEventListener('DOMContentLoaded', () => document.documentElement.style.setProperty('--safe-area-inset-top', `${px}px`))
  }, height)
}

async function login(page: Page) {
  await page.goto('/app')
  await expect(page.getByRole('button', { name: /Intră/ })).toBeVisible()
  await page.getByPlaceholder(/email/i).first().fill('sofer@example.test')
  await page.locator('input[type="password"]').first().fill('parola123')
  await page.getByRole('button', { name: /Intră/ }).click()
}

test('fără sesiune: login cu „Creează cont”, iar contul nou se face în aplicație', async ({ page }) => {
  const seen = await mockApi(page, { active: false })
  await mockOnboarding(page)
  let registered: unknown = null
  await page.route(`${API}/users/register`, (route) => {
    registered = route.request().postDataJSON()
    return route.fulfill({ json: 'u1' })
  })
  await page.goto('/app')
  await expect(page.getByText('Nu ai încă un cont?')).toBeVisible()
  await expect(page.getByText('Înapoi la site')).toHaveCount(0)
  await page.screenshot({ path: 'test-results/native-login.png' })

  await page.getByRole('link', { name: 'Creează cont' }).click()
  await expect(page).toHaveURL(/\/inregistrare$/)
  await expect(page.getByRole('button', { name: 'Creează contul' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1)
  await expect(page.locator('.n-auth__form.is-ready')).toBeVisible()
  await page.waitForTimeout(800)
  await page.screenshot({ path: 'test-results/native-register.png', fullPage: true })

  await page.getByPlaceholder('Email').fill('sofer.nou@example.test')
  await page.getByPlaceholder('Telefon').fill('0712345678')
  await page.getByPlaceholder('Parola', { exact: true }).fill('ParolaBuna!2026')
  await page.getByPlaceholder('Repetă parola', { exact: true }).fill('ParolaBuna!2026')
  await page.locator('.p-terms input[type="checkbox"]').check()
  await page.getByRole('button', { name: 'Creează contul' }).click()

  // Contul nou se loghează pe loc, cu sesiunea aplicației, și cere confirmarea adresei.
  await expect(page).toHaveURL(/\/confirmare-email/)
  expect(registered).toMatchObject({ email: 'sofer.nou@example.test', role: 'Client' })
  expect(seen.loginNativeHeader).toBe(true)
  await expect(page.locator('.a-code input')).toHaveCount(6)
  const boxes = await page.locator('.a-code .a-control').evaluateAll((elements) => elements.map((element) => element.getBoundingClientRect().width))
  for (const width of boxes) expect(width).toBeLessThanOrEqual(56)
  await page.waitForTimeout(800)
  await page.screenshot({ path: 'test-results/native-verify-email.png' })
})

test('termenii se deschid pe site, fără să scoată omul din formular', async ({ page }) => {
  await mockApi(page, { active: false })
  await page.goto('/inregistrare')
  await expect(page.getByRole('button', { name: 'Creează contul' })).toBeVisible()
  const external: string[] = []
  // Navigarea spre site o preia Capacitor (browserul telefonului); aici o oprim și o notăm.
  await page.route('https://ridelance.ro/**', (route) => {
    external.push(route.request().url())
    return route.abort()
  })
  await page.getByRole('link', { name: 'Termenii' }).click()
  await expect.poll(() => external).toEqual(['https://ridelance.ro/termeni-si-conditii'])
})

test('cont în înrolare: după login ajunge în onboarding, cu bara de sus sub bara de stare', async ({ page }) => {
  await withStatusBar(page)
  const seen = await mockApi(page, { active: false })
  await mockOnboarding(page)
  await login(page)
  await expect(page).toHaveURL(/\/onboarding\/eligibility/)
  await expect(page.getByRole('heading', { name: 'Ai împlinit 21 de ani?' })).toBeVisible({ timeout: 15_000 })
  expect(seen.loginNativeHeader).toBe(true)
  // Bara pașilor începe sub bara de stare, nu sub ea.
  const top = await page.locator('.o-mbar__btn').evaluate((element) => element.getBoundingClientRect().top)
  expect(top).toBeGreaterThanOrEqual(32)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1)
  await page.screenshot({ path: 'test-results/native-onboarding.png' })
})

test('PFA activ: abonament, servicii și plăți în aplicație, sesiunea rămâne după redeschidere', async ({ page }) => {
  const seen = await mockApi(page, { active: true })
  await login(page)
  await expect(page).toHaveURL(/\/app\/dashboard/)

  await page.goto('/app/dashboard/servicii/abonamente')
  await expect(page).toHaveURL(/\/app\/dashboard\/servicii\/abonamente$/)

  await page.goto('/app/dashboard/profil')
  await expect(page.getByRole('tab', { name: 'Plăți' })).toBeVisible()
  // Meniul are din nou serviciile plătite și abonamentul.
  await page.locator('.p-tabbar').getByRole('link', { name: 'Meniu' }).click()
  await expect(page).toHaveURL(/\/app\/dashboard\/meniu$/)
  await expect(page.locator('main').getByRole('link', { name: 'Servicii individuale' })).toBeVisible()
  await expect(page.locator('main').getByRole('link', { name: 'Abonament' })).toBeVisible()
  await page.screenshot({ path: 'test-results/native-menu.png', fullPage: true })

  // „Redeschiderea” aplicației: sesiunea revine din tokenul păstrat, trimis prin antet.
  await page.reload()
  await expect(page).toHaveURL(/\/app\/dashboard/)
  // Fiecare deschidere trimite tokenul rotit la cea de dinainte (r1 → r2).
  expect(seen.refreshHeaderToken).toBe('r2')
})

test('plata se încheie în aplicație: cererile se anunță, iar adresa de după plată e a aplicației', async ({ page }) => {
  await mockApi(page, { active: true })
  const headers: string[] = []
  page.on('request', (request) => {
    if (request.url().startsWith(`${API}/payments/subscription`)) headers.push(request.headers()['x-ridelance-client'] ?? '')
  })
  await login(page)
  await expect(page).toHaveURL(/\/app\/dashboard/)
  // Serverul vede că plata vine din aplicație și cere Stripe să n-o redirecționeze.
  expect(headers.length).toBeGreaterThan(0)
  expect(headers.every((value) => value === 'native')).toBe(true)

  const paths = await page.evaluate(async () => {
    const { completedPath } = await import('/src/pages/checkoutReturn.ts')
    return [
      completedPath('https://localhost/app/dashboard?subscribed=1&session_id={{CHECKOUT_SESSION_ID}}&plan=pfafull', 'cs_live_a1B2_secret_xyz'),
      completedPath('capacitor://localhost/inregistrare/succes?session_id={CHECKOUT_SESSION_ID}', 'cs_test_Q9_secret_k'),
    ]
  })
  expect(paths).toEqual(['/app/dashboard?subscribed=1&session_id=cs_live_a1B2&plan=pfafull', '/inregistrare/succes?session_id=cs_test_Q9'])
})

test('plata: ecranul Stripe are stilurile lui și spațiu pentru bara de stare', async ({ page }) => {
  await withStatusBar(page)
  await mockApi(page, { active: true })
  await login(page)
  await expect(page).toHaveURL(/\/app\/dashboard/)
  await page.evaluate(() => {
    sessionStorage.setItem('stripe_client_secret', 'cs_test_secret')
    sessionStorage.setItem('stripe_cancel_url', '/inregistrare/abonament')
    sessionStorage.setItem('stripe_checkout_kind', 'subscription')
    sessionStorage.setItem('stripe_checkout_title', 'PFA Full')
    sessionStorage.setItem('stripe_checkout_price', '399 lei / lună')
  })
  // Stripe nu e disponibil în test: contează cadrul paginii, nu formularul.
  await page.route('https://js.stripe.com/**', (route) => route.abort())
  await page.goto('/checkout')
  const bar = page.locator('.s-checkout__bar')
  await expect(bar).toBeVisible()
  await expect(page.getByRole('button', { name: 'Înapoi' })).toBeVisible()
  // Codul de reducere se scrie în pagină: pe telefon, câmpul Stripe stă ascuns.
  await page.route(`${API}/payments/checkout-session/discount`, (route) => route.fulfill({ json: { clientSecret: 'cs_test_secret_redus', amountTotalBani: 23920 } }))
  await page.getByLabel('Cod de reducere').fill('RIDE20')
  await page.getByRole('button', { name: 'Aplică' }).click()
  await expect(page.getByText('De plată acum: 239,20 lei')).toBeVisible()
  const styles = await page.locator('.s-checkout__summary').evaluate((element) => getComputedStyle(element).backgroundColor)
  expect(styles).toBe('rgb(12, 12, 30)')
  const paddingTop = await bar.evaluate((element) => parseFloat(getComputedStyle(element).paddingTop))
  expect(paddingTop).toBeGreaterThanOrEqual(52)
  await expect(page.getByTestId('native-curtain')).toHaveCount(0, { timeout: 10_000 })
  await page.waitForTimeout(800)
  await page.screenshot({ path: 'test-results/native-checkout.png' })
})

test('meniul de pe telefon e o pagină cu iconițe, iar „Înapoi” se întoarce la el', async ({ page }) => {
  await mockApi(page, { active: true })
  await login(page)
  await expect(page).toHaveURL(/\/app\/dashboard/)

  // Pornim din tab-ul Documente: Acasă are nevoie de date reale de venituri.
  await page.goto('/app/dashboard/documente/personale')
  const tabs = page.locator('.p-tabbar')
  await expect(tabs.getByRole('link', { name: 'Documente' })).toHaveAttribute('aria-current', 'page')

  await tabs.getByRole('link', { name: 'Meniu' }).click()
  await expect(page).toHaveURL(/\/app\/dashboard\/meniu$/)
  const menu = page.locator('main')
  await expect(menu.getByText('Contabilitate', { exact: true })).toBeVisible()
  await expect(menu.getByRole('link', { name: 'Cheltuieli' })).toBeVisible()
  await expect(menu.getByRole('link', { name: 'Profil', exact: true })).toBeVisible()
  // Fără sertarul de site: meniul e în pagină.
  await expect(page.locator('.p-sheet:visible')).toHaveCount(0)
  await page.screenshot({ path: 'test-results/native-mobile-menu.png', fullPage: true })

  await menu.getByRole('link', { name: 'Profil', exact: true }).click()
  await expect(page).toHaveURL(/\/app\/dashboard\/profil$/)
  await expect(tabs.getByRole('link', { name: 'Meniu' })).toHaveAttribute('aria-current', 'page')
  await page.screenshot({ path: 'test-results/native-mobile-subpage.png' })

  await page.getByRole('button', { name: 'Înapoi' }).click()
  await expect(page).toHaveURL(/\/app\/dashboard\/meniu$/)
})

test('pornirea: cortina se strânge în antetul login-ului, iar după login acoperă ecranul și urcă de pe el', async ({ page }) => {
  // Contul în înrolare ajunge în onboarding: același drum al cortinei ca spre dashboard, fără
  // widgeturile dashboardului, care cad pe datele goale ale mock-ului.
  await mockApi(page, { active: false })
  await mockOnboarding(page)
  await page.goto('/app')
  const curtain = page.getByTestId('native-curtain')

  // Fără sesiune: logoul pe ecran închis, apoi cortina se strânge în antet și dispare.
  await expect(curtain).toHaveAttribute('data-phase', 'boot')
  await expect(curtain).toHaveCount(0, { timeout: 10_000 })
  await expect(page.getByRole('button', { name: /Intră/ })).toBeVisible()
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.surface)).toBe('dark')

  // După login: butonul devine pastila cu puncte, cortina acoperă ecranul, apoi urcă de pe el.
  await page.getByPlaceholder(/email/i).first().fill('sofer@example.test')
  await page.locator('input[type="password"]').first().fill('parola123')
  await page.getByRole('button', { name: /Intră/ }).click()
  await expect(curtain).toHaveCount(1)
  await expect(page.getByRole('heading', { name: 'Ai împlinit 21 de ani?' })).toBeVisible({ timeout: 15_000 })
  await expect(curtain).toHaveCount(0, { timeout: 10_000 })
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.surface)).toBe('light')
})

test('chat contabil: fără conexiunea în timp real, mesajul pleacă prin HTTP și apare în listă', async ({ page }) => {
  await mockApi(page, { active: true })
  const sent: unknown[] = []
  await page.route(`${API}/chat/accountant-room`, (route) => route.fulfill({ json: { roomId: 'room-a', supportUserName: 'Maria Ionescu' } }))
  await page.route(`${API}/chat/rooms/room-a/messages**`, (route) => {
    if (route.request().method() === 'POST') {
      sent.push(route.request().postDataJSON())
      return route.fulfill({ json: { id: 'm9', senderId: 'u1', senderName: 'Eu', content: 'Salut, am trimis bonurile', sentAtUtc: new Date().toISOString(), isRead: false } })
    }
    return route.fulfill({ json: { messages: [], totalCount: 0 } })
  })
  // Hub-ul SignalR nu răspunde: conexiunea în timp real rămâne oprită.
  await page.route(`${API}/hubs/**`, (route) => route.abort())

  await login(page)
  await expect(page).toHaveURL(/\/app\/(dashboard|indisponibil)/, { timeout: 15_000 })
  await page.goto('/app/dashboard/contabilitate/chat-contabil')
  const input = page.getByPlaceholder(/Scrie un mesaj/)
  await expect(input).toBeEnabled({ timeout: 15_000 })
  await input.fill('Salut, am trimis bonurile')
  await page.getByRole('button', { name: 'Trimite' }).click()

  await expect.poll(() => sent.length).toBe(1)
  expect(sent[0]).toEqual({ content: 'Salut, am trimis bonurile' })
  await expect(page.getByText('Salut, am trimis bonurile')).toBeVisible()
  await expect(input).toHaveValue('')
})
