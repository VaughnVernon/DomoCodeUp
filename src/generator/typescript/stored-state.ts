import type { Module } from './modules'

/** What `domo-tactical` does not have yet: the base of an Aggregate that stores its state (D16). The same in every project. */
export const storedState: readonly Module[] = [
  {
    path: 'src/stored-state/DataOf',
    header: '',
    uses: [],
    body: `/** What is left of a type once it has been stored: its data, without its functions. */
export type DataOf<T> = T extends (...args: never[]) => unknown
  ? never
  : T extends readonly (infer ITEM)[]
    ? readonly DataOf<ITEM>[]
    : T extends object
      ? { [KEY in keyof T as T[KEY] extends (...args: never[]) => unknown ? never : KEY]: DataOf<T[KEY]> }
      : T`,
  },
  {
    path: 'src/stored-state/StoredStateEntity',
    header: '',
    uses: ['src/stored-state/DataOf'],
    body: `/**
 * The base of an Aggregate that stores its current state, and still emits Domain Events (D16).
 *
 * The state and its Events are saved in one write. Neither counts as having happened until that write succeeds.
 *
 * This belongs in \`domo-tactical\`, beside \`EventSourcedEntity\`. It is here until it is accepted there.
 */
export abstract class StoredStateEntity<STATE> extends EntityActor {
  private current: DataOf<STATE> | undefined
  private version = 0

  protected constructor(
    private readonly store: DocumentStore,
    private readonly documentType: string,
    private readonly documentId: string,
  ) {
    super()
  }

  /**
   * A copy of the state as last saved; undefined until something is saved. A handler may change the copy freely:
   * nothing it does counts until \`save\`.
   */
  protected state(): STATE | undefined {
    return this.current === undefined ? undefined : this.revive(structuredClone(this.current))
  }

  /** The state from its stored data, which has none of its types' functions. */
  protected abstract revive(data: DataOf<STATE>): STATE

  /** Runs before any other message, because the mailbox delivers in order. */
  override async start(): Promise<void> {
    await this.restore()
  }

  protected override async restore(): Promise<void> {
    const read = await this.store.read<DataOf<STATE>>(this.documentId, this.documentType)
    if (read.outcome.success && read.state !== null) {
      this.current = read.state
      this.version = read.stateVersion
      return
    }
    if (!read.outcome.success && read.outcome.error.result !== 'NotFound') throw read.outcome.error
    this.current = undefined
    this.version = 0
  }

  /** Saves the next state with the Events that explain it. */
  protected async save(next: STATE, events: DomainEvent[]): Promise<void> {
    const written = await this.store.write(this.documentId, this.documentType, next, this.version + 1, events)
    if (!written.outcome.success) {
      const error: StorageException = written.outcome.error
      // Something else saved first. Take its state, so that the caller's next try is judged against the truth.
      if (error.result === 'ConcurrencyViolation') await this.restore()
      throw error
    }
    this.current = next as DataOf<STATE>
    this.version += 1
  }
}`,
  },
]
