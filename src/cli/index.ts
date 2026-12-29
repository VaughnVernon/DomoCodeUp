#!/usr/bin/env node
import { version } from '../../package.json'
import { run } from './run'
import { readSecret } from './secret'

const { env, stdin, stderr } = process
process.exitCode = await run(process.argv.slice(2), version, {
  say: (text) => console.log(text),
  env,
  fetch,
  ...(stdin.isTTY && { askSecret: (question: string) => readSecret(stdin, stderr, question) }),
})
