import { App as CapacitorApp } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { CheckCircle2, Download, ShieldCheck } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { AppLoading } from '@/components/app-loading'
import { AuthScreen, type AuthMode } from '@/components/auth-screen'
import { ConsentScreen } from '@/components/consent-screen'
import { DestinyMark } from '@/components/destiny-mark'
import { OnboardingGate } from '@/components/onboarding-gate'
import { OtpScreen } from '@/components/otp-screen'
import { PanVerificationScreen } from '@/components/pan-verification-screen'
import { VerifiedScreen } from '@/components/verified-screen'
import { WelcomeScreen } from '@/components/welcome-screen'
import { Button } from '@/components/ui/button'
import { ApiError, authApi, onboardingApi, type AuthUser, type SessionResponse } from '@/services/api'
import { clearSessionToken, getSessionToken, saveSessionToken } from '@/services/auth-storage'
import { completeGoogleRedirect, signInWithGoogle, signOutFromGoogle } from '@/services/google-auth'
import {
  AppUpdaterNative,
  findAvailableUpdate,
  type AvailableUpdate,
  type DownloadProgress,
} from '@/services/appUpdater'

type Screen = 'booting' | 'auth' | 'otp' | 'welcome' | 'consent' | 'digilocker' | 'verified' | 'pan' | 'app'
type UpdatePhase = 'available' | 'downloading' | 'permission' | 'installing' | 'error'

function messageFrom(error: unknown) {
  if (error instanceof Error) return error.message
  return 'Something went wrong. Please try again.'
}

function screenForUser(user: AuthUser): Screen {
  if (user.kycStatus === 'verified' && user.panStatus === 'verified') return 'app'
  if (user.verifiedIdentity) return 'pan'
  return user.consent ? 'digilocker' : 'welcome'
}

function App() {
  const [screen, setScreen] = useState<Screen>('booting')
  const [user, setUser] = useState<AuthUser | null>(null)
  const [sessionToken, setSessionToken] = useState<string | null>(null)
  const [verificationEmail, setVerificationEmail] = useState('')
  const [verificationPurpose, setVerificationPurpose] = useState<'verify_email' | 'login'>('verify_email')
  const [loginChallengeId, setLoginChallengeId] = useState('')
  const [developmentCode, setDevelopmentCode] = useState<string | undefined>()
  const [busy, setBusy] = useState(false)
  const [authError, setAuthError] = useState('')

  const [availableUpdate, setAvailableUpdate] = useState<AvailableUpdate | null>(null)
  const [downloadProgress, setDownloadProgress] = useState<DownloadProgress | null>(null)
  const [updateError, setUpdateError] = useState('')
  const [updatePhase, setUpdatePhase] = useState<UpdatePhase>('available')
  const phaseRef = useRef<UpdatePhase>('available')
  const dismissedVersionRef = useRef<string | null>(null)

  const routeSession = useCallback(async (session: SessionResponse) => {
    await saveSessionToken(session.token)
    setSessionToken(session.token)
    setUser(session.user)
    setAuthError('')
    setScreen(screenForUser(session.user))
  }, [])

  useEffect(() => {
    let active = true

    const bootstrap = async () => {
      try {
        const googleResult = await completeGoogleRedirect()
        if (googleResult?.idToken) {
          const session = await authApi.google(googleResult.idToken)
          if (active) await routeSession(session)
          return
        }

        const token = await getSessionToken()
        if (!token) {
          if (active) setScreen('auth')
          return
        }

        const { user: restoredUser } = await authApi.me(token)
        if (!active) return
        setSessionToken(token)
        setUser(restoredUser)
        setScreen(screenForUser(restoredUser))
      } catch (error) {
        console.warn('Session restore failed', error)
        await clearSessionToken().catch(() => undefined)
        if (active) setScreen('auth')
      }
    }

    void bootstrap()
    return () => { active = false }
  }, [routeSession])

  const handleCredentials = async (
    mode: AuthMode,
    values: { displayName: string; email: string; password: string },
  ) => {
    setBusy(true)
    setAuthError('')
    try {
      if (mode === 'signup') {
        const result = await authApi.register(values)
        setVerificationEmail(result.email)
        setVerificationPurpose('verify_email')
        setDevelopmentCode(result.debugCode)
        setScreen('otp')
      } else {
        const result = await authApi.login({ email: values.email, password: values.password })
        if (!result.challengeId) throw new Error('The server did not create a sign-in challenge.')
        setVerificationEmail(result.email)
        setVerificationPurpose('login')
        setLoginChallengeId(result.challengeId)
        setDevelopmentCode(result.debugCode)
        setScreen('otp')
      }
    } catch (error) {
      if (error instanceof ApiError && error.code === 'EMAIL_NOT_VERIFIED') {
        setVerificationEmail(String(error.details.email ?? values.email))
        setVerificationPurpose('verify_email')
        setLoginChallengeId('')
        setDevelopmentCode(typeof error.details.debugCode === 'string' ? error.details.debugCode : undefined)
        setScreen('otp')
      } else {
        setAuthError(messageFrom(error))
      }
    } finally {
      setBusy(false)
    }
  }

  const handleGoogle = async () => {
    setBusy(true)
    setAuthError('')
    try {
      const result = await signInWithGoogle()
      if (result.idToken) await routeSession(await authApi.google(result.idToken))
    } catch (error) {
      setAuthError(messageFrom(error))
    } finally {
      setBusy(false)
    }
  }

  const handleVerify = async (code: string) => {
    setBusy(true)
    setAuthError('')
    try {
      const session = verificationPurpose === 'login'
        ? await authApi.verifyLogin({ email: verificationEmail, challengeId: loginChallengeId, code })
        : await authApi.verifyEmail({ email: verificationEmail, code })
      await routeSession(session)
    } catch (error) {
      setAuthError(messageFrom(error))
    } finally {
      setBusy(false)
    }
  }

  const handleResend = async () => {
    setBusy(true)
    setAuthError('')
    try {
      const result = verificationPurpose === 'login'
        ? await authApi.resendLoginOtp(verificationEmail, loginChallengeId)
        : await authApi.resendOtp(verificationEmail)
      setDevelopmentCode(result.debugCode)
    } catch (error) {
      setAuthError(messageFrom(error))
    } finally {
      setBusy(false)
    }
  }

  const handleLogout = async () => {
    setBusy(true)
    try {
      if (sessionToken) await authApi.logout(sessionToken).catch(() => undefined)
      await Promise.all([clearSessionToken(), signOutFromGoogle().catch(() => undefined)])
      setSessionToken(null)
      setUser(null)
      setScreen('auth')
    } finally {
      setBusy(false)
    }
  }

  const handleConsent = async () => {
    if (!sessionToken) return
    setBusy(true)
    setAuthError('')
    try {
      const result = await onboardingApi.acceptConsent(sessionToken)
      setUser(result.user)
      setScreen('digilocker')
    } catch (error) {
      setAuthError(messageFrom(error))
    } finally {
      setBusy(false)
    }
  }

  const handleDigiLockerStart = useCallback(async () => {
    if (!sessionToken) throw new Error('Your session expired. Please sign in again.')
    setBusy(true)
    setAuthError('')
    try {
      const result = await onboardingApi.startDigiLocker(sessionToken)
      setUser(result.user)
      if (result.status === 'verified') setScreen('verified')
      return { status: result.status, ...(result.authorizationUrl ? { authorizationUrl: result.authorizationUrl } : {}) }
    } catch (error) {
      setAuthError(messageFrom(error))
      throw error
    } finally {
      setBusy(false)
    }
  }, [sessionToken])

  const handleDigiLockerCheck = useCallback(async () => {
    if (!sessionToken) throw new Error('Your session expired. Please sign in again.')
    setAuthError('')
    try {
      const result = await onboardingApi.checkDigiLocker(sessionToken)
      setUser(result.user)
      if (result.status === 'verified') setScreen('verified')
      return result.status
    } catch (error) {
      setAuthError(messageFrom(error))
      throw error
    }
  }, [sessionToken])

  const handlePanVerify = async (pan: string) => {
    if (!sessionToken) return
    setBusy(true)
    setAuthError('')
    try {
      const result = await onboardingApi.verifyPan(sessionToken, pan)
      setUser(result.user)
      setScreen('app')
    } catch (error) {
      setAuthError(messageFrom(error))
    } finally {
      setBusy(false)
    }
  }

  const changePhase = useCallback((phase: UpdatePhase) => {
    phaseRef.current = phase
    setUpdatePhase(phase)
  }, [])

  const checkForUpdate = useCallback(async () => {
    if (['downloading', 'permission', 'installing'].includes(phaseRef.current)) return
    try {
      const update = await findAvailableUpdate()
      if (update && update.version !== dismissedVersionRef.current) {
        setAvailableUpdate(update)
        setUpdateError('')
        changePhase('available')
      }
    } catch (error) {
      console.warn('Destiny update check failed.', error)
    }
  }, [changePhase])

  const installDownloadedUpdate = useCallback(async () => {
    try {
      changePhase('installing')
      await AppUpdaterNative.installDownloadedUpdate()
    } catch (error) {
      setUpdateError(messageFrom(error))
      changePhase('error')
    }
  }, [changePhase])

  useEffect(() => {
    void checkForUpdate()
    const appStateListener = CapacitorApp.addListener('appStateChange', ({ isActive }) => {
      if (!isActive) return
      if (phaseRef.current === 'permission') {
        void AppUpdaterNative.canInstallPackages().then(({ allowed }) => {
          if (allowed) void installDownloadedUpdate()
        })
        return
      }
      void checkForUpdate()
    })
    const progressListener = Capacitor.getPlatform() === 'android'
      ? AppUpdaterNative.addListener('downloadProgress', setDownloadProgress)
      : null

    return () => {
      void appStateListener.then((listener) => listener.remove())
      if (progressListener) void progressListener.then((listener) => listener.remove())
    }
  }, [checkForUpdate, installDownloadedUpdate])

  const beginUpdate = async () => {
    if (!availableUpdate) return
    try {
      setUpdateError('')
      setDownloadProgress({ downloadedBytes: 0, percent: 0, totalBytes: availableUpdate.assetSize })
      changePhase('downloading')
      await AppUpdaterNative.downloadUpdate({ url: availableUpdate.downloadUrl })
      const { allowed } = await AppUpdaterNative.canInstallPackages()
      if (!allowed) {
        changePhase('permission')
        await AppUpdaterNative.requestInstallPermission()
        return
      }
      await installDownloadedUpdate()
    } catch (error) {
      setUpdateError(messageFrom(error))
      changePhase('error')
    }
  }

  const dismissUpdate = () => {
    if (availableUpdate) dismissedVersionRef.current = availableUpdate.version
    setAvailableUpdate(null)
    setDownloadProgress(null)
    setUpdateError('')
    changePhase('available')
  }

  let content
  if (screen === 'booting') {
    content = <AppLoading />
  } else if (screen === 'otp') {
    content = <OtpScreen email={verificationEmail} purpose={verificationPurpose} busy={busy} error={authError} developmentCode={developmentCode} onBack={() => { setAuthError(''); setScreen('auth') }} onVerify={handleVerify} onResend={handleResend} />
  } else if (screen === 'welcome' && user) {
    content = <WelcomeScreen displayName={user.displayName} busy={busy} onBegin={() => { setAuthError(''); setScreen('consent') }} onLogout={handleLogout} />
  } else if (screen === 'consent' && user) {
    content = <ConsentScreen busy={busy} error={authError} onBack={() => { setAuthError(''); setScreen('welcome') }} onAccept={handleConsent} />
  } else if (screen === 'digilocker' && user) {
    content = <OnboardingGate user={user} busy={busy} error={authError} onStart={handleDigiLockerStart} onCheck={handleDigiLockerCheck} onLogout={handleLogout} />
  } else if (screen === 'verified' && user?.verifiedIdentity) {
    content = <VerifiedScreen identity={user.verifiedIdentity} onContinue={() => setScreen('pan')} />
  } else if (screen === 'pan' && user?.verifiedIdentity) {
    content = <PanVerificationScreen identity={user.verifiedIdentity} busy={busy} error={authError} onVerify={handlePanVerify} onLogout={handleLogout} />
  } else if (screen === 'app' && user) {
    content = (
      <main className="unlocked-page">
        <DestinyMark /><CheckCircle2 /><h1>Destiny unlocked</h1>
        <p>Your verified app shell is ready for the next screens.</p>
        <Button variant="outline" onClick={() => void handleLogout()}>Sign out</Button>
      </main>
    )
  } else {
    content = <AuthScreen busy={busy} error={authError} onCredentials={handleCredentials} onGoogle={handleGoogle} />
  }

  return (
    <>
      {content}
      {availableUpdate && (
        <div className="update-backdrop" role="presentation">
          <section className="update-dialog" role="dialog" aria-modal="true" aria-labelledby="update-title">
            <div className="update-icon"><Download /></div>
            <p className="eyebrow">Update available</p>
            <h2 id="update-title">{availableUpdate.name}</h2>
            <p className="update-version">Version {availableUpdate.version}</p>
            {updatePhase === 'available' && <p className="update-notes">{availableUpdate.notes.slice(0, 500)}</p>}
            {updatePhase === 'downloading' && <div className="update-progress" aria-live="polite"><div className="update-progress-track"><span style={{ width: `${downloadProgress?.percent || 0}%` }} /></div><p>Downloading update… {downloadProgress?.percent || 0}%</p></div>}
            {updatePhase === 'permission' && <p className="update-notes">Allow Destiny Protocol to install updates, then return here.</p>}
            {updatePhase === 'installing' && <p className="update-notes">Opening the Android installer…</p>}
            {updatePhase === 'error' && <p className="form-error">{updateError}</p>}
            <div className="update-actions">
              {(updatePhase === 'available' || updatePhase === 'error') && <Button variant="ghost" onClick={dismissUpdate}>Later</Button>}
              {(updatePhase === 'available' || updatePhase === 'error') && <Button variant="destiny" onClick={() => void beginUpdate()}><ShieldCheck />{updatePhase === 'error' ? 'Try again' : 'Update now'}</Button>}
            </div>
          </section>
        </div>
      )}
    </>
  )
}

export default App
