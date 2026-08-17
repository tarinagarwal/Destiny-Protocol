import { App } from '@capacitor/app'
import {
  Capacitor,
  registerPlugin,
  type PluginListenerHandle,
} from '@capacitor/core'

const RELEASES_API =
  'https://api.github.com/repos/tarinagarwal/Destiny-Protocol/releases/latest'

interface GitHubReleaseAsset {
  browser_download_url: string
  content_type: string
  name: string
  size: number
}

interface GitHubRelease {
  assets: GitHubReleaseAsset[]
  body: string | null
  draft: boolean
  html_url: string
  name: string | null
  prerelease: boolean
  tag_name: string
}

export interface AvailableUpdate {
  assetSize: number
  downloadUrl: string
  name: string
  notes: string
  releaseUrl: string
  version: string
}

export interface DownloadProgress {
  downloadedBytes: number
  percent: number
  totalBytes: number
}

interface AppUpdaterNativePlugin {
  addListener(
    eventName: 'downloadProgress',
    listener: (progress: DownloadProgress) => void,
  ): Promise<PluginListenerHandle>
  canInstallPackages(): Promise<{ allowed: boolean }>
  downloadUpdate(options: { url: string }): Promise<{ bytes: number; downloaded: boolean }>
  installDownloadedUpdate(): Promise<{ opened: boolean }>
  requestInstallPermission(): Promise<{ opened: boolean }>
}

export const AppUpdaterNative = registerPlugin<AppUpdaterNativePlugin>('AppUpdater')

export async function findAvailableUpdate(): Promise<AvailableUpdate | null> {
  if (Capacitor.getPlatform() !== 'android') {
    return null
  }

  const [appInfo, response] = await Promise.all([
    App.getInfo(),
    fetch(RELEASES_API, {
      headers: {
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
      },
    }),
  ])

  if (response.status === 404) {
    return null
  }

  if (!response.ok) {
    throw new Error(`GitHub update check failed with HTTP ${response.status}.`)
  }

  const release = (await response.json()) as GitHubRelease
  if (release.draft || release.prerelease) {
    return null
  }

  const apk = release.assets.find(
    (asset) =>
      asset.name.toLowerCase().endsWith('.apk') &&
      (asset.content_type === 'application/vnd.android.package-archive' ||
        asset.content_type === 'application/octet-stream'),
  )

  const releaseVersion = normalizeVersion(release.tag_name)
  const installedVersion = normalizeVersion(appInfo.version)

  if (!apk || compareVersions(releaseVersion, installedVersion) <= 0) {
    return null
  }

  return {
    assetSize: apk.size,
    downloadUrl: apk.browser_download_url,
    name: release.name || `Destiny Protocol ${releaseVersion}`,
    notes: (release.body || 'A new Destiny Protocol update is available.').trim(),
    releaseUrl: release.html_url,
    version: releaseVersion,
  }
}

function normalizeVersion(value: string) {
  const clean = value.trim().replace(/^v/i, '').split('-')[0]
  const parts = clean.split('.').map((part) => Number.parseInt(part, 10) || 0)

  while (parts.length < 3) {
    parts.push(0)
  }

  return parts.slice(0, 3).join('.')
}

function compareVersions(left: string, right: string) {
  const leftParts = left.split('.').map(Number)
  const rightParts = right.split('.').map(Number)

  for (let index = 0; index < 3; index += 1) {
    const difference = leftParts[index] - rightParts[index]
    if (difference !== 0) {
      return difference
    }
  }

  return 0
}
