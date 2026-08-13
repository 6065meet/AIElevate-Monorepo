import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import * as path from 'node:path'
import type { Paths } from '../types'

/**
 * Cleans the generated schemas in the resources dir.
 */
export function cleanResourcesSchemasDir(paths: Paths) {
  if (existsSync(paths.SRC_SCHEMAS_DIR)) {
    rmSync(paths.SRC_SCHEMAS_DIR, { recursive: true, force: true })
  }

  mkdirSync(paths.SRC_SCHEMAS_DIR, { recursive: true })

  // Readd README.md file
  const readmeContent = `
# Auto-generated Schemas

Do not edit this directory directly. It is auto-generated from the schemas in the library-schemas-common package
with the "npm run build:resources" script.
`
  writeFileSync(path.join(paths.SRC_SCHEMAS_DIR, 'README.md'), readmeContent)
}

/**
 * Writes a file to the specified path, creating directories if necessary.
 */
export function writeFile(filenamePath: string, content: string): void {
  const folder = path.dirname(filenamePath)

  if (!existsSync(folder)) {
    mkdirSync(folder, { recursive: true })
  }

  writeFileSync(path.join(folder, path.basename(filenamePath)), content)
}
