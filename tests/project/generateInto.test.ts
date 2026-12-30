import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { run } from '../../src/cli/run'
import { tellOutcome, tellReadiness } from '../../src/cli/tell'
import { generateInto, verify } from '../../src/project/generateInto'
import { documents, ordering } from '../generator/ordering'
import { lending } from '../generator/lending'
import { emptyProject, referenceProject } from './projects'

const HANDLER = 'src/ordering/model/handlers/CancelOrderHandler.ts'
const EVENTS = 'src/ordering/model/events.ts'
const DRAFTS = 'Ordering uses 2 Draft contracts. Publish them when your team is ready.'
const nothing = { created: [], updated: [], removed: [] }

const generate = (project: string, change: (spec: any) => void = () => {}) => {
  const spec = ordering()
  change(spec)
  return generateInto(project, { specifications: [spec], documents: documents() })
}
const read = (project: string, path: string) => readFileSync(join(project, path), 'utf8')
const write = (project: string, path: string, content: string) => {
  mkdirSync(dirname(join(project, path)), { recursive: true })
  writeFileSync(join(project, path), content)
}
/** Every file, with its content and when it was last written. */
const everything = (project: string) =>
  Object.fromEntries(
    (readdirSync(project, { recursive: true }) as string[])
      .filter((path) => !path.startsWith('node_modules') && statSync(join(project, path)).isFile())
      .map((path) => [path, [read(project, path), statSync(join(project, path)).mtimeMs]]),
  )
const named = (group: any[], name: string) => group.find((element) => element.name === name)
/** As Ordering was before these two were published. */
const withDrafts = (spec: any) => {
  for (const name of ['ReservationRecorded', 'BackOrderFillRecorded']) named(spec.contracts, name).status = 'Draft'
}

describe('Generating', () => {
  it('leaves the reference as it is', () => {
    expect(generate(referenceProject())).toEqual({ ...nothing, notes: [] })
  })

  it('changes nothing the second time', () => {
    const project = emptyProject()
    expect(generate(project).created).toContain(EVENTS)
    const before = everything(project)
    expect(generate(project)).toEqual({ ...nothing, notes: [] })
    expect(everything(project)).toEqual(before)
  })

  it('keeps what is in `handlers`, and creates again only what was deleted', () => {
    const project = emptyProject()
    generate(project)
    write(project, 'src/ordering/model/handlers/RecordPaymentHandler.ts', '// Mine')
    write(project, 'src/ordering/model/handlers/helper.ts', '// Mine too')
    const clean = read(project, HANDLER)
    rmSync(join(project, HANDLER))

    expect(generate(project)).toMatchObject({ ...nothing, created: [HANDLER] })
    expect(read(project, HANDLER)).toBe(clean)
    expect(read(project, 'src/ordering/model/handlers/RecordPaymentHandler.ts')).toBe('// Mine')
    expect(read(project, 'src/ordering/model/handlers/helper.ts')).toBe('// Mine too')
  })

  it('writes nothing at all when someone changed a generated file, and names it', () => {
    const project = emptyProject()
    generate(project)
    write(project, EVENTS, `${read(project, EVENTS)}// A change\n`)
    rmSync(join(project, HANDLER))
    const before = everything(project)
    const change = (spec: any) => void (named(spec.events, 'OrderPlaced').purpose = 'Something else.')
    expect(() => generate(project, change)).toThrow(EVENTS)
    expect(everything(project)).toEqual(before)
  })

  it('never writes over a file that it did not generate', () => {
    const project = emptyProject()
    write(project, EVENTS, '// Someone else wrote this')
    expect(() => generate(project)).toThrow('did not generate')
    expect(Object.keys(everything(project))).toEqual([EVENTS])
  })

  it('takes a file with Windows line endings as unchanged', () => {
    const project = emptyProject()
    generate(project)
    write(project, EVENTS, read(project, EVENTS).replace(/\n/g, '\r\n'))
    expect(generate(project)).toMatchObject(nothing)
    expect(verify(project)).toMatchObject({ changed: [], missing: [] })
  })

  it('leaves a project of its own as it is, and says what it lacks', () => {
    const project = emptyProject()
    write(project, 'package.json', '{ "name": "mine", "dependencies": { "domo-actors": "1.2.4" } }')
    expect(generate(project).notes).toContain('The generated code needs what package.json does not have: npm install domo-tactical@0.5.1 uuidv7@1.2.1')
    expect(read(project, 'package.json')).toContain('"mine"')
    expect(existsSync(join(project, 'package-lock.json'))).toBe(false)
  })

  it('locks what a new project installs, under its own name', () => {
    const project = emptyProject()
    generate(project)
    const { name, version, dependencies, devDependencies } = JSON.parse(read(project, 'package.json'))
    const lock = JSON.parse(read(project, 'package-lock.json'))
    expect(lock).toMatchObject({ name, version })
    expect(lock.packages['']).toEqual({ name, version, dependencies, devDependencies })
    for (const [each, exact] of Object.entries({ ...dependencies, ...devDependencies })) expect(lock.packages[`node_modules/${each}`].version).toBe(exact)
  })

  it('leaves the lock file to the user', () => {
    const project = emptyProject()
    generate(project)
    write(project, 'package-lock.json', '{}')
    expect(generate(project)).toMatchObject(nothing)
    expect(read(project, 'package-lock.json')).toBe('{}')
    rmSync(join(project, 'package-lock.json'))
    expect(generate(project)).toMatchObject(nothing)
    expect(existsSync(join(project, 'package-lock.json'))).toBe(false)
  })
})

describe('When the models change', () => {
  it('follows a rename, and says where the handler goes', () => {
    const project = emptyProject()
    generate(project)
    write(project, HANDLER, '// Mine')
    const { created, notes } = generate(project, (spec) => void (named(spec.commands, 'CancelOrder').name = 'StopOrder'))
    expect(created).toContain('src/ordering/model/handlers/StopOrderHandler.ts')
    expect(notes).toContain('CancelOrder is now StopOrder.')
    expect(notes).toContain(`${HANDLER} is for an element that has a new name. Move what you wrote there to src/ordering/model/handlers/StopOrderHandler.ts, then delete it.`)
    expect(read(project, HANDLER)).toBe('// Mine')
  })

  it('removes a generated file that nothing needs now, and keeps a handler', () => {
    const project = emptyProject()
    generate(project)
    const { removed, notes } = generate(project, (spec) => {
      const services = spec.services.splice(0).map(({ logicalId }: any) => logicalId)
      for (const thread of spec.threads) thread.elements = thread.elements.filter((id: string) => !services.includes(id))
    })
    expect(removed).toEqual(['src/ordering/model/services.ts'])
    expect(notes).toContain("src/ordering/infrastructure/handlers/OrderPricingHandler.ts is no longer used. It is yours, so it was kept: delete it when you don't need it.")
  })

  it('keeps a context as it was when one of its Threads is no longer ready', () => {
    const project = emptyProject()
    generate(project)
    const before = everything(project)
    const unready = (spec: any) => {
      const at = spec.threads.findIndex((thread: any) => thread.name === 'Cancel Order by Shopper')
      const [{ id, name }] = spec.threads.splice(at, 1)
      spec.leftOut.push({ id, name })
      named(spec.events, 'OrderPlaced').purpose = 'Something else.'
    }
    const { notes, ...changes } = generate(project, unready)
    expect(changes).toEqual(nothing)
    expect(notes).toEqual(['Ordering is as it was. Cancel Order by Shopper was generated before, and is not ready now. The readiness report says what to do.'])
    expect(everything(project)).toEqual(before)
  })

  it('says which Drafts changed or were published since', () => {
    const project = emptyProject()
    expect(generate(project, withDrafts).notes).toContain(DRAFTS)
    expect(read(project, 'src/ordering/contracts/published-language.ts')).toContain('/** ReservationRecorded 1.1.0. Draft: it can still change until it is published. */')
    const { notes } = generate(project, (spec) => {
      withDrafts(spec)
      named(spec.contracts, 'ReservationRecorded').status = 'Published'
      named(spec.contracts, 'BackOrderFillRecorded').fields.pop()
    })
    expect(notes).toEqual([
      'BackOrderFillRecorded 1.1.0 is a Draft, and has changed since the last run.',
      'ReservationRecorded 1.1.0 has been published since the last run.',
      'Ordering uses 1 Draft contract. Publish it when your team is ready.',
    ])
  })

  it('leaves another context alone', () => {
    const project = emptyProject()
    generate(project)
    generateInto(project, { specifications: [lending()] })
    expect(verify(project)).toMatchObject({ changed: [], missing: [] })
    expect(existsSync(join(project, EVENTS))).toBe(true)
    expect(generate(project)).toMatchObject(nothing)
  })
})

describe('codeup.json', () => {
  it('names the elements, and holds nothing else of the models', () => {
    const project = emptyProject()
    generate(project)
    const manifest = read(project, 'codeup.json')
    expect(manifest).toContain('"OrderPlaced"')
    for (const words of ['Implementing Domain-Driven Design', 'Changed my mind', 'The order is canceled', 'consistency boundary']) expect(manifest).not.toContain(words)
  })

  it('is refused when it is damaged, or names a file outside the project', () => {
    const project = emptyProject()
    generate(project)
    const manifest = JSON.parse(read(project, 'codeup.json'))
    write(project, 'codeup.json', '<<<<<<< HEAD')
    expect(() => generate(project)).toThrow("codeup.json can't be read")
    write(project, 'codeup.json', JSON.stringify({ ...manifest, files: { '../elsewhere.ts': { owner: 'codeup', hash: '' } } }))
    expect(() => generate(project)).toThrow('outside the project')
  })
})

describe('The command', () => {
  const command = async (...args: string[]) => {
    const said: string[] = []
    const code = await run(args, '1.2.3', { say: (text) => said.push(text), env: {}, fetch: () => Promise.reject(new Error('No network here')) })
    return { code, said: said.join('\n') }
  }

  it('verifies a project, with an exit code that a build can use', async () => {
    const project = emptyProject()
    expect(await command('verify', project)).toMatchObject({ code: 1, said: expect.stringContaining('nothing has been generated') })
    generate(project)
    expect(await command('verify', project)).toMatchObject({ code: 0 })
    write(project, HANDLER, '// Mine')
    expect(await command('verify', project)).toMatchObject({ code: 0 })
    write(project, EVENTS, '// Changed')
    rmSync(join(project, 'src/ordering/model/result.ts'))
    const { code, said } = await command('verify', project)
    expect(code).toBe(1)
    expect(said).toContain(`Changed since CodeUp! wrote them:\n  ${EVENTS}`)
    expect(said).toContain('Missing:\n  src/ordering/model/result.ts')
  })

  it('says how it is used', async () => {
    expect(await command('version')).toEqual({ code: 0, said: '1.2.3' })
    expect((await command('nonsense')).code).toBe(2)
    expect((await command('verify', '--fix')).code).toBe(2)
    expect((await command('verify', '--domain', 'd')).code).toBe(2)
    expect((await command('generate', 'one', 'two')).code).toBe(2)
  })

  it('says what was written, and which handlers are to be written', () => {
    const said = tellOutcome('shop', generate(emptyProject(), withDrafts))
    expect(said).toMatch(/^shop: \d+ created\./)
    expect(said).toContain(`Yours to write:\n`)
    expect(said).toContain(`  ${HANDLER}`)
    expect(said).toContain(DRAFTS)
    expect(said.endsWith('To have Claude Code write them, run `claude` in shop, then `/codeup`, or `/codeup` and the name of a Thread.')).toBe(true)
    // Nothing is new, so there is nothing to hand over.
    expect(tellOutcome('shop', generate(referenceProject()))).not.toContain('/codeup')
  })

  it('gives the readiness report in its own words', () => {
    const item = { key: 'k', threads: ['t'], modelId: 'm', remedy: 'open' as const }
    const report = { ready: ['Place Order'], items: [{ ...item, level: 'needed' as const, message: 'Say where reason comes from.', result: 'Then Cancel Order can be generated.' }] }
    expect(tellReadiness('Ordering', report)).toBe('Ordering is ready to generate: 1 Thread.\n\nNeeded for the others:\n  - Say where reason comes from. Then Cancel Order can be generated.')
  })
})

