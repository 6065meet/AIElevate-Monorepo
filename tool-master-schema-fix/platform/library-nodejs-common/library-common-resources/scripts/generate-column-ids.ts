#!/usr/bin/env tsx
/// <reference types="node" />
/**
 * Code generator for column ID constants
 *
 * Scans validator files containing FieldsMetadata and generates type-safe
 * constant arrays for AllColumnIds, SortableColumnIds, and FilterableColumnIds
 * in separate .generated.ts files.
 *
 * This prevents drift between metadata and manually maintained arrays.
 *
 * Usage: npm run generate:column-ids
 */

import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as ts from 'typescript'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

interface FieldMetadata {
  columnId: string
  sortable: boolean
  filterable: boolean
}

interface FileMetadata {
  filePath: string
  metadataName: string
  prefix: string
  fields: FieldMetadata[]
  hasTypeHelpers: boolean
}

/**
 * Parse a TypeScript file and extract field metadata
 */
function extractMetadataFromFile(filePath: string): FileMetadata | null {
  const sourceCode = readFileSync(filePath, 'utf-8')
  const sourceFile = ts.createSourceFile(
    filePath,
    sourceCode,
    ts.ScriptTarget.Latest,
    true
  )

  let metadata: FileMetadata | null = null
  let hasTypeHelpers = false

  function visit(node: ts.Node) {
    // Check for type helper definitions
    if (ts.isTypeAliasDeclaration(node)) {
      const typeName = node.name.getText(sourceFile)
      if (
        typeName === 'AllColumnIds' ||
        typeName === 'SortableColumnIds' ||
        typeName === 'FilterableColumnIds'
      ) {
        hasTypeHelpers = true
      }
    }

    // Look for: export const XxxFieldsMetadata = { ... } as const
    if (
      ts.isVariableStatement(node) &&
      node.modifiers?.some(m => m.kind === ts.SyntaxKind.ExportKeyword)
    ) {
      const declaration = node.declarationList.declarations[0]
      if (
        declaration &&
        ts.isVariableDeclaration(declaration) &&
        declaration.name.getText(sourceFile).endsWith('FieldsMetadata')
      ) {
        const metadataName = declaration.name.getText(sourceFile)
        const prefix = metadataName.replace('FieldsMetadata', '')

        const initializer = declaration.initializer
        if (initializer && ts.isAsExpression(initializer)) {
          const objectLiteral = initializer.expression
          if (ts.isObjectLiteralExpression(objectLiteral)) {
            const fields: FieldMetadata[] = []

            objectLiteral.properties.forEach(prop => {
              if (ts.isPropertyAssignment(prop)) {
                const fieldName = ts.isStringLiteralLike(prop.name)
                  ? prop.name.text
                  : prop.name.getText(sourceFile)
                const fieldConfig = prop.initializer
                if (ts.isObjectLiteralExpression(fieldConfig)) {
                  let columnId = ''
                  let sortable = false
                  let filterable = false

                  fieldConfig.properties.forEach(configProp => {
                    if (ts.isPropertyAssignment(configProp)) {
                      const propName = configProp.name.getText(sourceFile)
                      const value = configProp.initializer

                      if (
                        propName === 'columnId' &&
                        ts.isStringLiteral(value)
                      ) {
                        columnId = value.text
                      } else if (
                        propName === 'sortable' &&
                        (value.kind === ts.SyntaxKind.TrueKeyword ||
                          value.kind === ts.SyntaxKind.FalseKeyword)
                      ) {
                        sortable = value.kind === ts.SyntaxKind.TrueKeyword
                      } else if (
                        propName === 'filterable' &&
                        (value.kind === ts.SyntaxKind.TrueKeyword ||
                          value.kind === ts.SyntaxKind.FalseKeyword)
                      ) {
                        filterable = value.kind === ts.SyntaxKind.TrueKeyword
                      }
                    }
                  })

                  if (!columnId) {
                    columnId = deriveColumnIdFromFieldName(fieldName)
                  }

                  if (columnId) {
                    fields.push({ columnId, sortable, filterable })
                  }
                }
              }
            })

            metadata = {
              filePath,
              metadataName,
              prefix,
              fields,
              hasTypeHelpers
            }
          }
        }
      }
    }

    ts.forEachChild(node, visit)
  }

  visit(sourceFile)
  return metadata
}

function deriveColumnIdFromFieldName(fieldName: string): string {
  const segments = fieldName.match(/[a-zA-Z0-9]+/g)

  if (!segments || segments.length === 0) {
    return fieldName
  }

  return segments
    .map((segment, index) => {
      const normalized = segment.toLowerCase()

      if (index === 0) {
        return normalized
      }

      return normalized.charAt(0).toUpperCase() + normalized.slice(1)
    })
    .join('')
}

/**
 * Generate the column ID constant arrays in a separate .generated.ts file
 */
function generateColumnIdsFile(metadata: FileMetadata): string {
  const { prefix, fields, hasTypeHelpers } = metadata

  const allColumnIds = fields.map(f => `'${f.columnId}'`).join(',\n  ')
  const sortableColumnIds = fields
    .filter(f => f.sortable)
    .map(f => `'${f.columnId}'`)
    .join(',\n  ')
  const filterableColumnIds = fields
    .filter(f => f.filterable)
    .map(f => `'${f.columnId}'`)
    .join(',\n  ')

  // Get the base filename without extension
  const baseName = basename(metadata.filePath, '.ts')

  // Import type helpers only if they exist in the source file
  const typeImports = hasTypeHelpers
    ? `import type {
  AllColumnIds,
  FilterableColumnIds,
  SortableColumnIds
} from './${baseName}'

`
    : ''

  const satisfiesClause = hasTypeHelpers
    ? ' satisfies readonly AllColumnIds[]'
    : ''
  const sortableSatisfiesClause = hasTypeHelpers
    ? ' satisfies readonly SortableColumnIds[]'
    : ''
  const filterableSatisfiesClause = hasTypeHelpers
    ? ' satisfies readonly FilterableColumnIds[]'
    : ''

  return `/**
 * 🤖 AUTO-GENERATED FILE - DO NOT EDIT MANUALLY
 *
 * This file is automatically generated by the column-ids code generator.
 * Any manual changes will be overwritten on the next generation.
 *
 * To regenerate: npm run generate:column-ids
 *
 * Source: ${baseName}.ts
 */

${typeImports}/**
 * All column IDs derived from ${metadata.metadataName}
 */
export const ${prefix}AllColumnIds = [
  ${allColumnIds}
] as const${satisfiesClause}

/**
 * Sortable column IDs derived from ${metadata.metadataName}
 */
export const ${prefix}SortableColumnIds = [
  ${sortableColumnIds}
] as const${sortableSatisfiesClause}

/**
 * Filterable column IDs derived from ${metadata.metadataName}
 */
export const ${prefix}FilterableColumnIds = [
  ${filterableColumnIds}
] as const${filterableSatisfiesClause}
`
}

/**
 * Main function
 */
function main() {
  const validatorsDir = join(__dirname, '..', 'src', 'validators', 'domains')

  if (!existsSync(validatorsDir)) {
    console.error(`Validators directory not found: ${validatorsDir}`)
    process.exit(1)
  }

  console.log('🔍 Scanning for FieldsMetadata definitions...\n')

  let filesProcessed = 0
  let filesGenerated = 0

  function scanDirectory(dir: string): void {
    const entries = readdirSync(dir, { withFileTypes: true })

    for (const entry of entries) {
      const fullPath = join(dir, entry.name)

      if (entry.isDirectory()) {
        scanDirectory(fullPath)
      } else if (
        entry.isFile() &&
        entry.name.endsWith('.ts') &&
        !entry.name.endsWith('.generated.ts')
      ) {
        const metadata = extractMetadataFromFile(fullPath)
        if (metadata && metadata.fields.length > 0) {
          filesProcessed++
          console.log(`📝 Processing ${relative(validatorsDir, fullPath)}`)
          console.log(
            `   Found ${metadata.metadataName} with ${metadata.fields.length} fields`
          )

          // Generate the .generated.ts file
          const generatedContent = generateColumnIdsFile(metadata)
          const dir = dirname(fullPath)
          const baseName = basename(fullPath, '.ts')
          const generatedFilePath = join(dir, `${baseName}.generated.ts`)

          writeFileSync(generatedFilePath, generatedContent, 'utf-8')
          filesGenerated++

          console.log(
            `   ✅ Generated ${relative(validatorsDir, generatedFilePath)}\n`
          )
        }
      }
    }
  }

  scanDirectory(validatorsDir)

  console.log(
    `\n✨ Done! Processed ${filesProcessed} files, generated ${filesGenerated} .generated.ts files.`
  )
}

main()
