import { test, expect } from '@playwright/test'
import { mockAccountingClient, clientProfileUrl } from './fixtures/accountingClient'

const PFA = '11111111-1111-1111-1111-111111111111'

/** Domiciliul fiscal al PFA-ului, din antetul declarațiilor: se completează din Setări. */
test('domiciliul fiscal se completează din Setări', async ({ page }, info) => {
  await page.route('http://localhost:5000/**', route => route.fulfill({ json: [] }))
  await page.route('**/users/refresh-token', route => route.fulfill({ json: { accessToken: 'test', userId: 'staff', role: 'Contabil' } }))
  await page.route('**/users/profile', route => route.fulfill({ json: { firstName: 'Ana', lastName: 'Contabil', role: 'Contabil' } }))
  await mockAccountingClient(page, { pfaId: PFA, userId: 'client', name: 'Ion Popescu PFA', email: 'ion@example.test', period: '2026-11' })

  const settings = {
    pfaId: PFA, realSystem: true, vatPayer: false,
    art317: { enabled: false, activationDate: null, vatCode: null }, platforms: ['BOLT'], vehicleDeductibility: '50_PERCENT',
    cash: { status: 'NOT_REQUIRED_CURRENT_CONFIGURATION', cashRequested: false, cashEnabled: false, activationDate: null, verifiedBy: null, evidenceFile: null },
    history: [],
    categoryDeductibility: [],
    address: { street: null, number: null, city: null, county: null },
  }
  const writes: Record<string, unknown>[] = []
  await page.route(`**/accounting/pfas/${PFA}/settings`, route => route.fulfill({ json: settings }))
  await page.route(`**/accounting/pfas/${PFA}/address`, route => {
    const body = route.request().postDataJSON()
    writes.push(body)
    settings.address = body
    return route.fulfill({ json: settings })
  })

  await page.goto(clientProfileUrl(PFA, 'setari'))
  const section = page.getByTestId('pfa-address')
  await expect(section).toContainText('Necompletat')

  await section.getByRole('button', { name: 'Modifică' }).click()
  const dialog = page.getByRole('dialog')
  const save = dialog.getByRole('button', { name: 'Salvează' })
  await expect(save).toBeDisabled()
  await dialog.getByRole('textbox', { name: 'Stradă' }).fill('Str. Florilor')
  await dialog.getByRole('textbox', { name: 'Număr' }).fill('12')
  await dialog.getByRole('textbox', { name: 'Localitate' }).fill('Cluj-Napoca')
  await dialog.getByRole('textbox', { name: 'Județ' }).fill('Cluj')
  await expect(dialog.getByText(/Observație/)).toHaveCount(0)
  await dialog.screenshot({ path: `test-results/pfa-address-${info.project.name}.png` })
  await save.click()

  await expect.poll(() => writes.length).toBe(1)
  expect(writes[0]).toEqual({ street: 'Str. Florilor', number: '12', city: 'Cluj-Napoca', county: 'Cluj' })
  await expect(section).toContainText('Str. Florilor 12, Cluj-Napoca, jud. Cluj')
})
