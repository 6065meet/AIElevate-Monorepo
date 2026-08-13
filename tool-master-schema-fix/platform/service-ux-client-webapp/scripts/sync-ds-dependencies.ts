#!/usr/bin/env tsx

/**
 * This script ensures that the webapp project dependencies match exactly what the Design System expects.
 * It compares package.json versions between the DS and the webapp, and suggests npm install commands
 * to synchronize them. Only checks dependencies and peerDependencies (excludes devDependencies).
 *
 * Usage:
 * npm run ds:sync-deps
 */

import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, rmSync } from 'node:fs'
import * as path from 'node:path'
import { stdin as input, stdout as output } from 'node:process'
import * as readline from 'node:readline/promises'
import { rootDir } from './paths.js'

// ANSI color codes
const colors = {
  red: '\x1b[0;31m',
  green: '\x1b[0;32m',
  yellow: '\x1b[1;33m',
  blue: '\x1b[0;34m',
  reset: '\x1b[0m'
}

// Types
type DependencyCategory = 'prod' | 'peer'

interface DependencyIssue {
  package: string
  ds: string
  webapp?: string
  category: DependencyCategory
}

interface ComparisonResult {
  missing: DependencyIssue[]
  mismatches: DependencyIssue[]
  matches: string[]
}

interface TypeMismatch {
  package: string
  webappVersion: string
  dsVersion: string
}

interface PackageJson {
  version?: string
  dependencies?: Record<string, string>
  devDependencies?: Record<string, string>
  peerDependencies?: Record<string, string>
  optionalDependencies?: Record<string, string>
}

interface PackageLock {
  packages: Record<
    string,
    {
      version?: string
      dependencies?: Record<string, string>
      devDependencies?: Record<string, string>
      optionalDependencies?: Record<string, string>
    }
  >
}

// Paths
const dsDir = path.join(
  rootDir,
  'libraries/design-system/service-design-system'
)

const webappPackageJsonPath = path.join(rootDir, 'package.json')
const webappPackageLockPath = path.join(rootDir, 'package-lock.json')
const dsPackageJsonPath = path.join(dsDir, 'package.json')
const dsPackageLockPath = path.join(dsDir, 'package-lock.json')

// Helper functions
function log(message: string, color?: keyof typeof colors): void {
  if (color) {
    console.log(`${colors[color]}${message}${colors.reset}`)
  } else {
    console.log(message)
  }
}

function readJsonFile<T>(filePath: string): T {
  try {
    return JSON.parse(readFileSync(filePath, 'utf8')) as T
  } catch (err) {
    throw new Error(`Error reading ${filePath}: ${(err as Error).message}`)
  }
}

function resolveDeps(
  depsMap: Record<string, string> | undefined,
  packageLock: PackageLock
): Record<string, string> {
  const resolved: Record<string, string> = {}

  for (const [name, versionSpec] of Object.entries(depsMap || {})) {
    const modulePath = `node_modules/${name}`
    if (packageLock.packages[modulePath]?.version) {
      resolved[name] = packageLock.packages[modulePath].version as string
    } else {
      // Fallback to cleaning the version spec
      const cleanVersion = versionSpec.replace(/^[\^~>=<]+/, '').split(' ')[0]
      resolved[name] = cleanVersion
    }
  }

  return resolved
}

function compareDeps(
  depsMap: Record<string, string>,
  webappVersions: Record<string, string>,
  category: DependencyCategory
): ComparisonResult {
  const missing: DependencyIssue[] = []
  const mismatches: DependencyIssue[] = []
  const matches: string[] = []

  for (const [pkg, dsVersion] of Object.entries(depsMap)) {
    const webappVersion = webappVersions[pkg]

    if (!webappVersion) {
      missing.push({ package: pkg, ds: dsVersion, category })
      continue
    }

    if (webappVersion !== dsVersion) {
      mismatches.push({
        package: pkg,
        webapp: webappVersion,
        ds: dsVersion,
        category
      })
    } else {
      matches.push(pkg)
    }
  }

  return { missing, mismatches, matches }
}

function displayIssues(
  issues: DependencyIssue[],
  title: string,
  color: keyof typeof colors
): void {
  log(`${title}:\n`, color)
  for (const item of issues) {
    const icon = item.category === 'prod' ? '📦' : '🔗'
    console.log(`  ${icon} ${item.package}`)
    if (item.webapp) {
      console.log(`     Webapp:  ${item.webapp}`)
    }
    console.log(`     ${item.webapp ? 'DS:      ' : 'Required: '}${item.ds}`)
    console.log('')
  }
}

function generateInstallCommands(issues: DependencyIssue[]): string[] {
  const unique = new Map<string, DependencyIssue>()
  for (const item of issues) {
    unique.set(item.package, item)
  }

  const commands: string[] = []
  for (const item of unique.values()) {
    commands.push(`npm install ${item.package}@${item.ds}`)
  }

  return commands
}

async function promptUser(question: string): Promise<boolean> {
  const rl = readline.createInterface({ input, output })
  const answer = await rl.question(question)
  rl.close()
  return answer.trim().toLowerCase() === 'y'
}

function installDependencies(issues: DependencyIssue[]): void {
  const unique = new Map<string, DependencyIssue>()
  for (const item of issues) {
    unique.set(item.package, item)
  }

  const npmExecutable = process.platform === 'win32' ? 'npm.cmd' : 'npm'

  for (const item of unique.values()) {
    const cmd = `npm install ${item.package}@${item.ds}`
    console.log(`Running: ${cmd}`)
    try {
      execFileSync(npmExecutable, ['install', `${item.package}@${item.ds}`], {
        stdio: 'inherit',
        cwd: rootDir
      })
    } catch (err) {
      console.error(`Failed to install ${item.package}@${item.ds}`)
      process.exit(1)
    }
  }
}

function checkReactTypeMismatches(): TypeMismatch[] {
  const mismatches: TypeMismatch[] = []
  const typesToCheck = ['@types/react', '@types/react-dom']

  const webappNodeModules = path.join(rootDir, 'node_modules')
  const dsNodeModules = path.join(dsDir, 'node_modules')

  // Only check if design system has its own node_modules
  if (!existsSync(dsNodeModules)) {
    return []
  }

  for (const typePackage of typesToCheck) {
    try {
      const webappPackagePath = path.join(
        webappNodeModules,
        typePackage,
        'package.json'
      )
      const dsPackagePath = path.join(
        dsNodeModules,
        typePackage,
        'package.json'
      )

      if (!existsSync(webappPackagePath) || !existsSync(dsPackagePath)) {
        continue
      }

      const webappPkg = readJsonFile<PackageJson>(webappPackagePath)
      const dsPkg = readJsonFile<PackageJson>(dsPackagePath)

      const webappVersion = webappPkg.version || 'unknown'
      const dsVersion = dsPkg.version || 'unknown'

      if (webappVersion !== dsVersion) {
        mismatches.push({
          package: typePackage,
          webappVersion,
          dsVersion
        })
      }
    } catch (err) {}
  }

  return mismatches
}

function displayTypeMismatches(mismatches: TypeMismatch[]): void {
  const dsNodeModules = path.join(dsDir, 'node_modules')

  log('\n⚠️  React Type Version Mismatches Detected!', 'red')
  console.log('')
  log(
    'The Design System has its own node_modules with different React type versions.',
    'yellow'
  )
  log(
    'This causes TypeScript errors due to duplicate type definitions.',
    'yellow'
  )
  console.log('')

  for (const mismatch of mismatches) {
    console.log(`  📦 ${mismatch.package}`)
    console.log(`     Webapp:  ${mismatch.webappVersion}`)
    console.log(`     DS:      ${mismatch.dsVersion}`)
    console.log('')
  }

  log('Recommended fix:', 'blue')
  console.log(
    '  1. Remove the Design System node_modules to use parent dependencies:'
  )
  console.log(`     rm -rf ${path.relative(rootDir, dsNodeModules)}`)
  console.log('')
  console.log(
    '  2. Or update the Design System dependencies to match the webapp:'
  )
  console.log(`     cd ${path.relative(rootDir, dsDir)} && npm install`)
}

/**
 * Checks whether packages listed in the Design System's devDependencies are
 * locked to a different version than the monorepo. These are not installed into
 * the webapp, but a mismatch (e.g. zod) can cause cx-install lockfile checks to
 * fail and may indicate the submodule is drifting from the rest of the platform.
 */
function checkDsDevDependencyConflicts(
  dsPackage: PackageJson,
  dsPackageLock: PackageLock,
  webappPackageLock: PackageLock
): TypeMismatch[] {
  const mismatches: TypeMismatch[] = []
  const dsDevDeps = dsPackage.devDependencies ?? {}

  for (const [name] of Object.entries(dsDevDeps)) {
    const dsModulePath = `node_modules/${name}`
    const webappModulePath = `node_modules/${name}`

    const dsVersion = dsPackageLock.packages[dsModulePath]?.version
    const webappVersion = webappPackageLock.packages[webappModulePath]?.version

    // Only warn when both sides have the package locked but at different versions
    if (dsVersion && webappVersion && dsVersion !== webappVersion) {
      mismatches.push({ package: name, webappVersion, dsVersion })
    }
  }

  return mismatches
}

function displayDsDevDependencyConflicts(mismatches: TypeMismatch[]): void {
  log('\n⚠️  Design System devDependency version conflicts detected!', 'yellow')
  log(
    'These packages are not installed into the webapp, but their locked versions',
    'yellow'
  )
  log(
    'in the DS submodule differ from the monorepo. This can cause `make cx-install`',
    'yellow'
  )
  log('lockfile consistency checks to fail.', 'yellow')
  console.log('')

  for (const mismatch of mismatches) {
    console.log(`  📦 ${mismatch.package}`)
    console.log(`     Webapp:  ${mismatch.webappVersion}`)
    console.log(`     DS:      ${mismatch.dsVersion}`)
    console.log('')
  }

  log(
    'This is a known, accepted discrepancy for the design-system submodule.',
    'blue'
  )
  log(
    'The cx-install script excludes the DS lockfile from version checks.',
    'blue'
  )
  log(
    'To resolve permanently, align the DS submodule to use the same version.',
    'blue'
  )
}

// Main execution
async function main(): Promise<void> {
  // Validate files exist
  if (!existsSync(dsPackageJsonPath)) {
    log(
      `Error: Design System package.json not found at ${dsPackageJsonPath}`,
      'red'
    )
    log(
      'Please ensure the design system is available at the expected location.'
    )
    process.exit(1)
  }

  if (!existsSync(dsPackageLockPath)) {
    log(
      `Warning: Design System package-lock.json not found at ${dsPackageLockPath}`,
      'yellow'
    )
    log('Will use package.json versions instead of resolved versions.')
  }

  if (!existsSync(webappPackageJsonPath)) {
    log(
      `Error: Webapp package.json not found at ${webappPackageJsonPath}`,
      'red'
    )
    process.exit(1)
  }

  log('=== Design System Dependency Sync Tool ===\n', 'blue')
  console.log(`Design System: ${dsDir}`)
  console.log(`Webapp: ${rootDir}`)
  console.log('')

  // Extract DS dependencies and peerDependencies
  log('Extracting Design System dependencies & peerDependencies...', 'blue')

  const dsPackage = readJsonFile<PackageJson>(dsPackageJsonPath)
  const dsPackageLock = existsSync(dsPackageLockPath)
    ? readJsonFile<PackageLock>(dsPackageLockPath)
    : { packages: {} }

  const depsResolved = resolveDeps(dsPackage.dependencies, dsPackageLock)
  const peersResolved = resolveDeps(dsPackage.peerDependencies, dsPackageLock)

  // Extract webapp resolved versions
  log('Extracting resolved versions from Webapp package-lock.json...', 'blue')

  const webappPackageLock = readJsonFile<PackageLock>(webappPackageLockPath)
  const rootPackage = webappPackageLock.packages['']
  const allWebappDeps = {
    ...rootPackage?.dependencies,
    ...rootPackage?.devDependencies,
    ...rootPackage?.optionalDependencies
  }

  const webappVersions: Record<string, string> = {}
  for (const name of Object.keys(allWebappDeps || {})) {
    const modulePath = `node_modules/${name}`
    if (webappPackageLock.packages[modulePath]?.version) {
      webappVersions[name] = webappPackageLock.packages[modulePath]
        .version as string
    }
  }

  // Check for React type mismatches in node_modules
  log('\nChecking for React type version mismatches...\n', 'blue')
  const typeMismatches = checkReactTypeMismatches()

  // Compare versions
  log('Comparing dependency versions...\n', 'blue')

  const depsComparison = compareDeps(depsResolved, webappVersions, 'prod')
  const peersComparison = compareDeps(peersResolved, webappVersions, 'peer')

  const allMismatches = [
    ...depsComparison.mismatches,
    ...peersComparison.mismatches
  ]
  const allMissing = [...depsComparison.missing, ...peersComparison.missing]
  const allMatches = [...depsComparison.matches, ...peersComparison.matches]

  log(`✓ Matching dependencies: ${allMatches.length}`, 'green')

  const totalIssues = allMismatches.length + allMissing.length

  // Display React type mismatches first (more critical)
  if (typeMismatches.length > 0) {
    displayTypeMismatches(typeMismatches)

    // Ask user if they want to fix it
    console.log('')
    log(
      'Would you like to remove the Design System node_modules? (y/n)',
      'yellow'
    )
    const shouldFix = await promptUser('')

    if (shouldFix) {
      const dsNodeModules = path.join(dsDir, 'node_modules')
      log('\nRemoving Design System node_modules...', 'blue')
      try {
        rmSync(dsNodeModules, { recursive: true, force: true })
        log('✓ Design System node_modules removed successfully!', 'green')
        log('\nNow run npm run precommit to verify the fix.', 'blue')
      } catch (err) {
        log('✗ Failed to remove node_modules', 'red')
        console.error(err)
        process.exit(1)
      }
    } else {
      log(
        '\n⚠️  Please fix React type mismatches manually before continuing.',
        'yellow'
      )
    }
    process.exit(typeMismatches.length > 0 ? 1 : 0)
  }

  // Warn about DS devDependency version conflicts (non-fatal)
  const dsDevConflicts = checkDsDevDependencyConflicts(
    dsPackage,
    dsPackageLock,
    webappPackageLock
  )
  if (dsDevConflicts.length > 0) {
    displayDsDevDependencyConflicts(dsDevConflicts)
  }

  if (totalIssues === 0 && typeMismatches.length === 0) {
    if (dsDevConflicts.length === 0) {
      log(
        '\n🎉 All Design System dependencies & peerDependencies are satisfied!',
        'green'
      )
    } else {
      log(
        '\n✅ All Design System dependencies & peerDependencies are satisfied (see devDependency warnings above).',
        'green'
      )
    }
    process.exit(0)
  }

  if (allMismatches.length > 0) {
    log(`⚠ Mismatched dependencies: ${allMismatches.length}`, 'yellow')
  }

  if (allMissing.length > 0) {
    log(`✗ Missing dependencies: ${allMissing.length}`, 'red')
  }

  console.log('')

  // Display issues
  if (allMissing.length > 0) {
    displayIssues(
      allMissing,
      'Missing dependencies (required by Design System)',
      'red'
    )
  }

  if (allMismatches.length > 0) {
    displayIssues(
      allMismatches,
      'Mismatched dependencies (version conflict)',
      'yellow'
    )
  }

  // Generate and display install commands
  const allIssues = [...allMissing, ...allMismatches]
  const installCommands = generateInstallCommands(allIssues)

  log('\n=== Suggested npm install commands ===\n', 'blue')
  for (const cmd of installCommands) {
    console.log(cmd)
  }

  // Ask user if they want to apply changes
  console.log('')
  log('Would you like to apply these changes? (y/n)', 'yellow')

  const shouldApply = await promptUser('')

  if (shouldApply) {
    log('\nApplying changes...\n', 'blue')
    installDependencies(allIssues)
    log(
      '\n✓ Design System dependencies & peerDependencies are now in sync!',
      'green'
    )
  } else {
    log(
      '\nNo changes applied. You can run the suggested commands manually.',
      'blue'
    )
    log('\nTo apply all at once, copy and paste:\n', 'yellow')
    for (const cmd of installCommands) {
      console.log(`  ${cmd}`)
    }
  }
}

main().catch(err => {
  console.error('Fatal error:', err)
  process.exit(1)
})
