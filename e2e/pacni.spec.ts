import { readFile } from 'node:fs/promises'
import AxeBuilder from '@axe-core/playwright'
import { test as base, type Download, expect, type Page } from '@playwright/test'
import { Resvg } from '@resvg/resvg-js'
import { unzipSync } from 'fflate'
import { PNG } from 'pngjs'
import { onWhite, readText } from '../src/core/verify'

const test = base.extend<{ guarded: undefined }>({
  guarded: [
    async ({ page, baseURL }, use) => {
      const problems: string[] = []
      page.on('console', (message) => {
        // WebKit logs this by itself while the offline test has the network switched off.
        if (message.text().startsWith('Failed to preconnect')) return
        if (message.type() === 'error') problems.push(message.text())
      })
      page.on('pageerror', (error) => problems.push(String(error)))
      page.on('request', (request) => {
        const url = request.url()
        if (!url.startsWith(baseURL ?? '') && !/^(data|blob):/.test(url)) {
          problems.push(`external request: ${url}`)
        }
      })
      await page.goto('/')
      await use(undefined)
      expect(problems).toEqual([])
    },
    { auto: true },
  ],
})

const input = (page: Page) => page.getByLabel('Mi legyen a kódban?')
const good = (page: Page) => page.getByText('Kipróbáltuk, be lehet olvasni.')

function readPng(file: Buffer): string | null {
  const { data, width, height } = PNG.sync.read(file)
  return readText(onWhite({ data: new Uint8ClampedArray(data), width, height }))
}

const readSvg = (file: Buffer) => readPng(Buffer.from(new Resvg(file).render().asPng()))

async function downloaded(page: Page, click: () => Promise<void>) {
  const [download] = await Promise.all([page.waitForEvent('download'), click()])
  return { name: download.suggestedFilename(), file: await contents(download) }
}

const contents = async (download: Download) => readFile(await download.path())

const save = (page: Page) =>
  downloaded(page, () => page.getByRole('button', { name: 'Letöltés', exact: true }).click())

test('link beírása, letöltése és visszaolvasása', async ({ page }) => {
  await input(page).fill('futozs.hu')
  await expect(page.getByText('Ez egy link.')).toBeVisible()
  await expect(good(page)).toBeVisible()
  const { name, file } = await save(page)
  expect(name).toBe('pacni-futozs-hu.png')
  expect(readPng(file)).toBe('https://futozs.hu')
  expect(PNG.sync.read(file).width).toBeGreaterThan(1900)
})

test('Wi-Fi kód, a jelszó alapból nem kerül az előzményekbe', async ({ page }) => {
  await page.getByText('Wi-Fi', { exact: true }).click()
  await page.getByLabel('A Wi-Fi neve').fill('Nagyi; háza')
  await page.getByLabel('Jelszó', { exact: true }).fill('rövid')
  await page.getByLabel('Jelszó', { exact: true }).blur()
  await expect(page.getByText('A Wi-Fi jelszó legalább 8 karakter.')).toBeVisible()
  await page.getByLabel('Jelszó', { exact: true }).fill('almáspite123')
  await expect(good(page)).toBeVisible()
  const { file } = await save(page)
  expect(readPng(file)).toBe(['WIFI:T:WPA;S:Nagyi', '; háza;P:almáspite123;;'].join('\\'))
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('almáspite')

  await page.getByLabel(/Ezt is jegyezd meg/).check()
  await save(page)
  expect(await page.evaluate(() => JSON.stringify(localStorage))).toContain('almáspite')
})

test('stílus, felirat, SVG, PDF és JPG', async ({ page }) => {
  await input(page).fill('Árvíztűrő tükörfúrógép 😎')
  await page.getByText('Legyen szebb').click()
  await page.getByRole('button', { name: 'Pöttyös' }).click()
  await page.getByText('Keret felirattal').click()
  await page.getByRole('textbox', { name: 'Felirat' }).fill('<b>Olvass & be</b>')
  await page.getByLabel('vagy pár betű, emoji').fill('P')
  await page.getByRole('button', { name: 'Ez legyen középen' }).click()
  await expect(good(page)).toBeVisible()
  await page.getByText('Más formátum vagy méret').click()

  const svg = await downloaded(page, () => page.getByRole('button', { name: /^SVG/ }).click())
  expect(svg.file.toString()).toContain('&lt;b&gt;Olvass &amp; be&lt;/b&gt;')
  expect(readSvg(svg.file)).toBe('Árvíztűrő tükörfúrógép 😎')

  const pdf = await downloaded(page, () => page.getByRole('button', { name: /^PDF/ }).click())
  expect(pdf.file.subarray(0, 8).toString()).toBe('%PDF-1.4')
  expect(pdf.file.toString('latin1').match(/DCTDecode/g)).toHaveLength(2)

  const jpg = await downloaded(page, () => page.getByRole('button', { name: /^JPG/ }).click())
  expect([...jpg.file.subarray(0, 2)]).toEqual([0xff, 0xd8])
})

test('olvashatatlan színből olvashatót csinál', async ({ page }) => {
  await input(page).fill('futozs.hu')
  await page.getByText('Legyen szebb').click()
  await page.getByLabel('A kód színe').fill('#ffee00')
  await expect(page.getByText('A színt sötétebbre vettük')).toBeVisible()
  expect(readPng((await save(page)).file)).toBe('https://futozs.hu')
})

test('előzmények: megnyitás, törlés, visszavonás, újratöltés', async ({ page }) => {
  await input(page).fill('elso.hu')
  await expect(good(page)).toBeVisible()
  await save(page)
  await input(page).fill('masodik.hu')
  await expect(good(page)).toBeVisible()
  await save(page)
  await page.reload()
  await page.getByText('Korábbi kódjaid').click()
  await expect(page.getByRole('listitem')).toHaveCount(2)
  await page.getByRole('button', { name: /^elso\.hu \d/ }).click()
  await expect(input(page)).toHaveValue('elso.hu')
  await page.getByRole('button', { name: 'elso.hu: törlés' }).click()
  await expect(page.getByRole('listitem')).toHaveCount(1)
  await page.getByRole('button', { name: 'Mégse töröld' }).click()
  await expect(page.getByRole('listitem')).toHaveCount(2)
  await page.getByRole('button', { name: 'Mindent törlök' }).click()
  await expect(page.getByText('Még nincs itt semmi.')).toBeVisible()
})

test('kész kód kiolvasása képből', async ({ page }) => {
  await input(page).fill('https://bit.ly/valami')
  await expect(page.getByText(/Bitly szolgáltatón keresztül/)).toBeVisible()
  await expect(good(page)).toBeVisible()
  const { file } = await save(page)
  await input(page).fill('')
  await page.getByText('Mi van egy kész kódban?').click()
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    page.getByRole('button', { name: 'Kép kiválasztása' }).click(),
  ])
  await chooser.setFiles({ name: 'kod.png', mimeType: 'image/png', buffer: file })
  await expect(input(page)).toHaveValue('https://bit.ly/valami')
})

test('követőkód levágása és sima szöveg', async ({ page }) => {
  await input(page).fill('https://pelda.hu/?utm_source=fb&id=1')
  await page.getByRole('button', { name: 'Követőkód levágása' }).click()
  await expect(input(page)).toHaveValue('https://pelda.hu/?id=1')
  await input(page).fill('pelda.hu')
  await page.getByRole('button', { name: 'Inkább sima szövegként' }).click()
  await expect(good(page)).toBeVisible()
  expect(readPng((await save(page)).file)).toBe('pelda.hu')
})

test('túl hosszú szövegnél megmondja, mennyit kell elhagyni', async ({ page }) => {
  await input(page).fill('ő'.repeat(1500))
  await expect(page.getByText('Hagyj el belőle legalább 24 betűt')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Letöltés', exact: true })).toBeDisabled()
  await input(page).fill('ő'.repeat(1476))
  await expect(page.getByRole('button', { name: 'Letöltés', exact: true })).toBeEnabled()
})

test('egyszerre sok kód ZIP-ben', async ({ page }) => {
  await page.getByText('Egyszerre sok kód').click()
  await page.getByLabel('Adatok soronként').fill('1. asztal;a.hu\n2. asztal;b.hu')
  const { file } = await downloaded(page, () =>
    page.getByRole('button', { name: '2 kód letöltése' }).click(),
  )
  const files = unzipSync(new Uint8Array(file))
  expect(Object.keys(files)).toEqual(['pacni-1-asztal.png', 'pacni-2-asztal.png'])
  expect(readPng(Buffer.from(files['pacni-2-asztal.png'] ?? []))).toBe('https://b.hu')
})

test('másolás vágólapra', async ({ page }) => {
  await input(page).fill('futozs.hu')
  await expect(good(page)).toBeVisible()
  await page.getByRole('button', { name: 'Másolás' }).click()
  await expect(page.getByText('Kimásolva.')).toBeVisible()
})

test('internet nélkül is működik', async ({ page, context }) => {
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload()
  await context.setOffline(true)
  await page.reload()
  await input(page).fill('offline.hu')
  await expect(good(page)).toBeVisible()
  await page.getByText('Legyen szebb').click()
  await expect(page.getByRole('button', { name: 'Pöttyös' })).toBeVisible()
})

test('akadálymentes, és nem lóg ki oldalra', async ({ page }) => {
  await input(page).fill('https://bit.ly/a')
  for (const title of ['Legyen szebb', 'Korábbi kódjaid', 'Mi van egy kész', 'Egyszerre sok']) {
    await page.getByText(title).click()
  }
  await expect(page.getByRole('button', { name: 'Pöttyös' })).toBeVisible()
  await expect(good(page)).toBeVisible()
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map(({ id, nodes }) => [id, nodes.map((node) => node.html)])).toEqual([])
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(overflow).toBe(0)
})

test('minden fajta űrlapja megnyílik', async ({ page }) => {
  await page.getByRole('button', { name: 'Több fajta' }).click()
  const names = await page
    .locator('input[name=tipus]')
    .evaluateAll((radios) => radios.map((radio) => radio.parentElement?.textContent ?? ''))
  expect(names).toHaveLength(13)
  for (const name of names.slice(1)) {
    await page.locator('label.chip', { hasText: name }).first().click()
    await expect(page.getByText('Ide kerül a kódod')).toBeVisible()
  }
})
