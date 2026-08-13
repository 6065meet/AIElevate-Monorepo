import type { SecretRepository } from '@/api/repositories/SecretRepository'
import type { PutSecretBody } from '@/common/contracts/secrets'

/**
 * Application service encapsulating secret operations.
 */
export class SecretService {
  private readonly repository: SecretRepository

  /**
   * Creates a service bound to a repository.
   */
  constructor(repository: SecretRepository) {
    this.repository = repository
  }

  /**
   * Returns filtered secret metadata list.
   */
  async list(params: { prefix?: string; search?: string }) {
    const items = await this.repository.list(params)
    return { items }
  }

  /**
   * Returns one secret by name.
   */
  async get(name: string) {
    return this.repository.getByName(name)
  }

  /**
   * Upserts a secret by name.
   */
  async upsert(name: string, body: PutSecretBody) {
    return this.repository.upsert({
      name,
      value: body.value
    })
  }

  /**
   * Deletes a secret by name.
   */
  async delete(name: string) {
    return this.repository.deleteByName(name)
  }

  /**
   * Deletes every stored secret.
   */
  async clearAll() {
    return this.repository.clearAll()
  }
}
