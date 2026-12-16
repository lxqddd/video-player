import { createRequire } from 'node:module'
import { promises as fs } from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { _electron as electron } from 'playwright-core'

const require = createRequire(import.meta.url)
const electronPath = require('electron')
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const fixtures = path.join(root, 'tests/fixtures/archive')
const outputDir = path.join(root, 'tests/output')

await fs.mkdir(outputDir, { recursive: true })

const work = await fs.mkdtemp(path.join(os.tmpdir(), 'nocturne-e2e-'))
const archiveDir = path.join(work, 'archive')
const outsideDir = path.join(work, 'outside')
const userDataDir = path.join(work, 'user-data')

await fs.cp(fixtures, archiveDir, { recursive: true })
await fs.mkdir(outsideDir, { recursive: true })
await fs.copyFile(
  path.join(fixtures, 'Shorts', 'Amber Study No. 4.mp4'),
  path.join(outsideDir, 'private.mp4')
)

const appVersion = JSON.parse(await fs.readFile(path.join(root, 'package.json'), 'utf8')).version

// Local GitHub Releases stand-in so update checks are deterministic inside the E2E run.
let updateFeedMode = 'available'
const fakeReleaseAssets = [
  ['Nocturne-9.9.9-arm64.dmg', 124297986],
  ['Nocturne-9.9.9-arm64.zip', 118973008],
  ['Nocturne-9.9.9-x64.dmg', 125000000],
  ['Nocturne-9.9.9-x64.zip', 119000000],
  ['nocturne-web-pwa.zip', 1048576]
]
const updateServer = http.createServer((request, response) => {
  if (updateFeedMode === 'missing') {
    response.writeHead(404, { 'content-type': 'application/json' })
    response.end('{"message":"Not Found"}')
    return
  }
  const version = updateFeedMode === 'same' ? appVersion : '9.9.9'
  const assets = fakeReleaseAssets.map(([name, size]) => ({
    name: name.replaceAll('9.9.9', version),
    size,
    browser_download_url: `https://github.com/lxqddd/video-player/releases/download/v${version}/${name.replaceAll('9.9.9', version)}`
  }))
  response.writeHead(200, { 'content-type': 'application/json' })
  response.end(
    JSON.stringify({
      tag_name: `v${version}`,
      name: `Nocturne v${version}`,
      body: `## What's changed\n\n* Faster reel switching\n* New \`check for updates\` dispatch\n\n**Full Changelog**: https://github.com/lxqddd/video-player/compare/v${appVersion}...v${version}`,
      html_url: `https://github.com/lxqddd/video-player/releases/tag/v${version}`,
      published_at: '2026-12-16T08:00:00Z',
      assets
    })
  )
})
await new Promise((resolve) => updateServer.listen(0, '127.0.0.1', resolve))
const updateFeedUrl = `http://127.0.0.1:${updateServer.address().port}/releases/latest`

let launchedApp = null
let failures = 0

function assert(condition, message) {
  if (!condition) throw new Error(`Assertion failed: ${message}`)
  console.log(`  ok  ${message}`)
}

async function launch() {
  const app = await electron.launch({
    executablePath: electronPath,
    args: ['.'],
    cwd: root,
    env: {
      ...process.env,
      NOCTURNE_USER_DATA: userDataDir,
      NOCTURNE_UPDATE_FEED: updateFeedUrl,
      ELECTRON_DISABLE_SECURITY_WARNINGS: 'true'
    }
  })
  const page = await app.firstWindow()
  page.on('pageerror', (error) => {
    failures += 1
    console.log(`  !!  renderer pageerror: ${error.message}`)
  })
  page.on('console', (message) => {
    if (message.type() === 'error') {
      // The allow-list check below deliberately requests a forbidden file; Chromium logs that 403.
      if (message.text().includes('status of 403')) return
      failures += 1
      console.log(`  !!  renderer console error: ${message.text()}`)
    }
  })
  await page.waitForSelector('[data-testid="app"]')
  return { app, page }
}

async function waitForVideo(page) {
  await page.waitForFunction(
    () => {
      const video = document.querySelector('video')
      return Boolean(video && video.readyState >= 2 && Number.isFinite(video.duration) && video.duration > 0)
    },
    undefined,
    { timeout: 12000 }
  )
}

async function videoState(page) {
  return page.evaluate(() => {
    const video = document.querySelector('video')
    return video
      ? {
          src: video.currentSrc || video.src,
          paused: video.paused,
          rate: video.playbackRate,
          time: video.currentTime,
          duration: video.duration,
          width: video.videoWidth,
          height: video.videoHeight
        }
      : null
  })
}

try {
  console.log('\nNocturne — Electron end-to-end check\n')

  let { app, page } = await launch()
  launchedApp = app
  const viewport = await page.evaluate(() => ({ width: window.innerWidth, height: window.innerHeight }))
  console.log(`  window: ${viewport.width}×${viewport.height}`)

  // Pin the interface language for deterministic assertions, whatever the host OS locale is.
  await page.click('[data-testid="lang-en"]')
  await page.waitForFunction(() => document.documentElement.lang === 'en')

  assert(
    (await page.locator('.empty-title').innerText()).includes('The reel is empty.'),
    'empty state is shown on a fresh profile'
  )
  assert(
    (await page.locator('.sidebar-foot').innerText()).includes('00 REELS'),
    'archive starts empty'
  )
  await page.screenshot({ path: path.join(outputDir, '01-empty.png') })

  // Patch the native open dialog in the main process so the real import IPC path runs headlessly.
  await app.evaluate(({ dialog }, dirPath) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [dirPath] })
  }, archiveDir)

  await page.click('[data-testid="header-import"]')
  await page.waitForFunction(
    () => document.querySelectorAll('[data-testid="file-row"]').length === 3,
    undefined,
    { timeout: 10000 }
  )
  await waitForVideo(page)

  let state = await videoState(page)
  assert(state.src.startsWith('vid://media/'), 'desktop playback uses the custom vid:// protocol')
  assert(state.paused === true, 'first imported reel is cued but not auto-played')
  assert(Math.abs(state.duration - 8) < 0.2, 'video metadata loads (8s first reel)')
  assert(state.width === 960 && state.height === 540, 'video frame dimensions are 960×540')
  assert(
    (await page.locator('.now-title').innerText()) === 'Nightfall, Reel 02.mp4',
    'first reel is selected after import'
  )
  assert((await page.locator('.tree-root').count()) === 1, 'directory imported as one root')
  assert(
    (await page.locator('.folder-main').count()) === 3,
    'root and nested folders are listed'
  )

  const stored = JSON.parse(await fs.readFile(path.join(userDataDir, 'library.json'), 'utf8'))
  assert(stored.roots[0] === archiveDir, 'imported directory is persisted to library.json')

  // Expand / collapse a nested folder.
  const shorts = page.locator('.folder-main', { hasText: 'Shorts' })
  await shorts.click()
  await page.waitForFunction(() => document.querySelectorAll('[data-testid="file-row"]').length === 2)
  assert((await shorts.getAttribute('aria-expanded')) === 'false', 'folder collapses')
  await shorts.click()
  await page.waitForFunction(() => document.querySelectorAll('[data-testid="file-row"]').length === 3)
  assert((await shorts.getAttribute('aria-expanded')) === 'true', 'folder expands again')

  // Collapse sidebar to rail and back.
  await page.click('.collapse-button')
  await page.waitForSelector('.sidebar-rail')
  assert((await page.locator('.sidebar-rail').count()) === 1, 'sidebar collapses to a rail')
  await page.click('.sidebar-rail .rail-button')
  await page.waitForSelector('.brand-name')
  assert((await page.locator('.brand-name').count()) === 1, 'sidebar expands from the rail')

  await page.keyboard.press('Meta+b')
  await page.waitForSelector('.sidebar-rail')
  assert((await page.locator('.sidebar-rail').count()) === 1, '⌘B toggles the index')
  await page.keyboard.press('Meta+b')
  await page.waitForSelector('.brand-name')

  // Space still toggles playback while the play button itself holds focus.
  await page.locator('[data-testid="play-button"]').focus()
  await page.keyboard.press('Space')
  await page.waitForFunction(() => document.querySelector('video')?.paused === false)
  await page.keyboard.press('Space')
  await page.waitForFunction(() => document.querySelector('video')?.paused === true)
  assert(true, 'Space toggles playback while the play button is focused')

  // Playback + speed controls.
  await page.click('[data-testid="play-button"]')
  await page.waitForFunction(() => document.querySelector('video')?.paused === false)
  await page.waitForTimeout(500)
  state = await videoState(page)
  assert(state.time > 0.2, 'play button starts playback')

  await page.click('[data-testid="rate-button"]')
  await page.waitForSelector('.speed-menu')
  await page.click('[data-testid="rate-1.5"]')
  await page.waitForFunction(() => Math.abs(document.querySelector('video')?.playbackRate - 1.5) < 0.001)
  assert(true, 'speed menu sets 1.5× playback rate')

  await page.keyboard.press(',')
  await page.waitForFunction(() => Math.abs(document.querySelector('video')?.playbackRate - 1.25) < 0.001)
  await page.keyboard.press('.')
  await page.waitForFunction(() => Math.abs(document.querySelector('video')?.playbackRate - 1.5) < 0.001)
  assert(true, ', and . nudge the playback rate')

  const rateAlign = await page.evaluate(() => {
    const center = (rect) => (rect.top + rect.bottom) / 2
    const button = document.querySelector('[data-testid="rate-button"]').getBoundingClientRect()
    const micro = document.querySelector('.rate-micro').getBoundingClientRect()
    const figure = document.querySelector('.rate-figure').getBoundingClientRect()
    return {
      micro: Math.abs(center(micro) - center(button)),
      figure: Math.abs(center(figure) - center(button))
    }
  })
  assert(
    rateAlign.micro < 1.5 && rateAlign.figure < 1.5,
    `RATE label and figure are vertically centered in the button (Δ ${rateAlign.micro.toFixed(2)}px / ${rateAlign.figure.toFixed(2)}px)`
  )

  await page.click('[data-testid="play-button"]')
  await page.waitForFunction(() => document.querySelector('video')?.paused === true)
  assert(true, 'play button pauses playback')

  // Autoplay next: a finished reel advances to the next one, wraps at the end, and honours the toggle.
  const autoplay = page.locator('[data-testid="autoplay-button"]')
  assert((await autoplay.getAttribute('aria-pressed')) === 'true', 'autoplay is on by default')
  assert((await autoplay.innerText()).trim() === 'AUTO', 'autoplay toggle reads AUTO')

  await page.evaluate(() => {
    const v = document.querySelector('video')
    v.currentTime = v.duration - 0.4
  })
  await page.click('[data-testid="play-button"]')
  await page.waitForFunction(
    () => {
      const v = document.querySelector('video')
      const title = document.querySelector('.now-title')?.textContent
      return (
        title === 'The Long Goodbye.mp4' &&
        Boolean(v) &&
        v.paused === false &&
        v.readyState >= 2 &&
        Math.abs(v.duration - 10) < 0.2
      )
    },
    undefined,
    { timeout: 15000 }
  )
  assert(true, 'a finished reel auto-advances to the next reel and keeps playing')

  await page.waitForTimeout(300)
  await autoplay.click()
  assert((await autoplay.getAttribute('aria-pressed')) === 'false', 'autoplay toggle switches off')
  await page.evaluate(() => {
    const v = document.querySelector('video')
    v.currentTime = v.duration - 0.3
  })
  await page.waitForFunction(
    () => {
      const v = document.querySelector('video')
      return Boolean(v && v.ended && v.paused)
    },
    undefined,
    { timeout: 15000 }
  )
  await page.waitForTimeout(300)
  assert(
    (await page.locator('.now-title').innerText()) === 'The Long Goodbye.mp4',
    'with autoplay off the reel stays on screen when it ends'
  )
  await autoplay.click()
  assert((await autoplay.getAttribute('aria-pressed')) === 'true', 'autoplay toggle switches back on')

  await page.locator('[data-testid="file-row"]', { hasText: 'Amber Study No. 4' }).click()
  await page.waitForFunction(
    () => {
      const v = document.querySelector('video')
      return (
        Boolean(v) &&
        Math.abs(v.duration - 6) < 0.2 &&
        v.paused === false &&
        v.readyState >= 2 &&
        document.querySelector('.now-title')?.textContent === 'Amber Study No. 4.mp4'
      )
    },
    undefined,
    { timeout: 15000 }
  )
  await page.evaluate(() => {
    const v = document.querySelector('video')
    v.currentTime = v.duration - 0.35
  })
  await page.waitForFunction(
    () => {
      const v = document.querySelector('video')
      return (
        document.querySelector('.now-title')?.textContent === 'Nightfall, Reel 02.mp4' &&
        Boolean(v) &&
        v.paused === false &&
        v.readyState >= 2
      )
    },
    undefined,
    { timeout: 15000 }
  )
  assert(true, 'the last reel wraps around to the first reel and keeps playing')
  await page.click('[data-testid="play-button"]')
  await page.waitForFunction(() => document.querySelector('video')?.paused === true)

  // Seek via scrubber.
  const scrub = await page.locator('[data-testid="scrub"]').boundingBox()
  await page.mouse.click(scrub.x + scrub.width * 0.35, scrub.y + scrub.height / 2)
  await page.waitForTimeout(350)
  state = await videoState(page)
  assert(Math.abs(state.time - state.duration * 0.35) < 0.8, 'scrubber seeks to the clicked position')

  // Streaming protocol: range support + allow-list.
  const rangeResult = await page.evaluate(async (filePath) => {
    const url = window.nocturne.mediaUrl(filePath)
    const response = await fetch(url, { headers: { Range: 'bytes=0-1023' } })
    const body = await response.arrayBuffer()
    return {
      status: response.status,
      contentRange: response.headers.get('content-range'),
      length: body.byteLength,
      type: response.headers.get('content-type')
    }
  }, path.join(archiveDir, 'Shorts', 'Amber Study No. 4.mp4'))
  assert(rangeResult.status === 206, 'vid:// answers range requests with 206')
  assert(rangeResult.length === 1024, 'range response carries exactly the requested bytes')
  assert(rangeResult.type === 'video/mp4', 'vid:// supplies a video content type')
  assert(
    /^bytes 0-1023\/\d+$/.test(rangeResult.contentRange ?? ''),
    `content-range header is correct (${rangeResult.contentRange})`
  )

  const outsideResult = await page.evaluate(async (filePath) => {
    const response = await fetch(window.nocturne.mediaUrl(filePath))
    return response.status
  }, path.join(outsideDir, 'private.mp4'))
  assert(outsideResult === 403, 'vid:// refuses files outside imported folders')

  const scanned = await page.evaluate((dirPath) => window.nocturne.scanPaths([dirPath]), archiveDir)
  assert(
    scanned.length === 1 && scanned[0].kind === 'dir' && scanned[0].children.length === 2,
    'scanPaths returns the nested directory tree'
  )

  // Compose a presentable player state for the README screenshot.
  await page.locator('[data-testid="file-row"]', { hasText: 'The Long Goodbye' }).click()
  await waitForVideo(page)
  await page.waitForTimeout(450)
  if (!(await page.evaluate(() => document.querySelector('video')?.paused))) {
    await page.click('[data-testid="play-button"]')
  }
  await page.click('[data-testid="rate-button"]')
  await page.waitForSelector('.speed-menu')
  await page.waitForTimeout(320)
  await page.screenshot({ path: path.join(outputDir, '02-speed-menu.png') })
  await page.click('[data-testid="rate-1.5"]')
  const scrub2 = await page.locator('[data-testid="scrub"]').boundingBox()
  await page.mouse.click(scrub2.x + scrub2.width * 0.42, scrub2.y + scrub2.height / 2)
  await page.waitForTimeout(2900)
  state = await videoState(page)
  assert(state.rate === 1.5, 'selected reel keeps the chosen 1.5× rate')
  await page.screenshot({ path: path.join(outputDir, '03-player.png') })

  // Language switch: English → 中文.
  await page.click('[data-testid="lang-zh"]')
  await page.waitForFunction(() => document.documentElement.lang === 'zh-CN')
  assert((await page.locator('.now-kicker').innerText()).includes('正在放映'), 'header switches to Chinese')
  assert((await page.locator('.deck-kicker').innerText()).trim() === '第 002 卷', 'deck kicker switches to Chinese')
  assert((await page.locator('.rate-micro').innerText()).trim() === '倍速', 'rate control switches to Chinese')
  assert((await page.locator('.autoplay-label').innerText()).trim() === '连播', 'autoplay toggle switches to Chinese')
  assert((await page.locator('.import-label').innerText()).trim() === '导入文件夹', 'sidebar import button switches to Chinese')
  await page.waitForTimeout(350)
  await page.screenshot({ path: path.join(outputDir, '07-i18n-zh.png') })

  // Update dispatch in Chinese.
  updateFeedMode = 'available'
  await page.click('[data-testid="updates-button"]')
  await page.waitForSelector('[data-testid="updates-body"][data-status="available"]')
  assert(
    (await page.locator('[data-testid="updates-title"]').innerText()).includes('新一版片源'),
    'update dispatch is translated'
  )
  assert(
    (await page.locator('[data-testid="update-primary"]').innerText()).includes('下载 macOS 安装包'),
    'update download button is translated'
  )
  await page.waitForTimeout(380)
  await page.screenshot({ path: path.join(outputDir, '09-updates-zh.png') })
  await page.keyboard.press('Escape')
  await page.waitForSelector('.update-modal', { state: 'detached' })
  assert(true, 'Escape closes the Chinese update dispatch')

  await page.locator('[data-testid="help-button"]').click()
  await page.waitForSelector('.help-modal')
  assert(
    (await page.locator('.help-title').innerText()).includes('放映室手册'),
    'keyboard manual is translated'
  )
  await page.waitForTimeout(450)
  await page.screenshot({ path: path.join(outputDir, '08-help-zh.png') })
  await page.keyboard.press('Escape')
  await page.waitForSelector('.help-modal', { state: 'detached' })
  assert(true, 'Escape closes the Chinese keyboard manual')

  await page.click('[data-testid="lang-en"]')
  await page.waitForFunction(() => document.documentElement.lang === 'en')
  assert((await page.locator('.rate-micro').innerText()).trim() === 'RATE', 'interface switches back to English')

  // Keyboard manual.
  await page.locator('[data-testid="help-button"]').click()
  await page.waitForSelector('.help-modal')
  await page.waitForTimeout(450)
  await page.screenshot({ path: path.join(outputDir, '04-help.png') })
  assert(true, 'keyboard manual opens')
  await page.keyboard.press('Escape')
  await page.waitForSelector('.help-modal', { state: 'detached' })
  assert(true, 'Escape closes the keyboard manual')

  // Check for updates against the mocked release feed.
  updateFeedMode = 'available'
  await page.click('[data-testid="updates-button"]')
  await page.waitForSelector('.update-modal')
  await page.waitForSelector('[data-testid="updates-body"][data-status="available"]')
  assert(
    (await page.locator('[data-testid="updates-title"]').innerText()).includes('newer print'),
    'update check reports an available release'
  )
  assert(
    (await page.locator('[data-testid="update-latest"]').innerText()).trim() === 'v9.9.9',
    'latest version comes from the release feed'
  )
  assert(
    (await page.locator('[data-testid="update-versions"]').innerText()).includes(`v${appVersion}`),
    'current app version is shown beside the new version'
  )
  assert(
    (await page.locator('[data-testid="update-notes"]').innerText()).includes('Faster reel switching'),
    'release notes render as clean text'
  )
  const archName =
    process.arch === 'arm64' ? 'Apple Silicon' : process.arch === 'x64' ? 'Intel' : process.arch
  const primaryLabel = (await page.locator('[data-testid="update-primary"]').innerText()).trim()
  assert(
    primaryLabel.includes('Download for macOS') && primaryLabel.includes(archName),
    `recommended download matches this Mac (${primaryLabel})`
  )
  await page.waitForTimeout(380)
  await page.screenshot({ path: path.join(outputDir, '10-updates.png') })

  const blockedExternal = await page.evaluate(() =>
    window.nocturne.openExternal('https://example.com/')
  )
  assert(blockedExternal === false, 'external links outside the project repository are refused')

  updateFeedMode = 'same'
  await page.click('[data-testid="update-recheck"]')
  await page.waitForSelector('[data-testid="updates-body"][data-status="up-to-date"]')
  assert(
    (await page.locator('[data-testid="updates-title"]').innerText()).includes('latest print'),
    'an equal release is reported as up to date'
  )
  assert(
    (await page.locator('[data-testid="update-primary"]').count()) === 0,
    'no download is offered when already up to date'
  )
  await page.waitForTimeout(380)
  await page.screenshot({ path: path.join(outputDir, '11-updates-latest.png') })

  updateFeedMode = 'missing'
  await page.click('[data-testid="update-recheck"]')
  await page.waitForSelector('[data-testid="updates-body"][data-status="no-release"]')
  assert(true, 'a repository without releases shows the no-release note')

  await page.keyboard.press('Escape')
  await page.waitForSelector('.update-modal', { state: 'detached' })
  assert(true, 'Escape closes the update dispatch')

  // Resume check: seek into the reel, pause, then relaunch.
  await page.click('[data-testid="rate-button"]')
  await page.waitForSelector('.speed-menu')
  await page.click('[data-testid="rate-1"]')
  await page.click('[data-testid="play-button"]')
  await page.waitForFunction(() => document.querySelector('video')?.paused === false)
  await page.waitForTimeout(300)
  const scrub3 = await page.locator('[data-testid="scrub"]').boundingBox()
  await page.mouse.click(scrub3.x + scrub3.width * 0.5, scrub3.y + scrub3.height / 2)
  await page.waitForTimeout(250)
  await page.click('[data-testid="play-button"]')
  await page.waitForFunction(() => document.querySelector('video')?.paused === true)
  const beforeClose = await videoState(page)

  // Leave Chinese + autoplay-off behind to verify both preferences survive a relaunch.
  await page.click('[data-testid="lang-zh"]')
  await page.waitForFunction(() => document.documentElement.lang === 'zh-CN')
  await page.click('[data-testid="autoplay-button"]')
  await page.waitForFunction(
    () => document.querySelector('[data-testid="autoplay-button"]')?.getAttribute('aria-pressed') === 'false'
  )
  await page.waitForTimeout(200)
  await app.close()

  console.log('  ..  relaunching to verify restore + resume')

  ;({ app, page } = await launch())
  launchedApp = app
  await page.waitForFunction(
    () => document.querySelectorAll('[data-testid="file-row"]').length === 3,
    undefined,
    { timeout: 10000 }
  )
  await waitForVideo(page)
  await page.waitForTimeout(400)
  state = await videoState(page)
  assert(
    (await page.evaluate(() => document.documentElement.lang)) === 'zh-CN',
    'language preference persists across relaunch'
  )
  assert(
    (await page.locator('.rate-micro').innerText()).trim() === '倍速',
    'restored interface is still Chinese'
  )
  assert(
    (await page.locator('[data-testid="autoplay-button"]').getAttribute('aria-pressed')) === 'false',
    'autoplay preference persists across relaunch'
  )
  await page.click('[data-testid="lang-en"]')
  await page.waitForFunction(() => document.documentElement.lang === 'en')
  await page.click('[data-testid="autoplay-button"]')
  assert(
    (await page.locator('[data-testid="autoplay-button"]').getAttribute('aria-pressed')) === 'true',
    'autoplay can be switched back on after relaunch'
  )
  assert(
    (await page.locator('.now-title').innerText()) === 'The Long Goodbye.mp4',
    'last screened reel is restored on relaunch'
  )
  assert(state.src.startsWith('vid://media/'), 'restored playback still streams through vid://')
  assert(state.paused === true, 'restored reel waits paused')
  assert(
    Math.abs(state.time - beforeClose.time) < 1.5,
    `playback resumes from saved position (${beforeClose.time.toFixed(2)}s → ${state.time.toFixed(2)}s)`
  )
  await page.screenshot({ path: path.join(outputDir, '05-restored.png') })

  await app.close()

  if (failures > 0) {
    throw new Error(`${failures} renderer error(s) were logged`)
  }

  console.log('\nAll Electron checks passed.\n')
} catch (error) {
  failures += 1
  console.error(`\nFAILED: ${error.message}\n`)
  process.exitCode = 1
} finally {
  if (launchedApp) await launchedApp.close().catch(() => undefined)
  updateServer.closeAllConnections?.()
  await new Promise((resolve) => updateServer.close(resolve))
  await fs.rm(work, { recursive: true, force: true }).catch(() => undefined)
}
