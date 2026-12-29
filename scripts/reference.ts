import { generateInto } from '../src/project/generateInto'
import { tellOutcome } from '../src/cli/tell'
import { documents, ordering } from '../tests/generator/ordering'

// Generates Ordering into `reference/`, or into the directory that is named: `npm run reference -- ../somewhere`.
const directory = process.argv[2] ?? 'reference'
console.log(tellOutcome(directory, generateInto(directory, { domain: documents().domain, specifications: [ordering()], documents: documents() })))
