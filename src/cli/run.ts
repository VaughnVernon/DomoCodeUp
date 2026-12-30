import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { GenerationError } from '../generator/GeneratedFile'
import { generateContext } from '../generator/generate'
import type { ContextSpecification } from '../specification/ContextSpecification'
import { NotOverwritten, domainOf, generateInto, verify } from '../project/generateInto'
import { ManifestError } from '../project/manifest'
import { API_VARIABLE, KEY_VARIABLE, NotReadable, type DomainAnswer, domainIdIn, isNotRead, keyProblem, readDomain } from './domo'
import { tellDisagreement, tellOutcome, tellReadiness, tellVerified } from './tell'

const HELP = `Domo CodeUp! generates microservices or a modular monolith from Domo Modeler's models.

  domo-codeup check [directory]      What the models still need. Writes nothing.
  domo-codeup generate [directory]   Generate the code, or generate it again after the models change.
  domo-codeup verify [directory]     Check that no generated file was changed. Needs no key and no network.
  domo-codeup version
  domo-codeup help

The directory is the project's: this one, unless you name another.

  --domain <address or id>   The Domain to read: the address of its CodeUp! page in Domo Modeler, in quotes, or its id.
                             Needed the first time. After that, codeup.json has it.

"check" and "generate" ask for your CodeUp! key, and never store it. Create one in Domo Modeler, under Account, Tools.
Where nobody can be asked, such as in CI, set ${KEY_VARIABLE}. For a Domo Modeler elsewhere, set ${API_VARIABLE}.`

/** What a command needs of the world, so that a test can stand in for it. */
export interface World {
  readonly say: (text: string) => void
  readonly env: NodeJS.ProcessEnv
  readonly fetch: typeof fetch
  /** Asks without echoing. Missing when nobody is there to answer. */
  readonly askSecret?: (question: string) => Promise<string | undefined>
}

/** One command. Answers the exit code: 0 when all is well, 1 when something needs attention, 2 when it was asked wrongly. */
export async function run([command, ...rest]: readonly string[], version: string, world: World): Promise<number> {
  // Names in the models are someone's typing, and must not be able to control the terminal.
  const say = (text: string) => world.say(text.replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/g, ''))
  switch (command) {
    case 'check':
    case 'generate':
    case 'verify': {
      const asked = argumentsIn(rest, command !== 'verify')
      if (!asked) return usage(say)
      try {
        if (command !== 'verify') return await (command === 'check' ? check : generate)(asked, { ...world, say })
        const { text, good } = tellVerified(verify(resolve(asked.directory)))
        say(text)
        return good ? 0 : 1
      } catch (error) {
        if (error instanceof GenerationError) say(`${error.message}\n\nNothing was written.`)
        else if (error instanceof ManifestError || error instanceof NotReadable || error instanceof NotOverwritten) say(error.message)
        else throw error
        return 1
      }
    }
    case 'version':
    case '--version':
    case '-v':
      say(version)
      return 0
    case undefined:
    case 'help':
    case '--help':
    case '-h':
      say(HELP)
      return 0
    default:
      return usage(say)
  }
}

interface Asked {
  readonly directory: string
  readonly domain?: string
}

function argumentsIn(args: readonly string[], domain: boolean): Asked | undefined {
  try {
    const { positionals, values } = parseArgs({ args: [...args], allowPositionals: true, options: domain ? { domain: { type: 'string' } } : {} })
    if (positionals.length > 1) return undefined
    return { directory: positionals[0] ?? '.', ...(typeof values.domain === 'string' && { domain: values.domain }) }
  } catch {
    return undefined
  }
}

async function check(asked: Asked, world: World): Promise<number> {
  const { contexts, documents } = await read(asked, world)
  world.say(contexts.map((each) => (isNotRead(each) ? `${each.context.name}: ${each.problem.message}` : tellReadiness(each.context.name, each.readiness))).join('\n\n\n'))
  if (isNotRead(documents)) world.say(`\nThe ADR Logs and Glossaries: ${documents.problem.message}`)
  const disagreements = disagreementsIn(contexts.flatMap((each) => (isNotRead(each) || !each.specification?.threads.length ? [] : [each.specification])))
  for (const each of disagreements) world.say(`\n\n${each}`)
  return !disagreements.length && contexts.every((each) => !isNotRead(each) && each.readiness.items.every(({ level }) => level !== 'needed')) && !isNotRead(documents) ? 0 : 1
}

async function generate(asked: Asked, world: World): Promise<number> {
  const { domain, contexts, documents } = await read(asked, world)
  const specifications = contexts.flatMap((each) => (!isNotRead(each) && each.specification?.threads.length ? [each.specification] : []))
  const left = contexts.filter((each) => isNotRead(each) || !each.specification?.threads.length)
  for (const each of left) world.say(`${isNotRead(each) ? `${each.context.name}: ${each.problem.message}` : tellReadiness(each.context.name, each.readiness)}\n`)
  if (!specifications.length) {
    world.say('Nothing was written.')
    return 1
  }
  const disagreements = disagreementsIn(specifications)
  if (disagreements.length) {
    world.say([...disagreements, 'Nothing was written.'].join('\n\n'))
    return 1
  }
  if (isNotRead(documents)) world.say(`The ADR Logs and Glossaries were left as they are. ${documents.problem.message}\n`)
  world.say(tellOutcome(asked.directory, generateInto(resolve(asked.directory), { domain, specifications, ...(!isNotRead(documents) && { documents }) })))
  return left.length || isNotRead(documents) ? 1 : 0
}

/**
 * What can't be generated, of what the readiness report calls ready. The two follow the same rules, so there is never one unless
 * CodeUp! itself has a gap, and it has to be said as that: the person did all that the report asked.
 */
const disagreementsIn = (specifications: readonly ContextSpecification[]): string[] =>
  specifications.flatMap((specification) => {
    try {
      generateContext(specification)
      return []
    } catch (error) {
      return [tellDisagreement(specification.context.name, error instanceof GenerationError ? error.message : `CodeUp! stopped with an error of its own: ${String(error)}`)]
    }
  })

/** Everything that can be wrong without the key is said before it is asked for. */
async function read({ directory, domain }: Asked, { say, env, fetch, askSecret }: World): Promise<DomainAnswer> {
  const before = domainOf(resolve(directory))
  const given = domain === undefined ? before?.id : domainIdIn(domain)
  if (!given)
    throw new NotReadable(
      domain === undefined
        ? "Which Domain? Open its CodeUp! page in Domo Modeler, and give that page's address in quotes:\n\n  --domain \"https://…/codeup?productId=…&domainId=…\""
        : "That has no Domain in it. Copy the whole address of the Domain's CodeUp! page, and put it in quotes.",
    )
  // Another Domain's documents would replace this one's.
  if (before && before.id !== given) throw new NotReadable(`This project was generated from ${before.name}. Generate another Domain into a project of its own.`)

  const answer = await readDomain(given, await keyFrom(env, say, askSecret), env, fetch)
  if (!answer.contexts.length) throw new NotReadable(`No context of ${answer.domain.name} is marked Generate. Choose one on its CodeUp! page in Domo Modeler.`)
  return answer
}

async function keyFrom(env: NodeJS.ProcessEnv, say: World['say'], askSecret: World['askSecret']): Promise<string> {
  const set = env[KEY_VARIABLE]?.trim()
  if (set) {
    const problem = keyProblem(set)
    if (problem) throw new NotReadable(`${KEY_VARIABLE}: ${problem}`)
    return set
  }
  for (let attempt = 0; askSecret && attempt < 3; attempt++) {
    const answer = await askSecret('CodeUp! key (it will not be shown): ')
    if (!answer) break
    const problem = keyProblem(answer)
    if (!problem) return answer
    say(problem)
  }
  throw new NotReadable(`A CodeUp! key is needed. Create one in Domo Modeler, under Account, Tools.${askSecret ? '' : ` Nobody can be asked for it here, so set ${KEY_VARIABLE}.`}`)
}

function usage(say: (text: string) => void): number {
  say(HELP)
  return 2
}
