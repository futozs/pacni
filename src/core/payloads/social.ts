import { FieldError, type PayloadType, required } from './types'

const PLATFORMS: { id: string; label: string; url: string }[] = [
  { id: 'instagram', label: 'Instagram', url: 'https://www.instagram.com/{}' },
  { id: 'facebook', label: 'Facebook', url: 'https://www.facebook.com/{}' },
  { id: 'tiktok', label: 'TikTok', url: 'https://www.tiktok.com/@{}' },
  { id: 'youtube', label: 'YouTube', url: 'https://www.youtube.com/@{}' },
  { id: 'x', label: 'X (Twitter)', url: 'https://x.com/{}' },
  { id: 'linkedin', label: 'LinkedIn', url: 'https://www.linkedin.com/in/{}' },
  { id: 'telegram', label: 'Telegram', url: 'https://t.me/{}' },
  { id: 'snapchat', label: 'Snapchat', url: 'https://www.snapchat.com/add/{}' },
  { id: 'pinterest', label: 'Pinterest', url: 'https://www.pinterest.com/{}' },
  { id: 'twitch', label: 'Twitch', url: 'https://www.twitch.tv/{}' },
  { id: 'github', label: 'GitHub', url: 'https://github.com/{}' },
  { id: 'paypal', label: 'PayPal.Me', url: 'https://paypal.me/{}' },
  { id: 'revolut', label: 'Revolut', url: 'https://revolut.me/{}' },
]

export const social: PayloadType = {
  id: 'social',
  label: 'Közösségi',
  fields: [
    {
      name: 'platform',
      label: 'Oldal',
      type: 'select',
      initial: 'instagram',
      options: PLATFORMS.map(({ id, label }) => ({ value: id, label })),
    },
    { name: 'user', label: 'Felhasználónév', placeholder: 'pelda.anna', required: true },
  ],
  build(values) {
    const platform = PLATFORMS.find(({ id }) => id === (values.platform || 'instagram'))
    const user = required(values, 'user', 'Írd be a felhasználónevet.').replace(/^@/, '')
    if (!platform || /[\s/?#]/.test(user)) {
      throw new FieldError('user', 'Csak a felhasználónevet írd be, link nélkül.')
    }
    return platform.url.replace('{}', encodeURIComponent(user))
  },
  name: (values) => values.user || 'Közösségi profil',
}
