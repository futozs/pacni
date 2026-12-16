import { writeFileSync } from 'node:fs'
import { Resvg } from '@resvg/resvg-js'
import { blotPolygon } from '../src/core/blot'

const INK = '#17245c'
const points = blotPolygon('p4')
  .slice('polygon('.length, -1)
  .split(',')
  .map((point) =>
    point
      .split(' ')
      .map((value) => (Number.parseFloat(value) * 5.12).toFixed(1))
      .join(','),
  )
  .join(' ')

const eye =
  '<rect x="160" y="160" width="192" height="192" rx="54" fill="none" stroke="#fff" stroke-width="32"/><circle cx="256" cy="256" r="42" fill="#fff"/>'
const open = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">'
const svg = `${open}<polygon points="${points}" fill="${INK}"/>${eye}</svg>`
const filled = `${open}<path fill="${INK}" d="M0 0h512v512H0z"/>${eye}</svg>`

writeFileSync('public/icon.svg', svg)
for (const size of [192, 512]) {
  const image = new Resvg(filled, { fitTo: { mode: 'width', value: size } }).render()
  writeFileSync(`public/icon-${size}.png`, image.asPng())
}
