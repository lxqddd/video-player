import { mkdir, readFile } from 'node:fs/promises'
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

console.log(`Generated app icon and ${outputs.length} PWA icons.`)
