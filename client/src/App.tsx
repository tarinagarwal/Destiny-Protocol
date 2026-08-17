import { App as CapacitorApp } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  AppUpdaterNative,
  findAvailableUpdate,
  type AvailableUpdate,
  type DownloadProgress,
} from './services/appUpdater'

type UpdatePhase = 'available' | 'downloading' | 'permission' | 'installing' | 'error'

function App() {
  const [availableUpdate, setAvailableUpdate] = useState<AvailableUpdate | null>(null)
  const [downloadProgress, setDownloadProgress] = useState<DownloadProgress | null>(null)
  const [errorMessage, setErrorMessage] = useState('')
  const [updatePhase, setUpdatePhase] = useState<UpdatePhase>('available')
  const phaseRef = useRef<UpdatePhase>('available')
  const dismissedVersionRef = useRef<string | null>(null)

  const changePhase = useCallback((phase: UpdatePhase) => {
    phaseRef.current = phase
    setUpdatePhase(phase)
  }, [])

  const checkForUpdate = useCallback(async () => {
    if (['downloading', 'permission', 'installing'].includes(phaseRef.current)) {
      return
    }

    try {
      const update = await findAvailableUpdate()
      if (update && update.version !== dismissedVersionRef.current) {
        setAvailableUpdate(update)
        setErrorMessage('')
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
      setErrorMessage(error instanceof Error ? error.message : 'Unable to open the Android installer.')
      changePhase('error')
    }
  }, [changePhase])

  useEffect(() => {
    void checkForUpdate()

    const appStateListener = CapacitorApp.addListener('appStateChange', ({ isActive }) => {
      if (!isActive) {
        return
      }

      if (phaseRef.current === 'permission') {
        void AppUpdaterNative.canInstallPackages().then(({ allowed }) => {
          if (allowed) {
            void installDownloadedUpdate()
          }
        })
        return
      }

      void checkForUpdate()
    })

    const progressListener =
      Capacitor.getPlatform() === 'android'
        ? AppUpdaterNative.addListener('downloadProgress', setDownloadProgress)
        : null

    return () => {
      void appStateListener.then((listener) => listener.remove())
      if (progressListener) {
        void progressListener.then((listener) => listener.remove())
      }
    }
  }, [checkForUpdate, installDownloadedUpdate])

  const beginUpdate = async () => {
    if (!availableUpdate) {
      return
    }

    try {
      setErrorMessage('')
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
      setErrorMessage(error instanceof Error ? error.message : 'The update could not be downloaded.')
      changePhase('error')
    }
  }

  const dismissUpdate = () => {
    if (availableUpdate) {
      dismissedVersionRef.current = availableUpdate.version
    }
    setAvailableUpdate(null)
    setDownloadProgress(null)
    setErrorMessage('')
    changePhase('available')
  }

  return (
    <main className="app-shell">
      <section className="placeholder" aria-labelledby="app-title">
        <p className="eyebrow">Destiny Protocol</p>
        <h1 id="app-title">Client scaffold ready.</h1>
        <p>React, Vite, and Capacitor are wired for the product build.</p>
      </section>

      {availableUpdate && (
        <div className="update-backdrop" role="presentation">
          <section className="update-dialog" role="dialog" aria-modal="true" aria-labelledby="update-title">
            <div className="update-icon" aria-hidden="true">↑</div>
            <p className="eyebrow">Update available</p>
            <h2 id="update-title">{availableUpdate.name}</h2>
            <p className="update-version">Version {availableUpdate.version}</p>

            {updatePhase === 'available' && (
              <p className="update-notes">{availableUpdate.notes.slice(0, 500)}</p>
            )}

            {updatePhase === 'downloading' && (
              <div className="update-progress" aria-live="polite">
                <div className="update-progress-track">
                  <span style={{ width: `${downloadProgress?.percent || 0}%` }} />
                </div>
                <p>Downloading update… {downloadProgress?.percent || 0}%</p>
              </div>
            )}

            {updatePhase === 'permission' && (
              <p className="update-notes">
                Allow Destiny Protocol to install updates, then return here. Installation will continue automatically.
              </p>
            )}

            {updatePhase === 'installing' && (
              <p className="update-notes">Opening the Android installer…</p>
            )}

            {updatePhase === 'error' && <p className="update-error">{errorMessage}</p>}

            <div className="update-actions">
              {(updatePhase === 'available' || updatePhase === 'error') && (
                <button className="button-secondary" type="button" onClick={dismissUpdate}>
                  Later
                </button>
              )}
              {(updatePhase === 'available' || updatePhase === 'error') && (
                <button className="button-primary" type="button" onClick={() => void beginUpdate()}>
                  {updatePhase === 'error' ? 'Try again' : 'Update now'}
                </button>
              )}
            </div>
          </section>
        </div>
      )}
    </main>
  )
}

export default App
