import { readdir } from 'node:fs/promises'
import path from 'node:path'

const SKIPPED_DIRS = new Set([
  '.git',
  'node_modules',
  'dist',
  'build',
  '.venv',
  'venv',
  '__pycache__',
  '.mypy_cache',
  '.pytest_cache'
])

/**
 * Returns top-level service directories from the monorepo root.
 * Only folders matching `service-*` are included.
 */
async function listServiceDirectories(repoRoot: string): Promise<string[]> {
  const entries = await readdir(repoRoot, { withFileTypes: true })
  return entries
    .filter(entry => entry.isDirectory() && entry.name.startsWith('service-'))
    .map(entry => path.join(repoRoot, entry.name))
}

/**
 * Recursively finds `.env` files in a directory tree.
 * Known generated/dependency folders are skipped.
 */
async function findDotEnvFiles(dirPath: string): Promise<string[]> {
  const results: string[] = []
  const entries = await readdir(dirPath, { withFileTypes: true })

  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name)

    if (entry.isDirectory()) {
      if (SKIPPED_DIRS.has(entry.name)) {
        continue
      }

      results.push(...(await findDotEnvFiles(fullPath)))
      continue
    }

    if (entry.isFile() && entry.name === '.env') {
      results.push(fullPath)
    }
  }

  return results
}

/**
 * Finds all `.env` files under `service-*` folders.
 * Returns both repo root and a sorted file list.
 */
export async function findServiceEnvFiles(localstackRoot: string): Promise<{
  repoRoot: string
  files: string[]
}> {
  const repoRoot = path.resolve(localstackRoot, '..', '..')
  const serviceDirs = await listServiceDirectories(repoRoot)
  const files = (await Promise.all(serviceDirs.map(findDotEnvFiles)))
    .flat()
    .sort()

  return { repoRoot, files }
}

/**
 * Converts an absolute path to a path relative to the repo root.
 */
export function toRepoRelative(absolutePath: string, repoRoot: string): string {
  return path.relative(repoRoot, absolutePath)
}
