import type { Outcome, verify } from '../project/generateInto'
import type { ReadinessReport } from '../specification/ContextSpecification'

/** What was written, then what the person should know. */
export function tellOutcome(project: string, { created, updated, removed, notes }: Outcome): string {
  const counts = [
    [created.length, 'created'],
    [updated.length, 'updated'],
    [removed.length, 'removed'],
  ].flatMap(([count, what]) => (count ? [`${count} ${what}`] : []))
  const handlers = created.filter((path) => path.includes('/handlers/'))
  return [
    counts.length ? `${project}: ${counts.join(', ')}.` : `${project}: nothing to change.`,
    ...(handlers.length ? [`Yours to write:\n${handlers.map((path) => `  ${path}`).join('\n')}`] : []),
    ...notes,
    ...(handlers.length ? [`${handlers.length === 1 ? 'That handler is' : `Those ${handlers.length} files are`} yours to write. To have Claude Code write ${handlers.length === 1 ? 'it' : 'them'}, run \`claude\` in ${project}, then \`/codeup\`, or \`/codeup\` and the name of a Thread.`] : []),
  ].join('\n\n')
}

/** The readiness report, in the dashboard's own words (D46). */
export function tellReadiness(context: string, { ready, items }: ReadinessReport): string {
  const said = (level: 'needed' | 'suggested', title: string) => {
    const own = items.filter((item) => item.level === level)
    return own.length ? [`${title}\n${own.map(({ message, result }) => `  - ${message}${result ? ` ${result}` : ''}`).join('\n')}`] : []
  }
  return [
    ready.length ? `${context} is ready to generate: ${ready.length} ${ready.length === 1 ? 'Thread' : 'Threads'}.` : `${context} has no Thread that is ready yet.`,
    ...said('needed', 'Needed for the others:'),
    ...said('suggested', 'Suggested:'),
  ].join('\n\n')
}

/** A context that the readiness report calls ready, and that can't be generated. */
export const tellDisagreement = (context: string, problem: string): string =>
  [
    `The readiness report says that ${context} is ready, and CodeUp! can't generate it:`,
    problem.split('\n').map((each) => `  ${each}`).join('\n'),
    'The report should have said so. That is a gap in CodeUp!, and not something that you missed. Please report it to Domo, with the words above. ' +
      'If they name something that you can change in Domo Modeler, that gets you past it for now.',
  ].join('\n\n')

export function tellVerified(found: ReturnType<typeof verify>): { readonly text: string; readonly good: boolean } {
  if (!found) return { text: 'There is no codeup.json here, so nothing has been generated.', good: false }
  const { checked, changed, missing } = found
  if (!changed.length && !missing.length) return { text: `All ${checked} generated files are as CodeUp! wrote them.`, good: true }
  const listed = (title: string, paths: readonly string[]) => (paths.length ? [`${title}\n${paths.map((path) => `  ${path}`).join('\n')}`] : [])
  return {
    text: [
      ...listed('Changed since CodeUp! wrote them:', changed),
      ...listed('Missing:', missing),
      'Your code goes in `handlers`. To change what is generated, change the models and generate again.',
    ].join('\n\n'),
    good: false,
  }
}
