import { readFile } from 'node:fs/promises'
import AxeBuilder from '@axe-core/playwright'
import { test as base, type Download, expect, type Page } from '@playwright/test'
import { Resvg } from '@resvg/resvg-js'
import { unzipSync } from 'fflate'
import { PNG } from 'pngjs'
import { readBarcodes } from 'zxing-wasm/reader'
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

const input = (page: Page) => page.getByLabel('Írd vagy illeszd be ide')
const good = (page: Page) => page.getByText('Beolvasható', { exact: true })
const tab = (page: Page, name: string) => page.getByRole('tab', { name }).click()
const fold = (page: Page, title: string) =>
  page.locator('summary', { hasText: new RegExp(`^${title}$`) }).click()

async function unfold(page: Page) {
  const button = page.getByRole('button', { name: 'Továbbiak' })
  if (await button.isVisible()) await button.click()
}

async function pickType(page: Page, name: string) {
  await unfold(page)
  await page
    .locator('label.type', { hasText: new RegExp(`^${name.replace(/[()]/g, '.')}$`) })
    .click()
}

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

async function save(page: Page, format = 'PNG') {
  await page.getByLabel('Formátum').selectOption(format)
  return downloaded(page, () => page.getByRole('button', { name: 'Letöltés', exact: true }).click())
}

test('link beírása, letöltése és visszaolvasása', async ({ page }) => {
  await input(page).fill('futozs.hu')
  await expect(good(page)).toBeVisible()
  const { name, file } = await save(page)
  expect(name).toBe('pacni-futozs-hu.png')
  expect(readPng(file)).toBe('https://futozs.hu')
  expect(PNG.sync.read(file).width).toBeGreaterThan(1900)
})

test('a pacni a QR-kóddal együtt nő, és mindig túlér rajta', async ({ page }) => {
  const widths: number[] = []
  for (const length of [5, 200, 1200]) {
    await input(page).fill('a'.repeat(length))
    await expect(page.getByRole('img', { name: /^QR-kód/ })).toBeVisible()
    const { card, ink } = await page.evaluate(() => {
      const rect = (selector: string) => document.querySelector(selector)?.getBoundingClientRect()
      const stage = rect('.blot')
      const polygon = (document.querySelector('.blot') as HTMLElement).style.clipPath
      const points = [...polygon.matchAll(/([\d.]+)% ([\d.]+)%/g)].map(([, x, y]) => [
        (Number(x) / 100) * (stage?.width ?? 0) + (stage?.left ?? 0),
        (Number(y) / 100) * (stage?.height ?? 0) + (stage?.top ?? 0),
      ])
      return { card: rect('.code-card'), ink: points }
    })
    if (!card) throw new Error('nincs kártya')
    widths.push(card.width)
    const inside = ink.filter(
      ([x = 0, y = 0]) => x > card.left && x < card.right && y > card.top && y < card.bottom,
    )
    expect(inside).toEqual([])
  }
  expect(widths[1]).toBeGreaterThan(widths[0] ?? 0)
  expect(widths[2]).toBeGreaterThan(widths[1] ?? 0)
})

test('Wi-Fi: a jelszó alapból nem kerül az előzményekbe', async ({ page }) => {
  await page.getByText('Wi-Fi', { exact: true }).click()
  await page.getByLabel('Wi-Fi neve').fill('Nagyi; háza')
  await page.getByLabel('Jelszó', { exact: true }).fill('rövid')
  await page.getByLabel('Jelszó', { exact: true }).blur()
  await expect(page.getByText('Legalább 8 karakter.')).toBeVisible()
  await page.getByLabel('Jelszó', { exact: true }).fill('almáspite123')
  await expect(good(page)).toBeVisible()
  const { file } = await save(page)
  expect(readPng(file)).toBe(['WIFI:T:WPA;S:Nagyi', '; háza;P:almáspite123;;'].join('\\'))
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('almáspite')

  await page.getByLabel('Mentés az előzményekbe').check()
  await save(page)
  expect(await page.evaluate(() => JSON.stringify(localStorage))).toContain('almáspite')
})

test('stílus, felirat és minden formátum', async ({ page }) => {
  await input(page).fill('Árvíztűrő tükörfúrógép 😎')
  await page.getByRole('button', { name: 'Pöttyös' }).click()
  await fold(page, 'Keret és felirat')
  await page.getByText('Doboz').click()
  await page.getByRole('textbox', { name: 'Felirat' }).fill('<b>Olvass & be</b>')
  await fold(page, 'Logó')
  await page.getByLabel('Betű vagy emoji').fill('P')
  await page.getByRole('button', { name: 'Beillesztés' }).click()
  await expect(good(page)).toBeVisible()

  const svg = await save(page, 'SVG')
  expect(svg.file.toString()).toContain('&lt;b&gt;Olvass &amp; be&lt;/b&gt;')
  expect(readSvg(svg.file)).toBe('Árvíztűrő tükörfúrógép 😎')

  const pdf = await save(page, 'PDF')
  expect(pdf.file.subarray(0, 8).toString()).toBe('%PDF-1.4')
  expect(pdf.file.toString('latin1').match(/DCTDecode/g)).toHaveLength(2)

  const eps = await save(page, 'EPS')
  expect(eps.name).toMatch(/\.eps$/)
  expect(eps.file.toString()).toMatch(/^%!PS-Adobe-3\.0 EPSF-3\.0\n%%BoundingBox: 0 0 142 \d+\n/)

  expect([...(await save(page, 'JPG')).file.subarray(0, 2)]).toEqual([0xff, 0xd8])
})

test('saját stílus mentése és törlése', async ({ page }) => {
  await page.getByRole('button', { name: 'Gyémánt' }).click()
  await page.getByRole('button', { name: 'Stílus mentése' }).click()
  await page.getByRole('button', { name: 'Sima', exact: true }).click()
  await page.reload()
  const own = page.getByRole('button', { name: 'Saját 1', exact: true })
  await own.click()
  await expect(own).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Saját 1: törlés' }).click()
  await expect(own).toHaveCount(0)
})

test('olvashatatlan színből olvashatót csinál', async ({ page }) => {
  await input(page).fill('futozs.hu')
  await fold(page, 'Színek')
  await page.getByLabel('QR-kód', { exact: true }).fill('#ffee00')
  await expect(page.getByText('Sötétebb színnel')).toBeVisible()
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
  await tab(page, 'Előzmények')
  await expect(page.getByRole('listitem')).toHaveCount(2)
  await page.getByRole('button', { name: /^elso\.hu \d/ }).click()
  await expect(input(page)).toHaveValue('elso.hu')
  await tab(page, 'Előzmények')
  await page.getByRole('button', { name: 'elso.hu: törlés' }).click()
  await expect(page.getByRole('listitem')).toHaveCount(1)
  await page.getByRole('button', { name: 'Visszavonás' }).click()
  await expect(page.getByRole('listitem')).toHaveCount(2)
  await page.getByRole('button', { name: 'Összes törlése' }).click()
  await expect(page.getByText('Még nincs letöltött QR-kódod.')).toBeVisible()
})

test('meglévő QR-kód beolvasása képből', async ({ page }) => {
  await input(page).fill('https://bit.ly/valami')
  await expect(page.getByText(/Rövidített link \(Bitly\)/)).toBeVisible()
  await expect(good(page)).toBeVisible()
  const { file } = await save(page)
  await input(page).fill('')
  await tab(page, 'Beolvasás')
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    page.getByRole('button', { name: 'Kép kiválasztása' }).click(),
  ])
  await chooser.setFiles({ name: 'kep.png', mimeType: 'image/png', buffer: file })
  await expect(page.getByLabel('Tartalma')).toHaveValue('https://bit.ly/valami')
  await page.getByRole('button', { name: 'Új QR-kód ebből' }).click()
  await expect(input(page)).toHaveValue('https://bit.ly/valami')
})

test('követés eltávolítása és sima szöveg', async ({ page }) => {
  await input(page).fill('https://pelda.hu/?utm_source=fb&id=1')
  await page.getByRole('button', { name: 'Eltávolítás' }).click()
  await expect(input(page)).toHaveValue('https://pelda.hu/?id=1')
  await input(page).fill('pelda.hu')
  await page.getByLabel('Sima szövegként').check()
  await expect(good(page)).toBeVisible()
  expect(readPng((await save(page)).file)).toBe('pelda.hu')
})

test('túl hosszú szövegnél megmondja, mennyit kell elhagyni', async ({ page }) => {
  await input(page).fill('ő'.repeat(1500))
  await expect(page.getByText('rövidítsd legalább 24 karakterrel')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Letöltés', exact: true })).toBeDisabled()
  await input(page).fill('ő'.repeat(1476))
  await expect(page.getByRole('button', { name: 'Letöltés', exact: true })).toBeEnabled()
})

test('tömeggyártás: lista ZIP-ben, sorszámok A4-es íven', async ({ page }) => {
  await tab(page, 'Tömeggyártás')
  await page.getByLabel('Soronként egy QR-kód').fill('1. asztal;a.hu\n2. asztal;b.hu')
  const zip = await downloaded(page, () =>
    page.getByRole('button', { name: '2 QR-kód letöltése' }).click(),
  )
  const files = unzipSync(new Uint8Array(zip.file))
  expect(Object.keys(files)).toEqual(['pacni-1-asztal.png', 'pacni-2-asztal.png'])
  expect(readPng(Buffer.from(files['pacni-2-asztal.png'] ?? []))).toBe('https://b.hu')

  await page.getByText('Sorszámozás').click()
  await page.getByLabel(/^Tartalom/).fill('pelda.hu/{n}')
  await page.getByLabel('Eddig').fill('40')
  await page.getByLabel('Név a QR-kód alatt').check()
  await page.getByLabel('Formátum').selectOption('A4-es ív (PDF)')
  const sheet = await downloaded(page, () =>
    page.getByRole('button', { name: '40 QR-kód letöltése' }).click(),
  )
  expect(sheet.file.toString('latin1')).toContain('/Count 4 ')
})

test('vonalkód: ellenőrző szám, valódi méret, tömegben is', async ({ page }) => {
  await pickType(page, 'Vonalkód')
  await page.getByLabel('Szám').fill('5901234123458')
  await page.getByLabel('Szám').blur()
  await expect(page.getByText('az utolsó számjegynek 7 kellene lennie')).toBeVisible()
  await page.getByLabel('Szám').fill('590123412345')
  await expect(good(page)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Pöttyös' })).toHaveCount(0)

  const png = PNG.sync.read((await save(page)).file)
  const [found] = await readBarcodes(
    { data: new Uint8ClampedArray(png.data), width: png.width, height: png.height } as ImageData,
    { formats: ['EAN13'] },
  )
  expect(found?.text).toBe('5901234123457')
  expect((await save(page, 'SVG')).file.toString()).toContain('width="37.29mm"')
  const pdf = (await save(page, 'PDF')).file.toString('latin1')
  expect(Number(/MediaBox \[0 0 ([\d.]+)/.exec(pdf)?.[1])).toBeCloseTo((37.29 * 72) / 25.4, 1)

  await tab(page, 'Tömeggyártás')
  await page.getByLabel('Mi készüljön?').selectOption('EAN-13 (bolti termék)')
  await page.getByText('Sorszámozás').click()
  await page.getByLabel(/^Tartalom/).fill('5991234{n}')
  await page.getByLabel('Eddig').fill('3')
  const zip = await downloaded(page, () =>
    page.getByRole('button', { name: '3 vonalkód letöltése' }).click(),
  )
  expect(Object.keys(unzipSync(new Uint8Array(zip.file)))).toHaveLength(3)
})

test('másolás vágólapra', async ({ page }) => {
  await input(page).fill('futozs.hu')
  await expect(good(page)).toBeVisible()
  await page.getByRole('button', { name: 'Másolás' }).click()
  await expect(page.getByText('Kimásolva.')).toBeVisible()
})

test('módosítható QR-kód: létrehozás, átirányítás, módosítás más gépről, törlés', async ({
  page,
  browser,
  baseURL,
}) => {
  await pickType(page, 'Módosítható')
  await page.getByLabel('Link', { exact: true }).fill('example.com/elso')
  await page.getByRole('button', { name: 'QR-kód létrehozása' }).click()
  await expect(good(page)).toBeVisible()
  const link = readPng((await save(page)).file) ?? ''
  expect(link).toMatch(/^https:\/\/qr\.futozs\.hu\/r\/[2-9a-z]{7}$/)
  const path = new URL(link).pathname
  const target = async () => (await page.request.get(path, { maxRedirects: 0 })).headers().location
  expect(await target()).toBe('https://example.com/elso')

  const stored = await page.evaluate(() => localStorage.getItem('pacni:elozmeny:v1') ?? '[]')
  const [entry, ...rest] = JSON.parse(stored)
  expect(rest).toEqual([])
  const { slug, key } = entry.source.values

  const other = await browser.newPage()
  await other.goto(`${baseURL}/#szerkesztes=${slug}.${key}`)
  await other.getByLabel('Ide visz a QR-kód').fill('example.com/masodik')
  await other.getByRole('button', { name: 'Módosítás', exact: true }).click()
  await expect(other.getByText('Módosítva.')).toBeVisible()
  expect(other.url()).not.toContain(key)
  expect(await target()).toBe('https://example.com/masodik')
  await other.close()

  await page.getByRole('button', { name: 'Kikapcsolás' }).click()
  await expect(page.getByText(/^Kikapcsolva/)).toBeVisible()
  expect((await page.request.get(path, { maxRedirects: 0 })).status()).toBe(404)
  await page.getByRole('button', { name: 'Bekapcsolás' }).click()
  await expect(page.getByText('Bekapcsolva.')).toBeVisible()
  expect((await page.request.get(path, { maxRedirects: 0 })).status()).toBe(302)

  page.on('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: 'Törlés', exact: true }).click()
  await expect(page.getByText('Törölve.')).toBeVisible()
  expect((await page.request.get(path, { maxRedirects: 0 })).status()).toBe(404)
})

test('jelszavas üzenet és több link a saját oldalán nyílik meg', async ({ page }) => {
  await pickType(page, 'Jelszavas')
  await page.getByLabel('Titkos üzenet').fill('Kapukód: 1234')
  await page.getByLabel('Jelszó').fill('almáspite')
  await expect(good(page)).toBeVisible()
  const locked = new URL(readPng((await save(page)).file) ?? '')
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('1234')

  await pickType(page, 'Több link')
  await page.getByLabel('Cím').fill('Kovács Cukrászda')
  await page.getByLabel('Linkek, soronként egy').fill('Étlap; pelda.hu/etlap')
  await expect(good(page)).toBeVisible()
  const links = new URL(readPng((await save(page)).file) ?? '')

  await page.goto(locked.pathname + locked.hash)
  await page.getByLabel('Jelszó').fill('rossz')
  await page.getByRole('button', { name: 'Megnyitás' }).click()
  await expect(page.getByText('Hibás jelszó.')).toBeVisible()
  await page.getByLabel('Jelszó').fill('almáspite')
  await page.getByRole('button', { name: 'Megnyitás' }).click()
  await expect(page.getByText('Kapukód: 1234')).toBeVisible()

  await page.goto(links.pathname + links.hash)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Kovács Cukrászda' })).toBeVisible()
  await expect(page.getByRole('link', { name: /Étlap/ })).toHaveAttribute(
    'href',
    'https://pelda.hu/etlap',
  )
})

test('internet nélkül is működik', async ({ page, context }) => {
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload()
  await context.setOffline(true)
  await page.reload()
  await input(page).fill('offline.hu')
  await expect(good(page)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Pöttyös' })).toBeVisible()
})

test('akadálymentes, és nem lóg ki oldalra', async ({ page }) => {
  const check = async () => {
    const { violations } = await new AxeBuilder({ page }).analyze()
    expect(violations.map(({ id, nodes }) => [id, nodes.map((node) => node.html)])).toEqual([])
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    // Negative where a classic scrollbar has its place reserved.
    expect(overflow).toBeLessThanOrEqual(0)
  }
  await input(page).fill('https://bit.ly/a')
  await expect(good(page)).toBeVisible()
  await page.getByRole('button', { name: 'Továbbiak' }).click()
  for (const title of ['Színek', 'Forma', 'Logó', 'Keret és felirat']) {
    await fold(page, title)
    await check()
  }
  await save(page)
  for (const name of ['Tömeggyártás', 'Beolvasás', 'Előzmények']) {
    await tab(page, name)
    await expect(page.getByRole('heading', { level: 2 }).first()).toBeVisible()
    await check()
  }
})

test('minden típus űrlapja megnyílik, és a lista visszacsukható', async ({ page }) => {
  await page.getByRole('button', { name: 'Továbbiak' }).click()
  const types = page.locator('label.type')
  await expect(types).toHaveCount(19)
  for (let index = 1; index < 19; index++) {
    await unfold(page)
    await types.nth(index).click()
    await expect(page.getByText(/^Ide kerül a (QR-|vonal)kód$/)).toBeVisible()
  }
  await unfold(page)
  await page.getByRole('button', { name: 'Kevesebb' }).click()
  await expect(types).toHaveCount(4)
  await expect(types).toHaveText(['URL / bármi', 'Wi-Fi', 'Vonalkód', 'Módosítható'])
  await expect(page.getByRole('button', { name: 'Továbbiak: Fájl' })).toBeVisible()
})

test('sehol nem szerepel a puszta „kód” szó', async ({ page }) => {
  await page.getByRole('button', { name: 'Továbbiak' }).click()
  const bare = /(?<!QR-)(?<![\p{L}])kód/iu
  const types = page.locator('label.type')
  for (let index = 0; index < 19; index++) {
    await unfold(page)
    await types.nth(index).click()
    expect(await page.locator('main').innerText()).not.toMatch(bare)
  }
  for (const name of ['Tömeggyártás', 'Beolvasás', 'Előzmények']) {
    await tab(page, name)
    expect(await page.locator('main').innerText()).not.toMatch(bare)
  }
})
