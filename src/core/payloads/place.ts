import { FieldError, type PayloadType, required } from './types'

const COORDINATES = /^\s*(-?\d{1,2}(?:[.]\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:[.]\d+)?)\s*$/

export function parseCoordinates(text: string): [string, string] | null {
  const match = COORDINATES.exec(text)
  if (!match?.[1] || !match[2]) return null
  if (Math.abs(Number(match[1])) > 90 || Math.abs(Number(match[2])) > 180) return null
  return [match[1], match[2]]
}

export const place: PayloadType = {
  id: 'place',
  label: 'Hely',
  title: 'Hely a térképen',
  effect: 'Beolvasás után megnyílik a hely a térképen.',
  fields: [
    {
      name: 'where',
      label: 'Cím vagy koordináta',
      placeholder: 'Budapest, Hősök tere',
      required: true,
      help: 'Koordináta is jó, például 47.5149, 19.0779.',
    },
  ],
  build(values) {
    const where = required(values, 'where', 'Írd be a címet vagy a koordinátát.')
    const coordinates = parseCoordinates(where)
    const query = coordinates ? coordinates.join(',') : where
    if (query.length < 2) throw new FieldError('where', 'Ez túl rövid cím.')
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`
  },
  name: (values) => values.where || 'Hely',
}
