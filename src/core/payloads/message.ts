import { normalizePhone } from '../text'
import { FieldError, type PayloadType, required } from './types'

function phone(values: Record<string, string>, field = 'phone'): string {
  const number = normalizePhone(required(values, field, 'Írd be a telefonszámot.'))
  if (number.replace('+', '').length < 3) throw new FieldError(field, 'Ez túl rövid telefonszám.')
  return number
}

const query = (parts: Record<string, string | undefined>) => {
  const filled = Object.entries(parts).filter(([, value]) => value?.trim())
  return filled.length
    ? `?${filled.map(([key, value]) => `${key}=${encodeURIComponent(value ?? '')}`).join('&')}`
    : ''
}

export const call: PayloadType = {
  id: 'call',
  label: 'Hívás',
  fields: [
    {
      name: 'phone',
      label: 'Telefonszám',
      type: 'tel',
      placeholder: '06 30 123 4567',
      required: true,
    },
  ],
  build: (values) => `tel:${phone(values)}`,
  name: (values) => values.phone || 'Telefonszám',
}

export const sms: PayloadType = {
  id: 'sms',
  label: 'SMS',
  fields: [
    {
      name: 'phone',
      label: 'Telefonszám',
      type: 'tel',
      placeholder: '06 30 123 4567',
      required: true,
    },
    { name: 'text', label: 'Üzenet', type: 'textarea', optional: true },
  ],
  build: (values) => `SMSTO:${phone(values)}:${values.text?.trim() ?? ''}`,
  name: (values) => `SMS: ${values.phone ?? ''}`,
}

export const email: PayloadType = {
  id: 'email',
  label: 'Email',
  fields: [
    {
      name: 'to',
      label: 'Címzett',
      type: 'email',
      placeholder: 'anna@pelda.hu',
      required: true,
    },
    { name: 'subject', label: 'Tárgy', optional: true },
    { name: 'body', label: 'Üzenet', type: 'textarea', optional: true },
  ],
  build(values) {
    const to = required(values, 'to', 'Írd be az email címet.')
    if (!/^[^\s@?&]+@[^\s@?&]+\.[^\s@?&]+$/.test(to)) {
      throw new FieldError('to', 'Ez nem teljes email cím.')
    }
    return `mailto:${to}${query({ subject: values.subject, body: values.body?.replace(/\r?\n/g, '\r\n') })}`
  },
  name: (values) => `Email: ${values.to ?? ''}`,
}

export const whatsapp: PayloadType = {
  id: 'whatsapp',
  label: 'WhatsApp',
  fields: [
    {
      name: 'phone',
      label: 'Telefonszám',
      type: 'tel',
      placeholder: '06 30 123 4567',
      required: true,
    },
    { name: 'text', label: 'Üzenet', type: 'textarea', optional: true },
  ],
  build(values) {
    const number = phone(values)
    if (!number.startsWith('+')) {
      throw new FieldError('phone', 'Kezdd +36-tal vagy 06-tal.')
    }
    return `https://wa.me/${number.slice(1)}${query({ text: values.text })}`
  },
  name: (values) => `WhatsApp: ${values.phone ?? ''}`,
}
