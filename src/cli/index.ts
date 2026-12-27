#!/usr/bin/env node
import { version } from '../../package.json'
import { run } from './run'

process.exitCode = run(process.argv.slice(2), version, (text) => console.log(text))
