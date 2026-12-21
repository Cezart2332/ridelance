import { test, expect, type Page, type Route } from '@playwright/test'

import { mockSession } from './fixtures/srlSession'

const API = 'http://localhost:5000'
const ROOT = '/app/dashboard-srl'

/**
 * Dashboardul SRL are meniu pe secțiuni, ca PFA-ul. Testul verifică că fiecare pagină are adresă, că
 * meniul marchează pagina curentă (și când ea e un tab al alteia) și că rutele vechi aterizează unde
 * trebuie.
 */

const SECTIONS = [
  { path: ROOT, label: 'Acasă' },
  { path: `${ROOT}/alerte`, label: 'Alerte și expirări' },
  { path: `${ROOT}/masini`, label: 'Mașini și anunțuri' },
  { path: `${ROOT}/clienti`, label: 'Clienți' },
  { path: `${ROOT}/inchirieri`, label: 'Contracte' },
  { path: `${ROOT}/predari`, label: 'Predări și returnări' },
  { path: `${ROOT}/mentenanta`, label: 'Istoric service' },
  { path: `${ROOT}/financiar/situatie`, label: 'Situație financiară' },
  { path: `${ROOT}/financiar/tranzactii`, label: 'Tranzacții' },
  { path: `${ROOT}/financiar/cont-bancar`, label: 'Tranzacții' },
  { path: `${ROOT}/financiar/scadente`, label: 'Scadențe' },
  { path: `${ROOT}/financiar/facturi`, label: 'Facturi și SPV' },
  { path: `${ROOT}/financiar/spv-efactura`, label: 'Facturi și SPV' },
  { path: `${ROOT}/financiar/cheltuieli`, label: 'Cheltuieli' },
  { path: `${ROOT}/financiar/sold`, label: 'Sold și retrageri' },
  { path: `${ROOT}/financiar/plati-online`, label: 'Plăți online' },
  { path: `${ROOT}/documente-societate`, label: 'Documente' },
  { path: `${ROOT}/documente-masini`, label: 'Documente' },
  { path: `${ROOT}/pagina-firmei`, label: 'Pagina firmei' },
  { path: `${ROOT}/conexiuni`, label: 'Conexiuni' },
  { path: `${ROOT}/servicii`, label: 'Servicii' },
  { path: `${ROOT}/suport`, label: 'Suport' },
  { path: `${ROOT}/profil`, label: 'TUKI GO SRL' },
  { path: `${ROOT}/setari`, label: 'TUKI GO SRL' },
]

/** Butonul „+”: „Adaugă” pe desktop, doar iconița pe telefon. */
async function openQuickActions(page: Page, projectName: string) {
  const trigger =
    projectName === 'mobile'
      ? page.getByRole('button', { name: 'Acțiuni rapide' })
      : page.getByRole('button', { name: 'Adaugă', exact: true })
  await trigger.click()
}

test.describe('navigație SRL', () => {
  test.describe.configure({ timeout: 120_000 })

  test.beforeEach(async ({ page }) => {
    await mockSession(page)
  })

  test('fiecare secțiune are adresă proprie și e marcată în meniu', async ({ page }, testInfo) => {
    // Pe mobil sidebar-ul e sertar închis, deci n-are ce marca fără să-l deschizi mai întâi;
    // acoperirea de acolo e testul separat de mai jos.
    test.skip(testInfo.project.name !== 'desktop', 'sidebar vizibil doar pe desktop')

    for (const section of SECTIONS) {
      // Fără `networkidle`: chatul din Suport ține o conexiune deschisă, iar așteptarea ei
      // făcea testul să depindă de cât de încărcat e serverul de dezvoltare.
      await page.goto(section.path)
      await expect(page, `${section.path} rămâne pe adresa cerută`).toHaveURL(new RegExp(`${section.path}$`))

      // Bara de jos (`.p-tabbar`) e și ea o `nav`, ascunsă pe desktop; numărăm doar sidebar-ul.
      const current = page.locator('.p-side [aria-current="page"]').filter({ visible: true })
      await expect(current, `${section.path} → un singur item activ`).toHaveCount(1)
      await expect(current, `${section.path} → ${section.label}`).toHaveText(new RegExp(section.label))
    }
  })

  test('sidebar-ul e cel comun, cu eticheta și identitatea contului SRL', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'sidebar vizibil doar pe desktop')

    await page.goto(ROOT)

    const nav = page.locator('nav[aria-label="Meniu principal"]')
    await expect(nav).toBeVisible()
    for (const label of ['Flotă', 'Financiar', 'Firmă']) await expect(nav.getByText(label, { exact: true })).toBeVisible()
    await expect(page.locator('.p-side__plan')).toHaveText('SRL')
    await page.getByRole('button', { name: /TUKI GO SRL/ }).click()
    await expect(page.getByRole('menuitem', { name: 'Cont și preferințe' })).toBeVisible()
  })

  test('pe mobil meniul e o pagină deschisă din bara de jos', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile', 'bara de jos există doar pe mobil')

    await page.goto(ROOT)
    await page.locator('.p-tabbar').getByRole('link', { name: 'Meniu' }).click()

    // Nu mai e sertarul cu lista din sidebar: categoriile apar în pagină, cu paginile ca iconițe.
    await expect(page).toHaveURL(new RegExp(`${ROOT}/meniu$`))
    await expect(page.getByRole('region', { name: 'Firmă' })).toBeVisible()
    await expect(page.getByRole('main').getByRole('link', { name: 'Pagina firmei' })).toBeVisible()
  })

  test('antetul arată categoria și pagina', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'pe telefon antetul are doar titlul')

    await page.goto(`${ROOT}/masini`)
    const crumbs = page.getByRole('navigation', { name: 'Unde ești' })
    await expect(crumbs).toContainText('Flotă')
    await expect(crumbs).toContainText('Mașini și anunțuri')
  })

  test('acțiunile rapide SRL: „Publică anunț” arată mașinile nepublicate și cota', async ({ page }, testInfo) => {
    await page.goto(ROOT)
    await openQuickActions(page, testInfo.project.name)

    const menu = page.getByRole('menu', { name: 'Acțiuni rapide' })
    // Factura și cheltuiala n-au încă server: pe contul real nu se oferă.
    await expect(menu.getByRole('menuitem', { name: 'Factură' })).toHaveCount(0)
    await page.screenshot({ path: `test-results/quick-actions-srl-${testInfo.project.name}.png` })

    await menu.getByRole('menuitem', { name: 'Publică anunț' }).click()
    await expect(page).toHaveURL(/masini\?actiune=anunt/)
    await expect(page.getByText(/Alege mașina și apasă „Publică anunțul”/)).toBeVisible()
  })

  test('acțiunile rapide SRL: „Adaugă mașină” deschide formularul', async ({ page }, testInfo) => {
    await page.goto(ROOT)
    await openQuickActions(page, testInfo.project.name)
    await page.getByRole('menuitem', { name: 'Mașină' }).click()
    await expect(page).toHaveURL(new RegExp(`${ROOT}/masini/adauga$`))
  })

  test('eldrive e „În curând” pentru SRL', async ({ page }, testInfo) => {
    await page.goto(`${ROOT}/beneficii`, { waitUntil: 'networkidle' })
    const main = page.getByRole('main')
    await main.getByRole('tab', { name: 'eldrive' }).click()
    await expect(main.getByText('În curând', { exact: true })).toBeVisible()
    await expect(main.getByRole('link', { name: /Scrie pe WhatsApp/ })).toHaveCount(0)
    await page.screenshot({ path: `test-results/srl-beneficii-eldrive-${testInfo.project.name}.png`, fullPage: true })

    // Serverul încă trimite Eldrive; pagina nu-l mai arată.
    const integration = { status: 'disconnected', connectedAtUtc: null, expiresAtUtc: null, lastSyncAtUtc: null, errorMessage: null, available: true, details: [] }
    await page.route(`${API}/connections`, (route: Route) =>
      route.fulfill({ json: [{ ...integration, provider: 'Bank' }, { ...integration, provider: 'Eldrive', available: false }] }))
    await page.goto(`${ROOT}/conexiuni`, { waitUntil: 'networkidle' })
    await expect(main.getByText(/eldrive/i)).toHaveCount(0)
    await expect(main.getByRole('img', { name: /eldrive/i })).toHaveCount(0)
    await page.screenshot({ path: `test-results/srl-conexiuni-${testInfo.project.name}.png`, fullPage: true })
  })

  test('ruta veche /poster redirecționează, păstrând query string-ul', async ({ page }) => {
    await page.goto('/poster')
    await expect(page).toHaveURL(new RegExp(`${ROOT}$`))

    // Sesiunile Stripe create înainte de mutare se întorc cu parametri care trebuie să supraviețuiască.
    await page.goto('/poster?car_paid=1&car_id=abc')
    await expect(page).toHaveURL(/car_paid=1&car_id=abc/)
  })
})
