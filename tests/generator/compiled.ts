import { join } from 'node:path'
import ts from 'typescript'

/** What the TypeScript compiler says of a project, with the strict settings that it was generated with. */
export function errorsIn(directory: string): string[] {
  const { config } = ts.readConfigFile(join(directory, 'tsconfig.json'), ts.sys.readFile)
  const { fileNames, options } = ts.parseJsonConfigFileContent(config, ts.sys, directory)
  return ts.getPreEmitDiagnostics(ts.createProgram(fileNames, options)).map(({ file, start, messageText }) => {
    const at = file && start !== undefined ? `${file.fileName.slice(directory.length + 1)}:${file.getLineAndCharacterOfPosition(start).line + 1} ` : ''
    return at + ts.flattenDiagnosticMessageText(messageText, ' ')
  })
}
