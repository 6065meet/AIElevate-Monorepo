import type { JsonSchemaFileEntity } from './utils/JsonSchemaFileEntity'

export interface Paths {
  // Input schemas directory, where JSON schema files are located
  INPUT_SCHEMAS_DIR: string
  // /!\ Be careful with this path, the script will delete this folder!
  SRC_SCHEMAS_DIR: string
  // Optional: Folders to exclude from schema processing (relative to INPUT_SCHEMAS_DIR)
  EXCLUDED_FOLDERS?: string[]
}

/**
 * Record of all JSON schema files.
 * Key is the relative file path.
 */
export interface SchemasRecord {
  [key: string]: JsonSchemaFileEntity
}
