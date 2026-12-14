import { protocol } from 'electron'
import { createReadStream, promises as fs } from 'node:fs'
import path from 'node:path'
import { Readable } from 'node:stream'
import { isVideoFile } from './library'

const MIME_TYPES: Record<string, string> = {
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.mov': 'video/quicktime',
  '.webm': 'video/webm',
  '.mkv': 'video/x-matroska',
  '.avi': 'video/x-msvideo',
  '.ogv': 'video/ogg',
  '.wmv': 'video/x-ms-wmv',
  '.flv': 'video/x-flv',
  '.mpg': 'video/mpeg',
  '.mpeg': 'video/mpeg',
  '.ts': 'video/mp2t',
  '.m2ts': 'video/mp2t',
  '.mts': 'video/mp2t',
  '.3gp': 'video/3gpp'
}

export function registerMediaScheme(): void {
  protocol.registerSchemesAsPrivileged([
    {
      scheme: 'vid',
      privileges: {
        standard: true,
        secure: true,
        supportFetchAPI: true,
        corsEnabled: true,
        stream: true
      }
    }
  ])
}

export class MediaGuard {
  private readonly roots = new Set<string>()

  add(target: string): void {
    this.roots.add(path.resolve(target))
  }

  addMany(targets: string[]): void {
    for (const target of targets) this.add(target)
  }

  remove(target: string): void {
    this.roots.delete(path.resolve(target))
  }

  clear(): void {
    this.roots.clear()
  }

  isAllowed(target: string): boolean {
    const resolved = path.resolve(target)
    for (const root of this.roots) {
      if (resolved === root) return true
      const relative = path.relative(root, resolved)
      if (relative && !relative.startsWith('..') && !path.isAbsolute(relative)) return true
    }
    return false
  }
}

interface ByteRange {
  start: number
  end: number
}

function parseRange(header: string, size: number): ByteRange | 'invalid' {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim())
  if (!match) return 'invalid'

  const startRaw = match[1]
  const endRaw = match[2]
  if (!startRaw && !endRaw) return 'invalid'

  let start: number
  let end: number

  if (!startRaw) {
    const suffix = Number(endRaw)
    if (!Number.isFinite(suffix) || suffix <= 0) return 'invalid'
    start = Math.max(size - suffix, 0)
    end = size - 1
  } else {
    start = Number(startRaw)
    end = endRaw ? Number(endRaw) : size - 1
  }

  if (!Number.isFinite(start) || !Number.isFinite(end)) return 'invalid'
  if (start >= size || start > end) return 'invalid'
  if (end >= size) end = size - 1

  return { start, end }
}

function streamResponse(
  filePath: string,
  size: number,
  range?: ByteRange
): Response {
  const contentType = MIME_TYPES[path.extname(filePath).toLowerCase()] ?? 'application/octet-stream'
  const headers: Record<string, string> = {
    'Content-Type': contentType,
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'no-store'
  }

  if (range) {
    headers['Content-Range'] = `bytes ${range.start}-${range.end}/${size}`
    headers['Content-Length'] = String(range.end - range.start + 1)
    const stream = createReadStream(filePath, { start: range.start, end: range.end })
    return new Response(Readable.toWeb(stream) as unknown as ReadableStream, {
      status: 206,
      headers
    })
  }

  headers['Content-Length'] = String(size)
  const stream = createReadStream(filePath)
  return new Response(Readable.toWeb(stream) as unknown as ReadableStream, {
    status: 200,
    headers
  })
}

export async function handleMediaRequest(request: Request, guard: MediaGuard): Promise<Response> {
  try {
    const url = new URL(request.url)
    const encodedPath = url.pathname.replace(/^\//, '')
    if (!encodedPath) return new Response('Not found', { status: 404 })

    const filePath = path.normalize(decodeURIComponent(encodedPath))
    if (!guard.isAllowed(filePath) || !isVideoFile(filePath)) {
      return new Response('Forbidden', { status: 403 })
    }

    const stat = await fs.stat(filePath)
    if (!stat.isFile()) return new Response('Not found', { status: 404 })

    if (request.method === 'HEAD') {
      return new Response(null, {
        status: 200,
        headers: {
          'Content-Type': MIME_TYPES[path.extname(filePath).toLowerCase()] ?? 'application/octet-stream',
          'Content-Length': String(stat.size),
          'Accept-Ranges': 'bytes'
        }
      })
    }

    const rangeHeader = request.headers.get('range')
    if (!rangeHeader) return streamResponse(filePath, stat.size)

    const range = parseRange(rangeHeader, stat.size)
    if (range === 'invalid') {
      return new Response(null, {
        status: 416,
        headers: { 'Content-Range': `bytes */${stat.size}` }
      })
    }

    return streamResponse(filePath, stat.size, range)
  } catch {
    return new Response('Not found', { status: 404 })
  }
}
