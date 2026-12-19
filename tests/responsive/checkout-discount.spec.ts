import { expect, test, type Page } from '@playwright/test'

const API = 'http://localhost:5000'

/**
 * Codul de reducere din ecranul de plată. Câmpul din formularul Stripe stă ascuns pe ecranele
 * înguste, deci codul se scrie în pagina noastră și se aplică pe server.
 */
async function openCheckout(page: Page) {
  await page.route(`${API}/**`, (route) => route.fulfill({ json: [] }))
  await page.route(`${API}/users/refresh-token`, (route) => route.fulfill({ status: 401, json: {} }))
  // Formularul Stripe nu se poate încărca în test; contează ce e în jurul lui.
  await page.route('https://js.stripe.com/**', (route) => route.abort())
  await page.addInitScript(() => {
    if (sessionStorage.getItem('stripe_client_secret')) return
    sessionStorage.setItem('stripe_client_secret', 'cs_test_old_secret_a')
    sessionStorage.setItem('stripe_cancel_url', '/inregistrare/abonament')
    sessionStorage.setItem('stripe_checkout_kind', 'subscription')
    sessionStorage.setItem('stripe_checkout_title', 'PFA Full')
    sessionStorage.setItem('stripe_checkout_price', '299 lei / lună')
  })
  await page.goto('/checkout')
  await expect(page.getByLabel('Cod de reducere')).toBeVisible()
}

test('codul se aplică pe plata deschisă și arată cât se plătește acum', async ({ page }, info) => {
  const bodies: unknown[] = []
  await openCheckout(page)
  await page.route(`${API}/payments/checkout-session/discount`, (route) => {
    bodies.push(route.request().postDataJSON())
    return route.fulfill({ json: { clientSecret: 'cs_test_new_secret_b', amountTotalBani: 23920 } })
  })

  await page.getByLabel('Cod de reducere').fill('ride20')
  await page.getByRole('button', { name: 'Aplică' }).click()

  await expect(page.getByRole('button', { name: 'Aplicat' })).toBeDisabled()
  await expect(page.getByText('De plată acum: 239,20 lei')).toBeVisible()
  expect(bodies).toEqual([{ clientSecret: 'cs_test_old_secret_a', code: 'RIDE20' }])
  // La reîncărcare rămâne plata redusă: cea veche e închisă la Stripe.
  expect(await page.evaluate(() => sessionStorage.getItem('stripe_client_secret'))).toBe('cs_test_new_secret_b')
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1)
  await page.screenshot({ path: `test-results/checkout-discount-${info.project.name}.png` })
})

test('un cod greșit spune de ce și lasă plata pe loc', async ({ page }) => {
  await openCheckout(page)
  await page.route(`${API}/payments/checkout-session/discount`, (route) =>
    route.fulfill({ status: 400, json: { title: 'Checkout.DiscountCodeInvalid', detail: 'Codul de reducere nu e valid sau a expirat.' } }),
  )

  await page.getByLabel('Cod de reducere').fill('EXPIRAT')
  await page.getByRole('button', { name: 'Aplică' }).click()

  await expect(page.getByText('Codul de reducere nu e valid sau a expirat.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Aplică' })).toBeEnabled()
  expect(await page.evaluate(() => sessionStorage.getItem('stripe_client_secret'))).toBe('cs_test_old_secret_a')
})
