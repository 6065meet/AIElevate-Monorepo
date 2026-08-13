import * as path from 'node:path'
import { ROOT_DIR, SRC_DIR } from '../utils/paths'
import type { Paths } from './types'
import { logger } from './utils/logger'
import { cleanResourcesSchemasDir } from './utils/paths'
import {
  listSchemas,
  writeResourcesSchemaIndex,
  writeZodValidators
} from './utils/schemas'

const paths: Paths = {
  INPUT_SCHEMAS_DIR: path.join(ROOT_DIR, '..', '..', 'library-schemas-common'),
  SRC_SCHEMAS_DIR: path.join(SRC_DIR, 'schemas'),
  // Add folders to exclude from processing (relative to INPUT_SCHEMAS_DIR)
  EXCLUDED_FOLDERS: ['virgo']
}

/**
 * Main function to generate Zod validators.
 */
export function generateZodValidators(): void {
  try {
    cleanResourcesSchemasDir(paths)
    const schemasRecord = listSchemas(paths)
    writeZodValidators(paths, schemasRecord)
    writeResourcesSchemaIndex(paths, schemasRecord)
  } catch (err) {
    logger.error(
      'Some error occurred while generating Zod validators.',
      String(err)
    )
    process.exit(1)
  }
}
