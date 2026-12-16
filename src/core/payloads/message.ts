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
  label: 'Telefonhívás',
  title: 'Telefonhívás',
  effect: 'Beolvasás után egy koppintással hívható a szám.',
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
  title: 'SMS',
  effect: 'Beolvasás után egy megírt SMS nyílik meg, csak el kell küldeni.',
  fields: [
    {
      name: 'phone',
      label: 'Kinek?',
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
  title: 'Email',
  effect: 'Beolvasás után egy megírt levél nyílik meg, csak el kell küldeni.',
  fields: [
    {
      name: 'to',
      label: 'Kinek?',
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
  title: 'WhatsApp',
  effect: 'Beolvasás után megnyílik a WhatsApp-beszélgetés veled.',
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
      throw new FieldError('phone', 'Írd elé az országkódot, például +36.')
    }
    return `https://wa.me/${number.slice(1)}${query({ text: values.text })}`
  },
  name: (values) => `WhatsApp: ${values.phone ?? ''}`,
}
