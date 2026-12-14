import { promises as fs } from 'node:fs'
import path from 'node:path'

interface StoreFile {
  version: 1
  roots: string[]
}

export class RootStore {
  constructor(private readonly filePath: string) {}

  async read(): Promise<string[]> {
    try {
      const raw = await fs.readFile(this.filePath, 'utf8')
      const parsed: unknown = JSON.parse(raw)
      if (Array.isArray(parsed)) {
        return parsed.filter((entry): entry is string => typeof entry === 'string')
      }
      if (parsed && typeof parsed === 'object') {
        const roots = (parsed as StoreFile).roots
        if (Array.isArray(roots)) {
          return roots.filter((entry): entry is string => typeof entry === 'string')
        }
      }
      return []
    } catch {
      return []
    }
  }

  async write(roots: string[]): Promise<void> {
    const unique = [...new Set(roots.map((root) => path.resolve(root)))]
    const payload: StoreFile = { version: 1, roots: unique }
    await fs.mkdir(path.dirname(this.filePath), { recursive: true })
    await fs.writeFile(this.filePath, `${JSON.stringify(payload, null, 2)}\n`, 'utf8')
  }

  async add(rootPaths: string[]): Promise<string[]> {
    const existing = await this.read()
    const merged = [...existing]
    for (const rootPath of rootPaths) {
      const resolved = path.resolve(rootPath)
      if (!merged.includes(resolved)) merged.push(resolved)
    }
    await this.write(merged)
    return merged
  }

  async remove(rootPath: string): Promise<string[]> {
    const resolved = path.resolve(rootPath)
    const remaining = (await this.read()).filter((entry) => path.resolve(entry) !== resolved)
    await this.write(remaining)
    return remaining
  }
}
