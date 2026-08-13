import { readdirSync, readFileSync, statSync } from 'node:fs'
import * as path from 'node:path'
import jsonSchemaToZod, { type JsonSchemaObject } from 'json-schema-to-zod'
import camelCase from 'lodash.camelcase'
import { ROOT_DIR } from '../../utils/paths'
import type { Paths, SchemasRecord } from '../types'
import { camelCaseZodCode } from './format'
import { JsonSchemaFileEntity } from './JsonSchemaFileEntity'
import { logger } from './logger'
import { writeFile } from './paths'

/**
 * Lists all JSON schema files recursively and returns a record of JsonSchemaFileEntity.
 */
export function listSchemas(paths: Paths): SchemasRecord {
  const excludedFolders = paths.EXCLUDED_FOLDERS || []

  /**
   * Checks if a path is within any excluded folder.
   */
  function isExcluded(fullPath: string): boolean {
    const relPath = path.relative(paths.INPUT_SCHEMAS_DIR, fullPath)
    return excludedFolders.some(excludedFolder => {
      const normalizedExcluded = path.normalize(excludedFolder)
      const normalizedRel = path.normalize(relPath)
      return (
        normalizedRel === normalizedExcluded ||
        normalizedRel.startsWith(normalizedExcluded + path.sep)
      )
    })
  }

  function walk(dir: string): string[] {
    const entries = readdirSync(dir)
    let files: string[] = []
    for (const entry of entries) {
      const fullPath = path.join(dir, entry)

      // Skip excluded folders
      if (isExcluded(fullPath)) {
        logger.log(
          `Skipping excluded path: ${path.relative(paths.INPUT_SCHEMAS_DIR, fullPath)}`
        )
        continue
      }

      if (statSync(fullPath).isDirectory()) {
        files = files.concat(walk(fullPath))
      } else if (entry.endsWith('.json')) {
        files.push(fullPath)
      }
    }
    return files
  }

  const schemaFiles = walk(paths.INPUT_SCHEMAS_DIR)
  const schemasRecord: SchemasRecord = {}

  for (const filePath of schemaFiles) {
    const relPath = path.relative(paths.INPUT_SCHEMAS_DIR, filePath)
    const content = JSON.parse(readFileSync(filePath, 'utf-8'))

    const schemaEntity = new JsonSchemaFileEntity({
      relPath,
      content
    })

    schemasRecord[relPath] = schemaEntity
  }

  return schemasRecord
}

/**
 * Write Zod validators from JSON schemas and writes them to the output folder.
 */
export async function writeZodValidators(
  paths: Paths,
  schemasRecord: SchemasRecord
): Promise<void> {
  for (const schemaEntity of Object.values(schemasRecord)) {
    const zodContent = generateZodCode(schemaEntity, schemasRecord)

    const outputPath = path.join(
      paths.SRC_SCHEMAS_DIR,
      schemaEntity.categoryName,
      schemaEntity.tsFileName
    )

    writeFile(outputPath, zodContent)

    logger.log(
      `Generated validator for ${schemaEntity.relPath} at ${path.relative(ROOT_DIR, outputPath)}`
    )
  }
}

/**
 * Generates Zod code from a JSON schema entity.
 */
export function generateZodCode(
  schemaEntity: JsonSchemaFileEntity,
  schemasRecord: SchemasRecord
): string {
  const tsSchemasImports = new Set<string>()

  try {
    let zodCode = jsonSchemaToZod(schemaEntity.content, {
      name: schemaEntity.name,
      module: 'esm',
      type: false,
      /**
       * Custom parser override to handle external references and imports.
       * If the schema node is an external reference, it will be replaced with the corresponding Zod schema.
       */
      parserOverride: schemaNode => {
        // Accept additional properties to be more flexible by default given the dynamic nature of some objects.
        // If you want to be more strict for a given validator, just extends by adding `.strict()` but do that for good reasons.
        schemaNode.additionalProperties = undefined

        // If the schema is an object without no properties defined, we define it as an empty object
        if (
          schemaNode.type === 'object' &&
          schemaNode.properties === undefined
        ) {
          schemaNode.properties = {}
        }

        // If the schema is an object with empty properties, allow additionalProperties
        if (
          schemaNode.type === 'object' &&
          schemaNode.properties &&
          !Object.keys(schemaNode.properties).length
        ) {
          schemaNode.additionalProperties = true
        }

        return (
          _handleEsDateEpochFormat(schemaNode) ||
          _linkOtherSchema(
            schemaNode,
            schemaEntity,
            schemasRecord,
            tsSchemasImports
          )
        )
      }
    })

    // appends TS imports
    if (tsSchemasImports.size) {
      zodCode = `${Array.from(tsSchemasImports).join('\n')}\n${zodCode}`
    }

    // header
    zodCode =
      [
        '/**',
        ` * Generated Zod validator for ${schemaEntity.relPath}`,
        ' * This file is auto-generated, do not edit manually.',
        '*/',
        '',
        ''
      ].join('\n') + zodCode

    // format the Zod code to camelCase
    zodCode = camelCaseZodCode(zodCode)

    return zodCode
  } catch (error) {
    logger.error(`Error processing schema ${schemaEntity.relPath}:`, error)
    throw error
  }
}

/**
 * Write export statements in the index file at the root of generated schemas.
 */
export function writeResourcesSchemaIndex(
  paths: Paths,
  schemasRecord: SchemasRecord
): void {
  const schemaEntities = Object.values(schemasRecord)
  const nameCounts = schemaEntities.reduce<Record<string, number>>(
    (acc, schemaEntity) => {
      acc[schemaEntity.name] = (acc[schemaEntity.name] ?? 0) + 1
      return acc
    },
    {}
  )

  const schemaIndexEntries = schemaEntities.map(schemaEntity => {
    const isDuplicateName = nameCounts[schemaEntity.name] > 1

    return {
      importAlias: schemaEntity.camelCasedName,
      importPath: ['.', schemaEntity.exportPath].join('/'),
      exportName: schemaEntity.name,
      validatorName: isDuplicateName
        ? schemaEntity.camelCasedName
        : schemaEntity.name,
      typeName: isDuplicateName
        ? schemaEntity.upperCasedName
        : capitalize(schemaEntity.name)
    }
  })

  const importLines = schemaIndexEntries
    .map(
      schemaIndexEntry =>
        `import * as ${schemaIndexEntry.importAlias} from '${schemaIndexEntry.importPath}'`
    )
    .join('\n')

  const allSchemasProperties = schemaIndexEntries
    .map(
      schemaIndexEntry =>
        `  ${schemaIndexEntry.validatorName}: ${schemaIndexEntry.importAlias}.${schemaIndexEntry.exportName}`
    )
    .join(',\n')

  const typeExports = schemaIndexEntries
    .map(
      schemaIndexEntry =>
        `  export type ${schemaIndexEntry.typeName} = Validators['${schemaIndexEntry.validatorName}']`
    )
    .join('\n')

  const indexContent = [
    "import type { InferZodSchemas } from '../validators/utils/zod'",
    importLines,
    '',
    'const allSchemas = {',
    allSchemasProperties,
    '}',
    '',
    'export namespace Schemas {',
    '  export const validators = allSchemas',
    '',
    '  type Validators = InferZodSchemas<typeof validators>',
    '',
    typeExports,
    '}'
  ].join('\n')

  writeFile(path.join(paths.SRC_SCHEMAS_DIR, 'index.ts'), indexContent)
}

/**
 * Links other schema references and returns the corresponding Zod schema name.
 */
function _linkOtherSchema(
  schemaNode: JsonSchemaObject,
  schemaEntity: JsonSchemaFileEntity,
  schemasRecord: SchemasRecord,
  tsSchemasImports: Set<string>
): string | undefined {
  if (!schemaNode.$ref || typeof schemaNode.$ref !== 'string') {
    return
  }

  // Split the $ref to handle the optional # part
  const [refPath, fragmentPath] = schemaNode.$ref.split('#')

  const schemaNodeNormalizedRef = path.normalize(
    path.join(schemaEntity.categoryName, refPath)
  )

  const targetSchemaEntity = schemasRecord[schemaNodeNormalizedRef]

  if (!targetSchemaEntity) {
    return
  }

  const targetSchemaName = refPath.replace('.json', '')
  const tsImport = `import { ${targetSchemaEntity.name} } from '${targetSchemaName}'`

  tsSchemasImports.add(tsImport)

  // If there's a fragment path (after #), extract the property name and append it
  if (fragmentPath) {
    // Extract the last part of the path (e.g., "frequency" from "/properties/frequency")
    const pathParts = fragmentPath.split('/').filter(part => part !== '')
    const capturedProperty = pathParts[pathParts.length - 1]

    if (capturedProperty) {
      return `${camelCase(targetSchemaEntity.name)}.shape.${capturedProperty}`
    }
  }

  return camelCase(targetSchemaEntity.name)
}

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1)
}

/**
 * Consider `format: "strict_date_optional_time||epoch_millis"` as datetime string.
 */
function _handleEsDateEpochFormat(
  schemaNode: JsonSchemaObject
): string | undefined {
  if (!schemaNode.format) {
    return
  }

  if (/strict_date_optional_time/.test(schemaNode.format)) {
    const attributes = ['z', 'string()', 'datetime({ offset: true })']

    if (schemaNode.description) {
      attributes.push(`describe(${JSON.stringify(schemaNode.description)})`)
    }

    return attributes.join('.')
  }
}
