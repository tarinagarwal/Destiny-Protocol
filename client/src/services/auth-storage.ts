import { SecureStorage } from '@aparajita/capacitor-secure-storage'

const sessionKey = 'destiny.session.token'

export async function saveSessionToken(token: string) {
  await SecureStorage.setItem(sessionKey, token)
}

export async function getSessionToken() {
  return SecureStorage.getItem(sessionKey)
}

export async function clearSessionToken() {
  await SecureStorage.removeItem(sessionKey)
}
