import type { GeneratedFile } from '../GeneratedFile'
import lock from './new-project-lock.json'

/**
 * What npm installs for a new project's `package.json`: npm 10.9 can't work it out for itself. A test compares the two.
 * After changing a version there, run `npx npm@11 install --package-lock-only` beside a new project's `package.json`, and copy the result
 * to `new-project-lock.json`.
 */
export const LOCK = 'package-lock.json'

/** What a new project needs. The user's from then on: created when missing, and never changed. */
export const projectFiles = (name: string): GeneratedFile[] =>
  Object.entries({
    'package.json': `${JSON.stringify(
      {
        name,
        private: true,
        version: '0.0.0',
        type: 'module',
        scripts: { typecheck: 'tsc --noEmit', test: 'vitest run' },
        dependencies: DEPENDENCIES,
        devDependencies: { '@types/node': '22.20.8', typescript: '5.9.3', vitest: '4.1.12' },
      },
      null,
      2,
    )}\n`,
    [LOCK]: `${JSON.stringify({ ...lock, name, packages: { ...lock.packages, '': { ...lock.packages[''], name } } }, null, 2)}\n`,
    'tsconfig.json': `${JSON.stringify(
      {
        compilerOptions: {
          target: 'ES2022',
          module: 'ES2022',
          lib: ['ES2022'],
          types: ['node'],
          moduleResolution: 'bundler',
          strict: true,
          noUnusedLocals: true,
          noUnusedParameters: true,
          noImplicitOverride: true,
          exactOptionalPropertyTypes: true,
          skipLibCheck: true,
          noEmit: true,
        },
        include: ['src', 'tests'],
      },
      null,
      2,
    )}\n`,
    'vitest.config.ts': `import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    // The actor runtime logs a good deal. Show it only for a test that fails.
    silent: 'passed-only',
  },
})
`,
    '.gitignore': 'node_modules/\ndist/\ncoverage/\n',
  }).map(([path, content]) => ({ path, content, owner: 'user', elements: [] }))

/** What generated code imports. `domo-actors` has the same `uuidv7`, so this adds nothing to install. */
export const DEPENDENCIES: Readonly<Record<string, string>> = { 'domo-actors': '1.2.4', 'domo-tactical': '0.5.1', uuidv7: '1.2.1' }
