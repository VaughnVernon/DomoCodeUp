import { resolve } from 'node:path'
import { verify } from '../project/generateInto'
import { ManifestError } from '../project/manifest'
import { tellVerified } from './tell'

const HELP = `Domo CodeUp! generates microservices or a modular monolith from Domo Modeler's models.

  domo-codeup verify [directory]   Check that no generated file was changed. Needs no key and no network.
  domo-codeup check                What the models still need. Not available yet.
  domo-codeup generate             Generate the code. Not available yet.
  domo-codeup version
  domo-codeup help`

/** One command. Answers the exit code. */
export function run([command, ...rest]: readonly string[], version: string, say: (text: string) => void): number {
  switch (command) {
    case 'verify': {
      const [directory, ...others] = rest
      if (others.length || directory?.startsWith('-')) return usage(say)
      try {
        const { text, good } = tellVerified(verify(resolve(directory ?? '.')))
        say(text)
        return good ? 0 : 1
      } catch (error) {
        if (!(error instanceof ManifestError)) throw error
        say(error.message)
        return 1
      }
    }
    // Both read the models through Domo Modeler, which does not serve them to this CLI yet (Phase 2 in the plan).
    case 'check':
    case 'generate':
      say(`"${command}" is not available yet: Domo Modeler does not supply a context's models to this version.`)
      return 1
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

function usage(say: (text: string) => void): number {
  say(HELP)
  return 2
}
