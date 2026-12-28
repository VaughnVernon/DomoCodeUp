import type { ContextSpecification, FieldSpec, FieldSource, Trait, TypeRef } from '../../src/specification/ContextSpecification'

const primitive = (name: string) => ({ kind: 'primitive', name }) as TypeRef
const element = (logicalId: string): TypeRef => ({ kind: 'element', logicalId })
const field = (id: string, type: TypeRef | string, more: Partial<FieldSpec> & { traits?: Trait[] } = {}): FieldSpec => ({
  id,
  name: id.split('.').at(-1)!,
  type: typeof type === 'string' ? primitive(type) : type,
  holds: 'one',
  traits: [],
  ...more,
})
const from = (element: string, ...path: string[]): FieldSource => ({ element, path })
const envelope = (of: string): FieldSpec[] => [
  field(`${of}.id`, 'Id', { traits: ['derived', 'functional', 'id', 'readOnly'], origin: { kind: 'generated' } }),
  field(`${of}.namespace`, 'type', { traits: ['functional', 'readOnly'] }),
  field(`${of}.version`, 'version', { traits: ['functional', 'readOnly'] }),
  field(`${of}.occurredOn`, 'timestamp', { traits: ['derived', 'readOnly'], origin: { kind: 'clock' } }),
]
const contract = (name: string, fields: [string, string][]) => ({
  name,
  version: '1.0.0',
  category: 'event' as const,
  status: 'Published' as const,
  namespace: 'Library.Lending',
  fields: [['id', 'string'], ['namespace', 'type'], ['occurredOn', 'timestamp'], ...fields].map(([name, primitive]) => ({ name: name!, type: { primitive: primitive! }, many: false })),
})

/**
 * A made-up library's lending, with what Ordering does not have: two Aggregates, a reaction, rules, a View of some Events from
 * both and with nothing about who may see it, names with spaces, and Fields whose names clash with what code has already.
 */
export const lending = (): ContextSpecification => ({
  format: 'domo-codeup/context',
  formatVersion: '1.0',
  context: { logicalId: 'ctx', name: 'Book Lending Context' },
  settings: { language: 'typescript', deployment: 'monolith', persistence: 'stored-state' },
  sources: [],
  otherContexts: [{ logicalId: 'members', name: 'Members' }],
  types: [
    { logicalId: 'condition', name: 'Condition', kind: 'enum', values: [{ id: 'v1', name: 'Good' }, { id: 'v2', name: "Reader's Copy" }] },
    {
      logicalId: 'period',
      name: 'Loan Period',
      kind: 'valueObject',
      purpose: 'How long a loan is.\n\nA second paragraph, with a */ in it.',
      specification: 'At most 30 days.\n\n```domo\ndays: int\n```',
      fields: [
        field('period.days', 'int', { traits: ['readOnly'] }),
        field('period.note', 'string', { traits: ['optional', 'readOnly'] }),
        field('period.default', 'boolean', { traits: ['readOnly'], defaultValue: false }),
      ],
      functions: [{ id: 'f1', name: 'extend', parameters: [{ id: 'p1', name: 'days', type: primitive('int'), holds: 'one' }], returns: { type: element('period'), holds: 'one' } }],
    },
    {
      logicalId: 'terms',
      name: 'Terms',
      kind: 'record',
      fields: [field('terms.period', element('period'), { traits: ['readOnly'] }), field('terms.conditions', element('condition'), { holds: 'set', traits: ['optional', 'readOnly'] })],
      functions: [],
    },
  ],
  aggregates: [
    {
      logicalId: 'loan',
      name: 'Loan',
      identity: 'loan.loanId',
      fields: [
        field('loan.loanId', 'Id', { traits: ['id', 'readOnly'] }),
        field('loan.copyId', 'Id', { traits: ['readOnly'] }),
        field('loan.terms', element('terms')),
        field('loan.previous', element('terms'), { traits: ['optional'] }),
        field('loan.history', element('terms'), { holds: 'list', traits: ['optional'] }),
      ],
      functions: [{ id: 'f2', name: 'isOverdue', parameters: [{ id: 'p2', name: 'on', type: primitive('timestamp'), holds: 'one' }], returns: { type: primitive('boolean'), holds: 'one' } }],
    },
    { logicalId: 'copy', name: 'Copy', identity: 'copy.copyId', fields: [field('copy.copyId', 'Id', { traits: ['id', 'readOnly'] }), field('copy.onLoan', 'boolean')], functions: [] },
  ],
  streams: [],
  services: [
    {
      logicalId: 'standing',
      name: 'Member Standing',
      purpose: 'Knows who may borrow.',
      commands: ['lend'],
      functions: [
        { id: 'f8', name: 'may borrow', parameters: [{ id: 'p8', name: 'on', type: primitive('timestamp'), holds: 'one' }], returns: { type: primitive('boolean'), holds: 'one' } },
        { id: 'f9', name: 'remember', parameters: [] },
      ],
    },
  ],
  commands: [
    {
      logicalId: 'lend',
      name: 'Lend Copy',
      aggregate: 'loan',
      emits: ['lent'],
      fields: [
        field('lend.copyId', 'Id', { mappedFrom: [from('desk', 'desk.copyId')] }),
        field('lend.terms', element('terms'), { origin: { kind: 'loaded', note: 'the policy of the branch' }, mappedFrom: [{ element: 'desk', parts: [{ to: ['terms.period', 'period.days'], from: ['desk.days'] }] }] }),
        field('lend.type', 'string', { traits: ['optional'] }),
      ],
    },
    {
      logicalId: 'mark',
      name: 'Mark On Loan',
      aggregate: 'copy',
      identifiedBy: 'mark.copyId',
      emits: ['marked'],
      fields: [field('mark.copyId', 'Id', { mappedFrom: [from('onLent', 'onLent.copyId')] })],
    },
    {
      logicalId: 'stop',
      name: 'Stop',
      aggregate: 'copy',
      identifiedBy: 'stop.copyId',
      emits: ['stopped'],
      fields: [field('stop.copyId', 'Id', { mappedFrom: [from('memberListener', 'ml.copyId')] }), field('stop.why', 'string', { traits: ['optional'], mappedFrom: [from('memberListener', 'ml.why')] })],
    },
  ],
  events: [
    {
      logicalId: 'lent',
      name: 'Copy Lent',
      aggregate: 'loan',
      receivedBy: ['members'],
      contract: { name: 'CopyLent', version: '1.0.0' },
      fields: [...envelope('lent'), field('lent.copyId', 'Id', { mappedFrom: [from('lend', 'lend.copyId')] }), field('lent.days', 'int', { mappedFrom: [from('lend', 'lend.terms', 'terms.period', 'period.days')] }), field('lent.note', 'string', { traits: ['optional'] })],
    },
    { logicalId: 'marked', name: 'Copy Marked', aggregate: 'copy', receivedBy: [], fields: [field('marked.copy', 'Id', { mappedFrom: [from('mark', 'mark.copyId')] })] },
    { logicalId: 'stopped', name: 'Copy Stopped', aggregate: 'copy', receivedBy: [], fields: [field('stopped.copyId', 'Id'), field('stopped.why', 'string', { traits: ['optional'] })] },
  ],
  consumedEvents: [
    { logicalId: 'left', name: 'Member Left', from: 'members', fields: [field('left.copyId', 'Id'), field('left.reason', 'string', { traits: ['optional'] })] },
    { logicalId: 'barred', name: 'Member Barred', from: 'members', fields: [field('barred.copyId', 'Id'), field('barred.level', 'int')] },
  ],
  views: [
    {
      logicalId: 'shelf',
      name: 'Shelf',
      projectedFrom: ['lent', 'marked'],
      fields: [
        field('shelf.copyId', 'Id', { traits: ['id'], mappedFrom: [from('lent', 'lent.copyId'), from('marked', 'marked.copy')] }),
        field('shelf.period', element('period'), { traits: ['optional'], mappedFrom: [{ element: 'lent', parts: [{ to: ['period.days'], from: ['lent.days'] }, { to: ['period.note'], from: ['lent.note'] }] }] }),
        field('shelf.since', 'timestamp', { traits: ['optional'], mappedFrom: [from('lent', 'lent.occurredOn')] }),
        field('shelf.label', 'string', { traits: ['derived', 'optional'], origin: { kind: 'calculated' } }),
      ],
    },
  ],
  screens: [{ logicalId: 'desk', name: 'Desk', fields: [field('desk.copyId', 'Id'), field('desk.days', 'int')], shows: ['shelf'], issues: ['lend'], usedBy: ['Librarian'] }],
  automations: [
    {
      logicalId: 'memberListener',
      name: 'MemberListener',
      kind: 'messageListener',
      receives: ['left', 'barred'],
      issues: ['stop'],
      fields: [
        field('ml.copyId', 'Id', { mappedFrom: [from('left', 'left.copyId'), from('barred', 'barred.copyId')] }),
        field('ml.why', 'string', { traits: ['optional'], mappedFrom: [from('left', 'left.reason')] }),
        field('ml.level', 'int', { traits: ['optional'], mappedFrom: [from('barred', 'barred.level')] }),
      ],
    },
  ],
  policies: [
    { logicalId: 'onLent', name: 'Mark When Lent', kind: 'reaction', receives: ['lent'], issues: ['mark'], fields: [field('onLent.copyId', 'Id', { mappedFrom: [from('lent', 'lent.copyId')] })] },
    { logicalId: 'limit', name: 'Loan Limit', kind: 'rule', commands: ['lend'], definition: 'Five at a time.', functions: [{ id: 'f3', name: 'isSatisfiedBy', parameters: [{ id: 'p3', name: 'loans', type: element('terms'), holds: 'list' }], returns: { type: primitive('boolean'), holds: 'one' } }] },
    { logicalId: 'plainRule', name: 'No Reference Books', kind: 'rule', commands: ['lend'], definition: 'They stay in the library.', functions: [] },
    { logicalId: 'shelving', name: 'Shelving', kind: 'projection', receives: ['lent'], projects: 'shelf', definition: 'What is where.' },
  ],
  contracts: [contract('CopyLent', [['copyId', 'string'], ['days', 'int'], ['note', 'string']])],
  threads: [
    {
      id: 't1',
      name: 'Lend a Copy',
      modelId: 'm',
      elements: ['desk', 'lend', 'loan', 'lent'],
      scenarios: [
        {
          id: 's1',
          name: "Lends a reader's copy",
          kind: 'command',
          given: [],
          when: { element: 'lend', values: { 'lend.copyId': 'copy-1', 'lend.terms': { period: { days: 14 }, conditions: ["Reader's Copy"] } } },
          then: { outcome: 'events', events: [{ element: 'lent', values: { 'lent.copyId': 'copy-1', 'lent.days': 14 } }] },
        },
        { id: 's2', name: 'Refuses a long loan', kind: 'command', given: [{ element: 'lent', values: { 'lent.copyId': 'copy-1', 'lent.days': 30 } }], when: { element: 'lend', values: { 'lend.copyId': 'copy-1' } }, then: { outcome: 'refused', reason: 'Too "long".' } },
      ],
    },
    {
      id: 't2',
      name: 'Mark a Copy',
      modelId: 'm',
      elements: ['lent', 'onLent', 'mark', 'copy', 'marked'],
      scenarios: [{ id: 's3', name: 'Ignores one marked', kind: 'command', given: [{ element: 'marked', values: { 'marked.copy': 'copy-1' } }], when: { element: 'mark', values: { 'mark.copyId': 'copy-1' } }, then: { outcome: 'ignored' } }],
    },
    { id: 't3', name: 'Stop', modelId: 'm', elements: ['left', 'barred', 'memberListener', 'stop', 'stopped'], scenarios: [] },
    { id: 't4', name: 'See the Shelf', modelId: 'm', elements: ['shelf', 'desk'], scenarios: [{ id: 's4', name: 'On loan', kind: 'view', given: [{ element: 'lent', values: { 'lent.copyId': 'copy-1', 'lent.days': 14 } }], then: { element: 'shelf', values: { 'shelf.copyId': 'copy-1', 'shelf.period': { days: 14 } } } }] },
  ],
  leftOut: [],
})
