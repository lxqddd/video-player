import { app, net } from 'electron'
import type { UpdateAsset, UpdateAssetArch, UpdateAssetKind, UpdateResult } from '../shared/types'

const REPO = 'lxqddd/video-player'
const RELEASES_API = `https://api.github.com/repos/${REPO}/releases/latest`
export const RELEASES_PAGE = `https://github.com/${REPO}/releases`

interface GithubAsset {
  name?: string
  size?: number
  browser_download_url?: string
}

interface GithubRelease {
  tag_name?: string
  name?: string
  body?: string
  html_url?: string
  published_at?: string
  assets?: GithubAsset[]
}

export function compareVersions(a: string, b: string): number {
  const parse = (value: string): number[] =>
    value
      .trim()
      .replace(/^v/i, '')
      .split(/[.+-]/)
      .map((part) => {
        const parsed = Number.parseInt(part, 10)
        return Number.isFinite(parsed) ? parsed : 0
      })

  const left = parse(a)
  const right = parse(b)
  const length = Math.max(left.length, right.length, 3)
  for (let index = 0; index < length; index += 1) {
    const diff = (left[index] ?? 0) - (right[index] ?? 0)
    if (diff !== 0) return diff > 0 ? 1 : -1
  }
  return 0
}

export function cleanReleaseNotes(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/^#{1,6}\s*/gm, '')
    .replace(/^\s*[-*]\s+/gm, '· ')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '$1 — $2')
    .trim()
}

export function isAllowedExternalUrl(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false
  try {
    const url = new URL(raw)
    return (
      url.protocol === 'https:' &&
      url.hostname === 'github.com' &&
      url.pathname.startsWith(`/${REPO}/`)
    )
  } catch {
    return false
  }
}

function assetArch(name: string): UpdateAssetArch {
  const lower = name.toLowerCase()
  if (lower.includes('arm64')) return 'arm64'
  if (lower.includes('x64')) return 'x64'
  if (lower.includes('pwa') || lower.includes('web')) return 'web'
  return 'other'
}

function assetKind(name: string): UpdateAssetKind {
  const lower = name.toLowerCase()
  if (lower.endsWith('.dmg')) return 'dmg'
  if (lower.endsWith('.zip')) return 'zip'
  return 'other'
}

function sanitizeGithubUrl(raw: string | undefined): string | undefined {
  if (!raw) return undefined
  return isAllowedExternalUrl(raw) ? raw : undefined
}

function parseAssets(assets: GithubAsset[] | undefined): UpdateAsset[] {
  const parsed: UpdateAsset[] = []
  for (const asset of assets ?? []) {
    const name = typeof asset.name === 'string' ? asset.name : ''
    const url = sanitizeGithubUrl(asset.browser_download_url)
    if (!name || !url) continue
    const kind = assetKind(name)
    if (kind === 'other') continue
    parsed.push({
      name,
      url,
      size: typeof asset.size === 'number' && Number.isFinite(asset.size) ? asset.size : 0,
      kind,
      arch: assetArch(name)
    })
  }
  return parsed
}

export async function checkForUpdates(): Promise<UpdateResult> {
  const currentVersion = app.getVersion()
  const endpoint = process.env.NOCTURNE_UPDATE_FEED || RELEASES_API
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 12000)

  try {
    const response = await net.fetch(endpoint, {
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': `Nocturne/${currentVersion}`
      },
      signal: controller.signal
    })

    if (response.status === 404) {
      return { status: 'no-release', currentVersion, releasesUrl: RELEASES_PAGE }
    }
    if (!response.ok) {
      return { status: 'error', currentVersion, releasesUrl: RELEASES_PAGE, code: response.status }
    }

    const release = (await response.json()) as GithubRelease
    const tag = typeof release.tag_name === 'string' ? release.tag_name.trim() : ''
    const latestVersion = tag.replace(/^v/i, '')
    if (!latestVersion) {
      return { status: 'error', currentVersion, releasesUrl: RELEASES_PAGE }
    }

    const available = compareVersions(latestVersion, currentVersion) > 0
    return {
      status: available ? 'available' : 'up-to-date',
      currentVersion,
      latestVersion,
      tagName: /^v/i.test(tag) ? tag : `v${latestVersion}`,
      releaseName: typeof release.name === 'string' && release.name ? release.name : tag,
      notes: cleanReleaseNotes(typeof release.body === 'string' ? release.body : ''),
      publishedAt: typeof release.published_at === 'string' ? release.published_at : '',
      htmlUrl: sanitizeGithubUrl(release.html_url) ?? RELEASES_PAGE,
      releasesUrl: RELEASES_PAGE,
      assets: parseAssets(release.assets),
      arch: process.arch,
      platform: process.platform
    }
  } catch {
    return { status: 'error', currentVersion, releasesUrl: RELEASES_PAGE }
  } finally {
    clearTimeout(timer)
  }
}
