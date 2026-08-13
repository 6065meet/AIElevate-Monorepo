import { access } from 'node:fs/promises'

/**
 * Returns true when the given path exists.
 */
export async function pathExists(filePath: string): Promise<boolean> {
  try {
    await access(filePath)
    return true
  } catch {
    return false
  }
}
