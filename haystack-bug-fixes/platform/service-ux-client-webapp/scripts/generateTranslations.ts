// biome-ignore-all lint/suspicious/noExplicitAny: This is a script file and use of any is acceptable here

/**
 * Translation File Generator
 *
 * This script processes JSON translation files and generates TypeScript output files:
 *
 * 1. TypeScript translation files: Converts JSON files from `public/locales/{lang}/translation.json`
 *    into typed TypeScript objects at `src/translations/{lang}.ts`.
 *
 * 2. TypeScript mapping file: Analyzes template variables (like {{variable}}) in
 *    translation strings and generates `src/translations/translationInterpolations.ts`
 *    containing a typed mapping of translation keys to their required template variables.
 *
 * The script walks through all JSON translation files, extracts template variables
 * using regex pattern matching, and ensures type safety for i18n usage throughout
 * the application.
 *
 * Usage: npx tsx scripts/generateTranslations.ts
 */

import fs from 'node:fs'
import path from 'node:path'
import { publicDir, srcDir } from './paths'

// Regular expression to match template variables like {{variable}} or {{variable|filter}}
const re = /\{\{\s*([^\s,|}]+)[^}]*\}\}/g

// Regular expression to match $t() translation references like $t(key) or $t(key.nested)
const tRefRegex = /\$t\(([^)]+)\)/g

// Maps translation keys to arrays of template variables used in those translations
type TranslationMapping = Record<string, string[]>

// Validation error tracking
interface ValidationError {
  key: string
  invalidRef: string
  value: string
  type: 'missing' | 'non-string'
}

const validationErrors: ValidationError[] = []

/**
 * Deep merges two objects, with properties from the second object taking precedence
 * Used to create a lookup object that prioritizes current language translations
 * while falling back to default language for missing keys
 */
function deepMerge(base: any, override: any): any {
  if (!base || typeof base !== 'object') return override
  if (!override || typeof override !== 'object') return base

  const result: any = { ...base }

  for (const [key, value] of Object.entries(override)) {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      result[key] = deepMerge(result[key], value)
    } else {
      result[key] = value
    }
  }

  return result
}

/**
 * Recursively walks through a translation object to find all template variables
 */
function walk(obj: any, prefix = '', map: TranslationMapping = {}) {
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k
    if (typeof v === 'string') {
      const set = new Set<string>()
      for (const m of v.matchAll(re)) set.add(m[1])
      // Include all translation keys, even those without template variables
      map[key] = [...set]
    } else if (v && typeof v === 'object' && !Array.isArray(v)) {
      walk(v, key, map)
    }
  }
  return map
}

/**
 * Checks if a key exists in the translation object (supports nested keys)
 */
function keyExists(obj: any, keyPath: string): boolean {
  const keys = keyPath.split('.')
  let current = obj

  for (const key of keys) {
    if (!current || typeof current !== 'object' || !(key in current)) {
      return false
    }
    current = current[key]
  }

  return true
}

/**
 * Recursively validates all $t() references in translation strings
 */
function validateTranslationReferences(
  obj: any,
  allTranslations: any,
  prefix = ''
) {
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k

    if (typeof v === 'string') {
      // Find all $t() references in this string
      const matches = [...v.matchAll(tRefRegex)]

      for (const match of matches) {
        const refKey = match[1].trim()

        // Check if the referenced key exists in the translation object
        if (!keyExists(allTranslations, refKey)) {
          validationErrors.push({
            key,
            invalidRef: refKey,
            value: v,
            type: 'missing'
          })
        } else {
          // Check if the referenced value is a string
          const refValue = getKeyValue(allTranslations, refKey)
          if (typeof refValue !== 'string') {
            validationErrors.push({
              key,
              invalidRef: refKey,
              value: v,
              type: 'non-string'
            })
          }
        }
      }
    } else if (v && typeof v === 'object' && !Array.isArray(v)) {
      validateTranslationReferences(v, allTranslations, key)
    }
  }
}

/**
 * Gets the value for a given translation key path
 */
function getKeyValue(obj: any, keyPath: string): any {
  const keys = keyPath.split('.')
  let current = obj

  for (const key of keys) {
    if (!current || typeof current !== 'object' || !(key in current)) {
      return undefined
    }
    current = current[key]
  }

  return current
}

/**
 * Recursively resolves all $t() references in translation strings
 * Replaces $t(key) with the actual value from the translations object
 */
function resolveTranslationReferences(
  obj: any,
  allTranslations: any,
  prefix = ''
): any {
  if (typeof obj === 'string') {
    // Keep replacing $t() references until there are none left
    let resolved = obj
    let hasRefs = true
    let iterations = 0
    const maxIterations = 20

    while (hasRefs && iterations < maxIterations) {
      hasRefs = false
      resolved = resolved.replace(tRefRegex, (match, refKey) => {
        hasRefs = true
        const trimmedKey = refKey.trim()
        const value = getKeyValue(allTranslations, trimmedKey)

        if (value === undefined) {
          // This should have been caught by validation, but just in case
          console.warn(
            `⚠️  Warning: Could not resolve reference $t(${trimmedKey})`
          )
          return match
        }

        if (typeof value !== 'string') {
          // This should never happen if validation passed, but fail fast if it does
          throw new Error(
            `❌ CRITICAL: $t(${trimmedKey}) resolved to non-string value. ` +
              `Translation references in prose must resolve to strings only. ` +
              `Found: ${typeof value}`
          )
        }
        return value
      })
      iterations++
    }

    if (iterations >= maxIterations) {
      throw new Error(
        `Maximum iterations (${maxIterations}) reached while resolving translation string${prefix ? ` for key "${prefix}"` : ''}: ${obj}`
      )
    }

    return resolved
  }

  if (Array.isArray(obj)) {
    return obj.map(item =>
      resolveTranslationReferences(item, allTranslations, prefix)
    )
  }

  if (obj && typeof obj === 'object') {
    const resolved: any = {}
    for (const [k, v] of Object.entries(obj)) {
      const key = prefix ? `${prefix}.${k}` : k
      resolved[k] = resolveTranslationReferences(v, allTranslations, key)
    }
    return resolved
  }

  return obj
}

/**
 * Converts a language code to a proper TypeScript variable name
 */
function langToVariableName(lang: string): string {
  return `${lang}Translations`
}

// Parse command line arguments for verbose mode
const verbose =
  process.argv.includes('--verbose') || process.argv.includes('-v')

/**
 * Logger utility for conditional verbose output
 */
function log(message: string, isVerbose = false) {
  if (!isVerbose || verbose) {
    console.log(message)
  }
}

/**
 * Cleans up existing generated translation files
 */
function cleanExistingFiles() {
  const translationsSrcDir = path.join(srcDir, 'translations')

  if (!fs.existsSync(translationsSrcDir)) {
    log('📁 No existing translations directory found', true)
    return
  }

  log('🧹 Cleaning existing generated files...', true)

  try {
    // Read all files in the translations directory
    const files = fs.readdirSync(translationsSrcDir)

    // Filter for generated files (those with auto-generated comment)
    const generatedFiles = files.filter(file => {
      if (!file.endsWith('.ts')) return false

      const filePath = path.join(translationsSrcDir, file)
      const content = fs.readFileSync(filePath, 'utf-8')
      return content.includes(
        '// auto-generated by scripts/generateTranslations.ts'
      )
    })

    // Delete generated files
    generatedFiles.forEach(file => {
      const filePath = path.join(translationsSrcDir, file)
      fs.unlinkSync(filePath)
      log(`   🗑️  Removed: ${file}`, true)
    })

    if (generatedFiles.length === 0) {
      log('   ✨ No generated files to clean', true)
    } else {
      log(`   ✅ Cleaned ${generatedFiles.length} generated files`, true)
    }
  } catch (error) {
    console.warn(`⚠️  Warning: Could not clean existing files: ${error}`)
  }
}

/**
 * Generates TypeScript translation file for a specific language
 */
function generateTypeScriptFile(
  lang: string,
  translations: any,
  isDefaultLang: boolean
) {
  const translationsSrcDir = path.join(srcDir, 'translations')
  fs.mkdirSync(translationsSrcDir, { recursive: true })

  const variableName = langToVariableName(lang)
  const tsPath = path.join(translationsSrcDir, `${lang}.ts`)

  let tsContent: string

  if (isDefaultLang) {
    // Default language doesn't need type checking
    tsContent = `// auto-generated by scripts/generateTranslations.ts - Do not edit manually!

export const ${variableName} = ${JSON.stringify(translations, null, 2)} as const;
`
  } else {
    // Non-default languages should conform to DefaultTranslations type
    tsContent = `// auto-generated by scripts/generateTranslations.ts - Do not edit manually!

import type { DefaultTranslations } from '@/src/translations'

export const ${variableName}: DefaultTranslations = ${JSON.stringify(translations, null, 2)};
`
  }

  fs.writeFileSync(tsPath, tsContent)
  log(`   ✓ Created TypeScript file: ${tsPath}`, true)
}

/**
 * Generates the main index file with all translations and types
 */
function generateIndexFile(languages: string[], defaultLang: string) {
  const translationsSrcDir = path.join(srcDir, 'translations')
  const indexPath = path.join(translationsSrcDir, 'index.ts')

  const imports = languages
    .map(
      lang =>
        `import { ${langToVariableName(lang)} } from '@/src/translations/${lang}'`
    )
    .join('\n')

  const allTranslationsObj = languages
    .map(lang => `  ${lang}: ${langToVariableName(lang)}`)
    .join(',\n')

  const indexContent = `// auto-generated by scripts/generateTranslations.ts - Do not edit manually!

${imports}

// Define all supported languages
const languages = [${languages.map(lang => `'${lang}'`).join(', ')}] as const

type Language = (typeof languages)[number]

const defaultLanguage: Language = '${defaultLang}'

export const allTranslations = {
${allTranslationsObj}
} satisfies Record<Language, typeof ${langToVariableName(defaultLang)}>

export type AllTranslations = typeof allTranslations
export type DefaultTranslations = typeof ${langToVariableName(defaultLang)}
export type SupportedLanguage = Language

// Export language configuration
export { languages, defaultLanguage }
`

  fs.writeFileSync(indexPath, indexContent)
  log(`   ✓ Created index file: ${indexPath}`, true)
}

/**
 * Generates the interpolation mapping file
 */
function generateInterpolationMapping(mapping: TranslationMapping) {
  const translationsSrcDir = path.join(srcDir, 'translations')
  const mappingPath = path.join(
    translationsSrcDir,
    'translationInterpolations.ts'
  )

  const mappingContent = `// auto-generated by scripts/generateTranslations.ts - Do not edit manually!

export const translationInterpolations = ${JSON.stringify(mapping, null, 2)} as const;
`

  fs.writeFileSync(mappingPath, mappingContent)
  log(`   ✓ Created mapping file: ${mappingPath}`, true)
}

/**
 * Generates error files when validation fails to make the application fail to compile/run
 */
function generateErrorFiles(
  errors: ValidationError[],
  languages: string[],
  defaultLang: string
) {
  const translationsSrcDir = path.join(srcDir, 'translations')
  fs.mkdirSync(translationsSrcDir, { recursive: true })

  const errorMessage = errors
    .map((error, index) => {
      const errorType =
        error.type === 'missing'
          ? 'key does not exist'
          : `key is not a string (resolves to ${typeof getKeyValue({}, error.invalidRef)})`
      return `  ${index + 1}. Key "${error.key}" contains invalid reference: $t(${error.invalidRef})\n     Error: ${errorType}\n     Value: "${error.value}"`
    })
    .join('\n\n')

  const errorContent = `// auto-generated by scripts/generateTranslations.ts - Do not edit manually!
// ❌ TRANSLATION VALIDATION ERRORS DETECTED ❌

/*
 * CRITICAL ERROR: Invalid translation references found!
 * 
 * The following translation keys contain $t() references to keys that do not exist:
 *
${errorMessage}
 *
 * Please fix these references in your translation.json file and run:
 * npm run build:translations
 */

throw new Error(
  '❌ TRANSLATION ERROR: Invalid $t() references detected. ' +
  'Check the translation.json file for errors. ' +
  'See the comments in this file for details.'
);

export const TRANSLATION_ERROR = true;
`

  // Generate error file for each language
  for (const lang of languages) {
    const tsPath = path.join(translationsSrcDir, `${lang}.ts`)
    fs.writeFileSync(tsPath, errorContent)
    log(`   ✗ Generated error file: ${tsPath}`, true)
  }

  // Generate error interpolation mapping
  const mappingPath = path.join(
    translationsSrcDir,
    'translationInterpolations.ts'
  )
  fs.writeFileSync(mappingPath, errorContent)
  log(`   ✗ Generated error file: ${mappingPath}`, true)

  // Generate error index file
  const indexPath = path.join(translationsSrcDir, 'index.ts')
  fs.writeFileSync(indexPath, errorContent)
  log(`   ✗ Generated error file: ${indexPath}`, true)
}

/**
 * Main function that generates all TypeScript files from JSON translations
 */
function generateTranslations() {
  log('🌍 Starting translation file generation from JSON sources...', true)

  // Clean existing generated files first
  cleanExistingFiles()

  const localesDir = path.join(publicDir, 'locales')

  if (!fs.existsSync(localesDir)) {
    console.error(`❌ Locales directory not found: ${localesDir}`)
    process.exit(1)
  }

  // Find all language directories
  const languages = fs
    .readdirSync(localesDir, { withFileTypes: true })
    .filter(dirent => dirent.isDirectory())
    .map(dirent => dirent.name)
    .sort()

  if (languages.length === 0) {
    console.error('❌ No language directories found in locales folder')
    process.exit(1)
  }

  log(`📦 Found ${languages.length} languages: ${languages.join(', ')}`, true)

  const defaultLang = 'en'
  if (!languages.includes(defaultLang)) {
    console.error(
      `❌ Default language '${defaultLang}' not found in available languages`
    )
    process.exit(1)
  }

  let defaultTranslations: any = null
  const allTranslations: Record<string, any> = {}

  // Process each language
  for (const lang of languages) {
    const jsonPath = path.join(localesDir, lang, 'translation.json')

    if (!fs.existsSync(jsonPath)) {
      console.warn(`⚠️  Translation file not found: ${jsonPath}`)
      continue
    }

    log(`📝 Processing language: ${lang}`, true)

    try {
      const jsonContent = fs.readFileSync(jsonPath, 'utf-8')
      const translations = JSON.parse(jsonContent)

      allTranslations[lang] = translations
      if (lang === defaultLang) {
        defaultTranslations = translations
      }

      // Generate TypeScript file for this language
      generateTypeScriptFile(lang, translations, lang === defaultLang)
    } catch (error) {
      console.error(`❌ Error processing ${lang}:`, error)
      process.exit(1)
    }
  }

  if (!defaultTranslations) {
    console.error(
      `❌ Default language '${defaultLang}' translations not loaded`
    )
    process.exit(1)
  }

  // Extract variable mapping from the default language translations
  log('🔍 Analyzing template variables in translations...', true)
  const mapping = walk(defaultTranslations)
  const variableCount = Object.keys(mapping).length
  log(
    `   Found ${variableCount} translation keys with template variables`,
    true
  )

  // Validate $t() references
  log('🔍 Validating $t() translation references...', true)
  validateTranslationReferences(defaultTranslations, defaultTranslations)

  if (validationErrors.length > 0) {
    console.error('\n❌ Invalid translation references found:\n')

    for (const error of validationErrors) {
      console.error(`  Key: "${error.key}"`)
      if (error.type === 'missing') {
        console.error(`  Error: Referenced key does not exist`)
        console.error(`  Invalid reference: $t(${error.invalidRef})`)
      } else if (error.type === 'non-string') {
        console.error(
          `  Error: Referenced key is not a string (found: ${typeof getKeyValue(defaultTranslations, error.invalidRef)})`
        )
        console.error(`  Invalid reference: $t(${error.invalidRef})`)
        console.error(
          `  Note: $t() references in prose must resolve to string values only`
        )
      }
      console.error(`  Value: "${error.value}"`)
      console.error('')
    }

    console.error(
      `❌ Found ${validationErrors.length} invalid $t() reference(s)`
    )
    console.error('   Please fix these references before continuing.\n')

    // Generate error files to make the application fail
    generateErrorFiles(
      validationErrors,
      Object.keys(allTranslations),
      defaultLang
    )

    console.error(
      '❌ Error files generated - application will not compile/run until fixed.\n'
    )
    process.exit(1)
  }

  log(`   ✓ All $t() references are valid`, true)

  // Resolve all $t() references in translations
  log('🔄 Resolving $t() references in translations...', true)
  const resolvedTranslations: Record<string, any> = {}

  for (const [lang, translations] of Object.entries(allTranslations)) {
    // Create lookup that prioritizes current language with fallback to default
    const lookup = deepMerge(defaultTranslations, translations)
    resolvedTranslations[lang] = resolveTranslationReferences(
      translations,
      lookup // Resolve against current language with default fallback
    )
    log(`   ✓ Resolved references for ${lang}`, true)
  }

  // Re-generate TypeScript files with resolved translations
  log('📝 Regenerating TypeScript files with resolved references...', true)
  for (const lang of Object.keys(resolvedTranslations)) {
    generateTypeScriptFile(
      lang,
      resolvedTranslations[lang],
      lang === defaultLang
    )
  }

  // Generate interpolation mapping
  generateInterpolationMapping(mapping)

  // Generate main index file
  generateIndexFile(Object.keys(allTranslations), defaultLang)

  // Standard mode summary
  console.log(
    `✅ Generated TypeScript files for ${Object.keys(allTranslations).length} language(s) with resolved $t() references${verbose ? '' : ' (use --verbose for details)'}`
  )
}

// Run the script
generateTranslations()
