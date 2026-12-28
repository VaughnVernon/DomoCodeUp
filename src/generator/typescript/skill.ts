import type { GeneratedFile } from '../GeneratedFile'
import skill from './skill.md?raw'

/** How Claude Code writes the handlers, when the user asks it to. It is the same for every project, and holds nothing from the models (D10). */
export const skillFile: GeneratedFile = { path: '.claude/skills/codeup/SKILL.md', content: skill, owner: 'codeup', elements: [] }
