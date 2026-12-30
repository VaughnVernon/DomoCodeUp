import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { PassThrough } from 'node:stream'
import { describe, expect, it, vi } from 'vitest'
import { run, type World } from '../../src/cli/run'
import { readSecret } from '../../src/cli/secret'
import { documents, ordering } from '../generator/ordering'
import { emptyProject } from '../project/projects'

const KEY = 'dcu_a-key_of-Nobody'
const DOMAIN = 'domain_docs_ordering_v41851'
const PAGE = `https://modeler.test/codeup?productId=p1&domainId=${DOMAIN}`
const MARK = 'only-in-the-models'

const context = { logicalId: ordering().context.logicalId, name: 'Ordering' }
const needed = { key: 'k', level: 'needed', threads: ['t'], modelId: 'm', message: 'Say where reason comes from.', remedy: 'open' }
const answer = (over: object = {}, ofContext: object = {}) => ({
  formatVersion: '1.0',
  domain: { id: DOMAIN, name: 'Ordering' },
  contexts: [{ context, specification: ordering(), readiness: { ready: ['Place Order'], items: [] }, ...ofContext }],
  documents: documents(),
  ...over,
})

/** Runs a command against a Domo Modeler that gives this answer. */
async function command(args: string[], body: unknown = answer(), { status = 200, ...world }: Partial<World> & { status?: number } = {}) {
  const said: string[] = []
  const get = vi.fn<typeof fetch>(async () => (typeof body === 'string' ? new Response(body, { status }) : Response.json(body, { status })))
  const code = await run(args, '1.2.3', { say: (text) => said.push(text), env: { DOMOMODELER_TOKEN: KEY }, fetch: get, ...world })
  expect(said.join('\n')).not.toContain(KEY)
  return { code, said: said.join('\n'), get }
}

describe('generate', () => {
  it('writes the project, and needs only the key the next time', async () => {
    const project = emptyProject()
    const first = await command(['generate', project, '--domain', PAGE])
    expect(first).toMatchObject({ code: 0, said: expect.stringContaining('created.') })
    const [[url, init]] = first.get.mock.calls as [[string, RequestInit]]
    expect(url).toBe(`https://api-modeler.domo.tools/api/v1/codeup/domains/${DOMAIN}?format=1`)
    expect(init).toMatchObject({ headers: { Authorization: `Bearer ${KEY}` }, redirect: 'error' })
    expect(readFileSync(join(project, 'src/ordering/model/events.ts'), 'utf8')).toBe(readFileSync('reference/src/ordering/model/events.ts', 'utf8'))

    expect(await command(['generate', project])).toMatchObject({ code: 0, said: expect.stringContaining('nothing to change') })
  })

  it('writes neither the key nor the specification', async () => {
    const project = emptyProject()
    const specification = ordering() as any
    // Nothing is generated from a scenario's id.
    specification.threads[0].scenarios[0].id = MARK
    await command(['generate', project, '--domain', DOMAIN], answer({}, { specification }))
    const all = (readdirSync(project, { recursive: true, withFileTypes: true })).filter((each) => each.isFile()).map((each) => readFileSync(join(each.parentPath, each.name), 'utf8')).join('\n')
    expect(all).toContain('PlaceOrder')
    for (const secret of [KEY, MARK, 'domo-codeup/context']) expect(all).not.toContain(secret)
  })

  it('writes nothing for a context that is not ready, and says what it needs', async () => {
    const project = emptyProject()
    const { code, said } = await command(['generate', project, '--domain', DOMAIN], answer({}, { specification: null, readiness: { ready: [], items: [needed] } }))
    expect([code, readdirSync(project)]).toEqual([1, []])
    expect(said).toContain('Say where reason comes from.')
    expect(said).toContain('Nothing was written.')
  })

  it('leaves the documents that are there when they could not be read', async () => {
    const project = emptyProject()
    await command(['generate', project, '--domain', DOMAIN])
    const { code, said } = await command(['generate', project], answer({ documents: { problem: { code: 'not-now', message: 'Try again in a moment.' } } }))
    expect(code).toBe(1)
    expect(said).toContain('left as they are. Try again in a moment.')
    expect(existsSync(join(project, 'docs/glossary/ordering-glossary.md'))).toBe(true)
  })

  it('stops for a generated file that was changed, and for what it does not generate yet', async () => {
    const project = emptyProject()
    await command(['generate', project, '--domain', DOMAIN])
    writeFileSync(join(project, 'src/ordering/model/events.ts'), '// Changed')
    expect(await command(['generate', project])).toMatchObject({ code: 1, said: expect.stringContaining('Someone changed a file') })
    const specification = { ...ordering(), settings: { ...ordering().settings, language: 'java' } }
    expect(await command(['generate', emptyProject(), '--domain', DOMAIN], answer({}, { specification }))).toMatchObject({ code: 1, said: expect.stringContaining('Nothing was written.') })
  })

  it('says that the report and the generator disagree, and never that the person missed something', async () => {
    const wrong = ordering() as any
    const total = wrong.contracts.find(({ name }: any) => name === 'OrderPlaced').fields.find(({ name }: any) => name === 'totalInCents')
    total.type.primitive = 'string'
    const endless = ordering() as any
    endless.types.push({ logicalId: 'part', name: 'Part', kind: 'valueObject', fields: [{ id: 'inner', name: 'inner', type: { kind: 'element', logicalId: 'part' }, holds: 'one', traits: [] }], functions: [] })
    for (const [specification, words] of [
      [wrong, 'The contract OrderPlaced 2.0.0 has totalInCents as string, and in OrderPlaced it is long.'],
      [endless, 'Part needs exactly one Part inside it'],
      // Not something that it was written to refuse.
      [{ ...ordering(), screens: undefined }, 'an error of its own'],
    ] as const) {
      const project = emptyProject()
      for (const asked of ['check', 'generate']) {
        const { code, said } = await command([asked, project, '--domain', DOMAIN], answer({}, { specification }))
        expect([code, readdirSync(project)]).toEqual([1, []])
        expect(said).toContain("The readiness report says that Ordering is ready, and CodeUp! can't generate it:")
        expect(said).toContain(words)
        expect(said).toContain('a gap in CodeUp!, and not something that you missed')
      }
    }
  })

  it('does not put another Domain into the same project', async () => {
    const project = emptyProject()
    await command(['generate', project, '--domain', DOMAIN])
    const { code, said, get } = await command(['generate', project, '--domain', 'domain_other'])
    expect([code, get.mock.calls]).toEqual([1, []])
    expect(said).toContain('generated from Ordering')
  })
})

describe('check', () => {
  it('says what is ready, and writes nothing', async () => {
    const project = emptyProject()
    expect(await command(['check', project, '--domain', DOMAIN])).toMatchObject({ code: 0, said: expect.stringContaining('Ordering is ready to generate') })
    expect(readdirSync(project)).toEqual([])
  })

  it('fails a build when something is needed, or could not be read', async () => {
    expect(await command(['check', '--domain', DOMAIN], answer({}, { readiness: { ready: ['Place Order'], items: [needed] } }))).toMatchObject({ code: 1 })
    const contexts = [{ context, problem: { code: 'unavailable', message: "Something selected isn't available to you." } }]
    expect(await command(['check', '--domain', DOMAIN], answer({ contexts }))).toMatchObject({ code: 1, said: "Ordering: Something selected isn't available to you." })
    expect(await command(['check', '--domain', DOMAIN], answer({ contexts: [] }))).toMatchObject({ code: 1, said: expect.stringContaining('marked Generate') })
  })

  it("can't be made to control the terminal by a name in the models", async () => {
    const items = [{ ...needed, message: 'Name \u001b[2J\u009b2Jthis.' }]
    expect((await command(['check', '--domain', DOMAIN], answer({}, { readiness: { ready: [], items } }))).said).not.toMatch(/[\u001b\u009b]/)
  })
})

describe('The Domain and the key', () => {
  it('are not asked of Domo Modeler until both could be right', async () => {
    for (const [args, env, said] of [
      [['check'], { DOMOMODELER_TOKEN: KEY }, 'Which Domain?'],
      [['check', '--domain', 'https://modeler.test/dashboard'], { DOMOMODELER_TOKEN: KEY }, 'no Domain in it'],
      [['check', '--domain', '../users'], { DOMOMODELER_TOKEN: KEY }, 'no Domain in it'],
      [['check', '--domain', DOMAIN], {}, 'set DOMOMODELER_TOKEN'],
      [['check', '--domain', DOMAIN], { DOMOMODELER_TOKEN: 'dcd_secret' }, 'CodeDig! key'],
      [['check', '--domain', DOMAIN], { DOMOMODELER_TOKEN: KEY, DOMOMODELER_API_URL: 'http://api.test' }, 'https address'],
    ] as const) {
      const outcome = await command([...args], answer(), { env })
      expect(outcome).toMatchObject({ code: 1, said: expect.stringContaining(said) })
      expect(outcome.said).not.toContain('dcd_secret')
      expect(outcome.get).not.toHaveBeenCalled()
    }
  })

  it('asks for the key again after a bad paste, and never repeats what was pasted', async () => {
    const askSecret = vi.fn().mockResolvedValueOnce('hunter2 and more').mockResolvedValueOnce(KEY)
    const { code, said } = await command(['check', '--domain', DOMAIN], answer(), { env: {}, askSecret })
    expect([code, askSecret.mock.calls.length]).toEqual([0, 2])
    expect(said).not.toContain('hunter2')
  })

  it("says why in Domo Modeler's words, or that it could not be reached", async () => {
    const args = ['check', '--domain', DOMAIN]
    expect((await command(args, { error: 'This key has been revoked.', code: 'TOKEN_REVOKED' }, { status: 401 })).said).toBe('This key has been revoked.')
    expect((await command(args, { error: 'This key is not recognized.', code: 'TOKEN_UNKNOWN' }, { status: 401 })).said).toContain('DOMOMODELER_API_URL')
    expect((await command(args, '<html>', { status: 502 })).said).toContain('(502)')
    expect((await command(args, '<html>')).said).toContain('not what this version')
    expect((await command(args, answer(), { fetch: () => Promise.reject(new Error(KEY)) })).said).toContain('could not be reached')
  })
})

describe('A secret', () => {
  const typed = async (...chunks: string[]) => {
    const [input, output] = [new PassThrough(), new PassThrough()]
    const interrupt = vi.fn()
    const answered = readSecret(input, output, 'Key: ', interrupt)
    for (const chunk of chunks) input.emit('data', chunk)
    return { answer: await answered, shown: String(output.read()), interrupt }
  }

  it('is read without being shown, however it arrives', async () => {
    expect(await typed('dcu_x', 'y\u007f', 'z\r')).toMatchObject({ answer: 'dcu_xz', shown: 'Key: \n' })
    expect((await typed('\u001b[200~dcu_\nab\u001b[2', '01~\r')).answer).toBe('dcu_ab')
    expect((await typed('\r')).answer).toBeUndefined()
  })

  it('can be interrupted', async () => {
    const { answer, interrupt } = await typed('dcu_\u0003')
    expect([answer, interrupt.mock.calls.length]).toEqual([undefined, 1])
  })
})
