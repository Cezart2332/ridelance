import { expect, test, type Page } from '@playwright/test'

/**
 * Căsuțele codului de confirmare și vizualizarea documentelor, pe telefon și pe desktop.
 *
 * - Căsuțele aveau lățimea naturală a unui `input` (vreo 20 de caractere): pe telefon ieșeau de câte
 *   366 px fiecare, iar codul completat automat din SMS păstra doar ultima cifră.
 * - O poză de bon se deschidea mărită, tăiată jos și fără derulare; pe telefon, PDF-ul din `<iframe>`
 *   nu se putea derula.
 */

const CODE = '482915'

async function openConfirmEmail(page: Page) {
  // Din înregistrare, adresa și telefonul vin în starea navigării. Se pun înainte să pornească
  // aplicația: fără ele, pagina cere profilul (inexistent în test) și pleacă la login.
  await page.addInitScript(() => {
    if (window.location.pathname === '/confirmare-email' && !window.history.state?.usr) {
      window.history.replaceState({ usr: { email: 'test@example.test', phone: '+40700000000' }, key: 'e2e', idx: 0 }, '', '/confirmare-email')
    }
  })
  await page.goto('/confirmare-email')
  await expect(page.locator('.a-code input')).toHaveCount(6)
}

test.describe('Codul de confirmare', () => {
  test('cele șase căsuțe încap pe ecran', async ({ page }) => {
    await openConfirmEmail(page)
    const boxes = await page.locator('.a-code .a-control').evaluateAll((elements) => elements.map((element) => element.getBoundingClientRect().width))
    for (const width of boxes) expect(width).toBeLessThanOrEqual(56)
    const row = await page.locator('.a-code').evaluate((element) => ({ scroll: element.scrollWidth, client: element.clientWidth }))
    expect(row.scroll).toBeLessThanOrEqual(row.client)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  })

  test('codul completat automat în prima căsuță le umple pe toate', async ({ page }) => {
    await openConfirmEmail(page)
    await page.locator('.a-code input').first().fill(CODE)
    const values = await page.locator('.a-code input').evaluateAll((inputs) => inputs.map((input) => (input as HTMLInputElement).value).join(''))
    expect(values).toBe(CODE)
  })

  test('tastat cifră cu cifră, cursorul merge singur mai departe', async ({ page }) => {
    await openConfirmEmail(page)
    await page.locator('.a-code input').first().click()
    await page.keyboard.type(CODE)
    const values = await page.locator('.a-code input').evaluateAll((inputs) => inputs.map((input) => (input as HTMLInputElement).value).join(''))
    expect(values).toBe(CODE)
  })
})

/** O poză de bon: mult mai înaltă decât lată. */
const RECEIPT_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="2400"><rect width="600" height="2400" fill="#fff"/>${Array.from(
  { length: 40 },
  (_, index) => `<text x="20" y="${60 + index * 58}" font-size="40" font-family="monospace">LUKOIL rand ${index + 1}</text>`,
).join('')}</svg>`

/** Un PDF minim, cu două pagini de text. */
function pdf(pages: number): Buffer {
  const objects: string[] = ['<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>', '']
  const kids: number[] = []
  for (let page = 0; page < pages; page++) {
    let text = 'BT /F1 12 Tf '
    for (let line = 0; line < 40; line++) text += `1 0 0 1 40 ${800 - line * 18} Tm (Pagina ${page + 1} rand ${line + 1}) Tj `
    text += 'ET'
    objects.push(`<< /Length ${text.length} >>\nstream\n${text}\nendstream`)
    const content = objects.length
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 1 0 R >> >> /Contents ${content} 0 R >>`)
    kids.push(objects.length)
  }
  objects[1] = `<< /Type /Pages /Kids [${kids.map((kid) => `${kid} 0 R`).join(' ')}] /Count ${kids.length} >>`
  objects.push('<< /Type /Catalog /Pages 2 0 R >>')
  let out = '%PDF-1.4\n'
  const offsets: number[] = []
  objects.forEach((object, index) => {
    offsets.push(out.length)
    out += `${index + 1} 0 obj\n${object}\nendobj\n`
  })
  const xref = out.length
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('')}`
  out += `trailer\n<< /Size ${objects.length + 1} /Root ${objects.length} 0 R >>\nstartxref\n${xref}\n%%EOF`
  return Buffer.from(out, 'latin1')
}

async function openDocument(page: Page, id: string, fileName: string) {
  await page.goto('/confirmare-email')
  await page.evaluate(
    async ([documentId, name]) => {
      const bus = await import('/src/components/common/documentViewerBus.ts')
      bus.openDocument(documentId, name)
    },
    [id, fileName],
  )
}

test.describe('Vizualizarea documentelor', () => {
  test('poza bonului pornește întreagă pe ecran, iar mărită se derulează', async ({ page }) => {
    await page.route('**/documents/bon/download', (route) => route.fulfill({ contentType: 'image/svg+xml', body: RECEIPT_SVG }))
    await openDocument(page, 'bon', 'bon.jpg')

    const scroll = page.locator('.p-docview__scroll')
    const image = scroll.locator('img')
    await expect(image).toBeVisible()
    const fit = await scroll.evaluate((element) => {
      const box = element.getBoundingClientRect()
      const img = element.querySelector('img')!.getBoundingClientRect()
      return { inside: img.top >= box.top - 1 && img.bottom <= box.bottom + 1 && img.left >= box.left - 1 && img.right <= box.right + 1, scrolls: element.scrollHeight > element.clientHeight + 1 }
    })
    expect(fit).toEqual({ inside: true, scrolls: false })

    await page.getByRole('button', { name: 'Mărește' }).click()
    await page.getByRole('button', { name: 'Mărește' }).click()
    const zoomed = await scroll.evaluate((element) => {
      element.scrollTop = 400
      return { scrolls: element.scrollHeight > element.clientHeight, top: element.scrollTop }
    })
    expect(zoomed.scrolls).toBe(true)
    expect(zoomed.top).toBeGreaterThan(0)

    await page.getByRole('button', { name: 'Micșorează' }).click()
    await page.getByRole('button', { name: 'Micșorează' }).click()
    await expect(image).toHaveClass(/is-fit/)
  })

  test('PDF-ul: pe telefon pagini desenate și derulabile, pe desktop vizualizatorul browserului', async ({ page }, testInfo) => {
    await page.route('**/documents/factura/download', (route) => route.fulfill({ contentType: 'application/pdf', body: pdf(2) }))
    await openDocument(page, 'factura', 'factura.pdf')

    if (testInfo.project.name === 'mobile') {
      await expect(page.locator('.p-docview__page')).toHaveCount(2, { timeout: 15_000 })
      await expect(page.locator('.p-docview iframe')).toHaveCount(0)
      const pages = await page.locator('.p-docview__scroll').evaluate((element) => ({
        scrolls: element.scrollHeight > element.clientHeight,
        fits: element.querySelector('.p-docview__page')!.getBoundingClientRect().width <= element.clientWidth,
      }))
      expect(pages).toEqual({ scrolls: true, fits: true })
    } else {
      await expect(page.locator('.p-docview iframe')).toHaveCount(1)
    }
  })
})
