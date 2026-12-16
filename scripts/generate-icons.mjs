import { execFileSync } from 'node:child_process'
import { mkdir, readFile, rm } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'

const root = process.cwd()
const svg = await readFile(path.join(root, 'build/icon.svg'))
const iconsDir = path.join(root, 'src/renderer/public/icons')

await mkdir(iconsDir, { recursive: true })

await sharp(svg, { density: 384 }).resize(1024, 1024).png().toFile(path.join(root, 'build/icon.png'))

const outputs = [
  { size: 192, name: 'icon-192.png' },
  { size: 512, name: 'icon-512.png' },
  { size: 512, name: 'icon-maskable-512.png' },
  { size: 180, name: 'apple-touch-icon.png' }
]

for (const output of outputs) {
  await sharp(svg, { density: 384 })
    .resize(output.size, output.size)
    .png()
    .toFile(path.join(iconsDir, output.name))
}

const trayGeometry = `
  <defs>
    <mask id="tray-bite">
      <rect width="36" height="36" fill="#fff"/>
      <circle cx="21.87" cy="16.98" r="10.02" fill="#000"/>
    </mask>
  </defs>
  <circle cx="18" cy="18.2" r="12.8" fill="%FILL%" mask="url(#tray-bite)"/>
  <path d="M19.7 14.46 25.34 17.41 19.7 20.37Z" fill="%PAPER%" stroke="%PAPER%" stroke-width="1.16" stroke-linejoin="round"/>
  <path d="M29.1 7.95C29.29 9.02 29.69 9.42 30.76 9.61C29.69 9.8 29.29 10.2 29.1 11.27C28.91 10.2 28.51 9.8 27.44 9.61C28.51 9.42 28.91 9.02 29.1 7.95Z" fill="%PAPER%"/>
`

// macOS menu bar template: pure black with alpha, inverted by the system.
const trayTemplateSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36">${trayGeometry
  .replaceAll('%FILL%', '#000')
  .replaceAll('%PAPER%', '#000')}</svg>`

// Coloured tray mark for Windows / Linux taskbars.
const trayColorSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36">
  <defs>
    <linearGradient id="tray-moon" x1="4" y1="4" x2="30" y2="32" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#ffd896"/>
      <stop offset="0.5" stop-color="#efa842"/>
      <stop offset="1" stop-color="#bd7420"/>
    </linearGradient>
  </defs>
  ${trayGeometry.replace('%FILL%', 'url(#tray-moon)').replaceAll('%PAPER%', '#fffaf0')}
</svg>`

await sharp(Buffer.from(trayTemplateSvg), { density: 384 })
  .resize(36, 36)
  .png()
  .toFile(path.join(root, 'build/trayTemplate@2x.png'))
await sharp(Buffer.from(trayTemplateSvg), { density: 384 })
  .resize(18, 18)
  .png()
  .toFile(path.join(root, 'build/trayTemplate.png'))
await sharp(Buffer.from(trayColorSvg), { density: 384 })
  .resize(32, 32)
  .png()
  .toFile(path.join(root, 'build/tray.png'))

if (process.platform === 'darwin') {
  const iconset = path.join(root, 'build/icon.iconset')
  await rm(iconset, { recursive: true, force: true })
  await mkdir(iconset, { recursive: true })
  const specs = [
    ['icon_16x16.png', 16],
    ['icon_16x16@2x.png', 32],
    ['icon_32x32.png', 32],
    ['icon_32x32@2x.png', 64],
    ['icon_128x128.png', 128],
    ['icon_128x128@2x.png', 256],
    ['icon_256x256.png', 256],
    ['icon_256x256@2x.png', 512],
    ['icon_512x512.png', 512],
    ['icon_512x512@2x.png', 1024]
  ]
  for (const [name, size] of specs) {
    await sharp(svg, { density: 384 })
      .resize(size, size)
      .png()
      .toFile(path.join(iconset, name))
  }
  execFileSync('iconutil', ['-c', 'icns', iconset, '-o', path.join(root, 'build/icon.icns')])
  await rm(iconset, { recursive: true, force: true })
  console.log('Generated build/icon.icns')
}

console.log(`Generated app icon, ${outputs.length} PWA icons, tray icons and icns.`)
