import ts from 'typescript'
import { describe, expect, it } from 'vitest'
import { GenerationError } from '../../src/generator/GeneratedFile'
import { generateContext } from '../../src/generator/generate'
import { generateInto } from '../../src/project/generateInto'
import { emptyProject, withDependencies } from '../project/projects'
import { errorsIn } from './compiled'
import { contextOf, contractCases } from './contractCases'

const cases = contractCases()
const caseNamed = (name: string) => contextOf(cases.find((each) => each.name === name)!, 'Cases')
/** What a published Event becomes, by running the code that was generated. */
async function published(name: string, event: object): Promise<any> {
  const { content } = generateContext(caseNamed(name)).find(({ path }) => path.endsWith('infrastructure/published-language.ts'))!
  const { outputText } = ts.transpileModule(content, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 } })
  return (await import(`data:text/javascript,${encodeURIComponent(outputText)}`)).toPublished(event)
}

describe('What the readiness report and the generator agree on', () => {
  it.each(cases.filter(({ expect }) => expect !== 'ready'))('$name: is refused, with what is wrong', (each) => {
    let error: unknown
    try {
      generateContext(contextOf(each, 'Cases'))
    } catch (thrown) {
      error = thrown
    }
    expect(error).toBeInstanceOf(GenerationError)
    for (const word of each.expect) expect((error as Error).message).toMatch(new RegExp(`\\b${word}\\b`))
  })

  it('is generated for every other case, and compiles', () => {
    const project = withDependencies(emptyProject())
    const ready = cases.filter(({ expect }) => expect === 'ready')
    expect(ready.length).toBeGreaterThan(10)
    generateInto(project, { specifications: ready.map((each, at) => contextOf(each, `Case ${at}`)) })
    expect(errorsIn(project)).toEqual([])
  })
})

describe('A contract', () => {
  it('has its version in its name only where two of it are used', () => {
    const text = (name: string) => generateContext(caseNamed(name)).find(({ path }) => path.endsWith('contracts/published-language.ts'))!.content
    expect(text('Two versions of one contract, for two Events')).toMatch(/interface Part_1_0_0 \{[\s\S]*interface Part_1_1_0 \{[\s\S]*part: Part_1_0_0[\s\S]*part: Part_1_1_0/)
    expect(text('A type with Fields, and a contract of it')).toContain('interface Part {')
  })

  it('is written all the way in, with a List of itself', async () => {
    const part = { size: 1, parts: [{ size: 2, parts: [] }, { size: 3, parts: [{ size: 4, parts: [] }] }] }
    expect((await published('A contract with a List of itself', { type: 'Opened', part })).part).toEqual(part)
  })

  it('leaves out what is missing, at any depth', async () => {
    expect((await published('An Optional Field inside another contract', { type: 'Opened', part: { size: 1 } })).part).toStrictEqual({ size: 1 })
    expect(await published('An Optional type with Fields', { type: 'Opened' })).toStrictEqual({ type: 'Opened', version: '1.0.0' })
    expect((await published('An Optional type with Fields', { type: 'Opened', part: { size: 1 } })).part).toEqual({ size: 1 })
  })

  it('says everything that is wrong at once', () => {
    const wrong = { name: '', events: { Opened: { a: 'long', b: 'string' } }, contracts: { 'event Opened 1.0.0': { a: 'string', c: 'string' } }, expect: [] }
    expect(() => generateContext(contextOf(wrong, 'Cases'))).toThrow("The contract Opened 1.0.0 has a as string, and in Opened it is long.\nThe contract Opened 1.0.0 has c, and Opened doesn't.")
  })
})
