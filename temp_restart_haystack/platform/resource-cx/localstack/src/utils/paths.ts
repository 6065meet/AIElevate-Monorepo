import path from 'node:path'
import type { ServiceName } from '@/src/types'

/**
 * Resolves absolute path to the volume for TruePay CSV files.
 */
export function _getTruepayCsvFilesVolumePath() {
  return `${_getServiceAbsolutePath('service-ux-api-webapp')}/files`
}

/**
 * Recursively looks for the nearest package.json file starting from the given directory and moving up the directory tree.
 */
function _findPackageJsonPath(startDir: string): string {
  let currentDir = startDir

  while (true) {
    const packageJsonPath = `${currentDir}/package.json`
    try {
      require.resolve(packageJsonPath)
      return packageJsonPath
    } catch (err) {
      const parentDir = currentDir.substring(0, currentDir.lastIndexOf('/'))
      if (parentDir === currentDir) {
        throw new Error('package.json not found in any parent directory')
      }
      currentDir = parentDir
    }
  }
}

/**
 * Resolves absolute path to a given service.
 */
function _getServiceAbsolutePath(serviceName: ServiceName) {
  const packageJsonPath = _findPackageJsonPath(__dirname)
  const localstackRoot = path.dirname(packageJsonPath)
  const platformRoot = path.resolve(localstackRoot, '..', '..')

  return path.resolve(platformRoot, serviceName)
}
