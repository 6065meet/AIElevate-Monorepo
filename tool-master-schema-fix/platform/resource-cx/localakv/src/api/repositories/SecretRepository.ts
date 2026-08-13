import type { SecretEntity, SecretMetadata } from '@/common/contracts/secrets'

/**
 * Optional filters for secret list operations.
 */
export type ListSecretsFilters = {
  prefix?: string
  search?: string
}

/**
 * Persistence contract for secret storage.
 */
export interface SecretRepository {
  list(filters?: ListSecretsFilters): Promise<SecretMetadata[]>
  getByName(name: string): Promise<SecretEntity | null>
  upsert(secret: {
    name: string
    value: string
    contentType?: string
  }): Promise<SecretEntity>
  deleteByName(name: string): Promise<boolean>
  clearAll(): Promise<void>
}
