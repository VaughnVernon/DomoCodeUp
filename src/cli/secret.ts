type SecretInput = NodeJS.ReadableStream & { isRaw?: boolean; setRawMode?: (raw: boolean) => unknown }

const PASTE_START = '\u001b[200~'
const PASTE_END = '\u001b[201~'

/**
 * A secret typed or pasted at the terminal, with nothing echoed: not even asterisks, which tell its length. Read raw, as
 * CodeDig! does, since `readline` redraws a paste and leaks where it ends. Undefined when there is no answer.
 */
export function readSecret(
  input: SecretInput,
  output: NodeJS.WritableStream,
  question: string,
  interrupt: () => void = () => void process.kill(process.pid, 'SIGINT'),
): Promise<string | undefined> {
  return new Promise((resolve) => {
    const wasRaw = Boolean(input.isRaw)
    let [answer, pending, pasting] = ['', '', false]

    const finish = (value: string | undefined) => {
      input.removeListener('data', onData)
      input.setRawMode?.(wasRaw)
      input.pause()
      output.write('\n')
      resolve(value?.trim() || undefined)
    }
    const onData = (chunk: Buffer | string) => {
      const text = pending + chunk.toString()
      pending = ''
      for (let i = 0; i < text.length; i++) {
        const ch = text[i]!
        if (ch === '\u001b') {
          const rest = text.slice(i)
          const sequence = /^\u001b(\[[0-?]*[ -/]*[@-~]|O.)/.exec(rest)?.[0]
          if (sequence) {
            if (sequence === PASTE_START) pasting = true
            if (sequence === PASTE_END) pasting = false
            i += sequence.length - 1
          } else if (/^\u001b(\[[0-?]*[ -/]*|O)?$/.test(rest)) {
            // Split across two reads.
            pending = rest
            break
          }
        } else if (ch === '\r' || ch === '\n') {
          // A line break in a paste is part of what was copied.
          if (!pasting) return finish(answer)
        } else if (ch === '\u0003') {
          finish(undefined)
          return interrupt()
        } else if (ch === '\u0004') {
          if (!answer) return finish(undefined)
        } else if (ch === '\u007f' || ch === '\b') answer = answer.slice(0, -1)
        else if (ch === '\u0015') answer = ''
        else if (ch >= ' ') answer += ch
      }
    }
    input.setRawMode?.(true)
    output.write(question)
    input.on('data', onData)
    input.resume()
  })
}
