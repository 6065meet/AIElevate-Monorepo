import type {
  ListSecretsFilters,
  SecretRepository
} from '@/api/repositories/SecretRepository'
import type { SecretEntity, SecretMetadata } from '@/common/contracts/secrets'

/**
 * In-memory repository implementation for local/test usage.
 */
export class InMemorySecretRepository implements SecretRepository {
  private readonly secrets = new Map<string, SecretEntity>()

  /**
   * Lists stored secrets with optional filtering.
   */
  async list(filters?: ListSecretsFilters): Promise<SecretMetadata[]> {
    const prefix = filters?.prefix?.toLowerCase().trim() || ''
    const search = filters?.search?.toLowerCase().trim() || ''

    return [...this.secrets.values()]
      .filter(secret => {
        const name = secret.name.toLowerCase()
        const passPrefix = !prefix || name.startsWith(prefix)
        const passSearch = !search || name.includes(search)

        return passPrefix && passSearch
      })
      .sort((left, right) => left.name.localeCompare(right.name))
      .map(({ value, ...metadata }) => metadata)
  }

  /**
   * Retrieves a secret by name.
   */
  async getByName(name: string): Promise<SecretEntity | null> {
    return this.secrets.get(name) || null
  }

  /**
   * Creates or updates a secret entry.
   */
  async upsert(secret: { name: string; value: string }): Promise<SecretEntity> {
    const now = new Date().toISOString()
    const existing = this.secrets.get(secret.name)

    const next: SecretEntity = {
      name: secret.name,
      value: secret.value,
      createdAt: existing?.createdAt || now,
      updatedAt: now
    }

    this.secrets.set(secret.name, next)

    return next
  }

  /**
   * Deletes a secret by name.
   */
  async deleteByName(name: string): Promise<boolean> {
    return this.secrets.delete(name)
  }

  /**
   * Deletes all stored secrets.
   */
  async clearAll(): Promise<void> {
    this.secrets.clear()
  }
}
