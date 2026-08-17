import { GoogleSignIn } from '@capawesome/capacitor-google-sign-in'
import { Capacitor } from '@capacitor/core'

const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined
let initialization: Promise<void> | null = null

function initializeGoogle() {
  if (!clientId) throw new Error('Google sign-in is not configured yet.')
  initialization ??= GoogleSignIn.initialize({
    clientId,
    redirectUrl: window.location.origin,
  })
  return initialization
}

export async function signInWithGoogle() {
  await initializeGoogle()
  return GoogleSignIn.signIn()
}

export async function completeGoogleRedirect() {
  if (Capacitor.isNativePlatform() || !new URLSearchParams(window.location.search).has('code')) {
    return null
  }

  await initializeGoogle()
  const result = await GoogleSignIn.handleRedirectCallback()
  window.history.replaceState({}, document.title, window.location.pathname)
  return result
}

export async function signOutFromGoogle() {
  if (!clientId) return
  await initializeGoogle()
  await GoogleSignIn.signOut()
}
