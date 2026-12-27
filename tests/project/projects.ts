import { cpSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative, resolve } from 'node:path'
import { afterAll } from 'vitest'

const made: string[] = []
afterAll(() => made.forEach((directory) => rmSync(directory, { recursive: true, force: true })))

/** An empty project, deleted after the test file. */
export function emptyProject(): string {
  const directory = mkdtempSync(join(tmpdir(), 'codeup-'))
  made.push(directory)
  return directory
}

/** The reference as a project of its own. What it depends on is linked, from `npm ci` there. */
export function referenceProject(): string {
  const directory = emptyProject()
  cpSync('reference', directory, { recursive: true, filter: (path) => !relative('reference', path).startsWith('node_modules') })
  return withDependencies(directory)
}

export function withDependencies(directory: string): string {
  symlinkSync(resolve('reference/node_modules'), join(directory, 'node_modules'), 'dir')
  return directory
}
