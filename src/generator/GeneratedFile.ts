import type { LogicalId } from '../specification/ContextSpecification'

export interface GeneratedFile {
  /** From the project's root, with `/` between its parts. */
  readonly path: string
  readonly content: string
  /** `codeup`: rewritten on each run. `user`: created when missing, and never touched again (D39). */
  readonly owner: 'codeup' | 'user'
  /** The elements it is generated from, so that a rename can be followed. */
  readonly elements: readonly LogicalId[]
}

/** Something that can't be generated without a guess (D29), or at all yet. The message says what, in the modeler's words. */
export class GenerationError extends Error {
  override readonly name = 'GenerationError'
}
