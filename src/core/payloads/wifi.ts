import { singleLine } from '../text'
import { FieldError, type PayloadType, required } from './types'

const escapeWifi = (text: string) => text.replace(/([\\;,:"])/g, '\\$1')

export const wifi: PayloadType = {
  id: 'wifi',
  label: 'Wi-Fi',
  sensitive: true,
  fields: [
    {
      name: 'ssid',
      label: 'Wi-Fi neve',
      placeholder: 'Otthon',
      required: true,
    },
    { name: 'password', label: 'Jelszó', placeholder: 'Wi-Fi jelszó' },
    {
      name: 'security',
      label: 'Titkosítás',
      type: 'select',
      initial: 'WPA',
      options: [
        { value: 'WPA', label: 'WPA / WPA2 / WPA3' },
        { value: 'WEP', label: 'WEP' },
        { value: 'nopass', label: 'Nincs jelszó' },
      ],
    },
    { name: 'hidden', label: 'Rejtett hálózat', type: 'checkbox' },
  ],
  build(values) {
    const ssid = values.ssid ?? ''
    if (!ssid.trim()) throw new FieldError('ssid', 'Írd be a Wi-Fi nevét.')
    const security = values.security || 'WPA'
    const hidden = values.hidden === 'true' ? 'H:true;' : ''
    if (security === 'nopass') return `WIFI:T:nopass;S:${escapeWifi(ssid)};${hidden};`
    const password = values.password ?? ''
    if (!password) throw new FieldError('password', 'Írd be a jelszót.')
    if (security === 'WPA' && password.length < 8) {
      throw new FieldError('password', 'Legalább 8 karakter.')
    }
    return `WIFI:T:${security};S:${escapeWifi(ssid)};P:${escapeWifi(password)};${hidden};`
  },
  name: (values) => `Wi-Fi: ${singleLine(values.ssid ?? '')}`,
}

export const twoFactor: PayloadType = {
  id: 'twoFactor',
  label: '2FA',
  sensitive: true,
  fields: [
    { name: 'issuer', label: 'Szolgáltatás', placeholder: 'GitHub', required: true },
    { name: 'account', label: 'Felhasználónév', placeholder: 'anna@pelda.hu', required: true },
    { name: 'secret', label: 'Titkos kulcs', placeholder: 'JBSW Y3DP EHPK 3PXP', required: true },
  ],
  build(values) {
    const issuer = required(values, 'issuer', 'Írd be a szolgáltatás nevét.')
    const account = required(values, 'account', 'Írd be a felhasználónevedet.')
    const secret = required(values, 'secret', 'Írd be a titkos kulcsot.')
      .replace(/[\s-]/g, '')
      .toUpperCase()
    if (!/^[A-Z2-7]+=*$/.test(secret)) {
      throw new FieldError('secret', 'A kulcsban csak betűk és a 2–7 számok lehetnek.')
    }
    const label = `${encodeURIComponent(issuer)}:${encodeURIComponent(account)}`
    return `otpauth://totp/${label}?secret=${secret.replace(/=+$/, '')}&issuer=${encodeURIComponent(issuer)}`
  },
  name: (values) => `2FA: ${values.issuer ?? ''}`,
}
