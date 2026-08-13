import { promises as fs } from 'node:fs'
import path from 'node:path'
import type {
  ListSecretsFilters,
  SecretRepository
} from '@/api/repositories/SecretRepository'
import type { SecretEntity, SecretMetadata } from '@/common/contracts/secrets'

/**
 * Serialized JSON database shape for secrets.
 */
type SecretsDb = Record<string, SecretEntity>

/**
 * File-backed repository implementation for secrets.
 */
export class FileSecretRepository implements SecretRepository {
  private readonly filePath: string

  /**
   * Builds a repository bound to a data file path.
   */
  constructor(filePath: string) {
    this.filePath = filePath
  }

  /**
   * Lists stored secrets with optional filtering.
   */
  async list(filters?: ListSecretsFilters): Promise<SecretMetadata[]> {
    const data = await this.readDb()
    const prefix = filters?.prefix?.toLowerCase().trim() || ''
    const search = filters?.search?.toLowerCase().trim() || ''

    return Object.values(data)
      .filter(secret => {
        const name = secret.name.toLowerCase()
        const passPrefix = !prefix || name.startsWith(prefix)
        const passSearch = !search || name.includes(search)

        return passPrefix && passSearch
      })
      .sort((left, right) => left.name.localeCompare(right.name))
      .map(secret => ({
        name: secret.name,
        createdAt: secret.createdAt,
        updatedAt: secret.updatedAt
      }))
  }

  /**
   * Retrieves a secret by name.
   */
  async getByName(name: string): Promise<SecretEntity | null> {
    const data = await this.readDb()
    const secret = data[name]

    if (!secret) {
      return null
    }

    return {
      name: secret.name,
      value: secret.value,
      createdAt: secret.createdAt,
      updatedAt: secret.updatedAt
    }
  }

  /**
   * Creates or updates a secret entry.
   */
  async upsert(secret: { name: string; value: string }): Promise<SecretEntity> {
    const data = await this.readDb()
    const now = new Date().toISOString()
    const existing = data[secret.name]

    const next: SecretEntity = {
      name: secret.name,
      value: secret.value,
      createdAt: existing?.createdAt || now,
      updatedAt: now
    }

    data[secret.name] = next
    await this.writeDb(data)

    return next
  }

  /**
   * Deletes a secret by name.
   */
  async deleteByName(name: string): Promise<boolean> {
    const data = await this.readDb()

    if (!data[name]) {
      return false
    }

    delete data[name]
    await this.writeDb(data)

    return true
  }

  /**
   * Deletes all stored secrets by removing the backing file.
   */
  async clearAll(): Promise<void> {
    try {
      await fs.unlink(this.filePath)
    } catch {
      // Ignore if file does not exist.
    }
  }

  /**
   * Reads the complete database from disk.
   */
  private async readDb(): Promise<SecretsDb> {
    try {
      const raw = await fs.readFile(this.filePath, 'utf8')
      const parsed = JSON.parse(raw) as SecretsDb
      return parsed || {}
    } catch (error) {
      await this.ensureDbExists()
      return {}
    }
  }

  /**
   * Writes the complete database to disk atomically.
   */
  private async writeDb(data: SecretsDb): Promise<void> {
    await fs.mkdir(path.dirname(this.filePath), { recursive: true })

    // Write to a temp file first, then rename, to reduce corruption risk.
    const tempFile = `${this.filePath}.tmp`
    await fs.writeFile(tempFile, JSON.stringify(data, null, 2), 'utf8')
    await fs.rename(tempFile, this.filePath)
  }

  /**
   * Ensures that the data file and parent folder exist.
   */
  private async ensureDbExists(): Promise<void> {
    await fs.mkdir(path.dirname(this.filePath), { recursive: true })

    try {
      await fs.access(this.filePath)
    } catch {
      await fs.writeFile(this.filePath, '{}', 'utf8')
    }
  }
}
