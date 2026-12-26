import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

const SRC = join(import.meta.dirname, '../../src')
const files = (readdirSync(SRC, { recursive: true }) as string[]).filter((file) => file.endsWith('.ts'))
const imports = (file: string) =>
  [...readFileSync(join(SRC, file), 'utf8').matchAll(/from '(\.[^']+)'/g)].map((found) =>
    relative(SRC, join(SRC, dirname(file), found[1]!)),
  )

describe('Boundaries', () => {
  it('keeps Ordering to its own code', () => {
    for (const file of files.filter((file) => file.startsWith('ordering/')))
      for (const imported of imports(file)) expect(imported, file).toMatch(/^(ordering|stored-state)\//)
  })

  it('keeps the model free of infrastructure, the application and the Published Language', () => {
    for (const file of files.filter((file) => file.startsWith('ordering/model/')))
      for (const imported of imports(file))
        expect(imported, file).not.toMatch(/infrastructure|application|published-language|consumed-events/)
  })
})
