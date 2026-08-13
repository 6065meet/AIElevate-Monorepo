import { makeAutoObservable, runInAction } from 'mobx'
import type { WebEnvironment } from '@/web/environment/createEnvironment'

/**
 * Secret row shape consumed by list UI.
 */
export type SecretListItem = {
  name: string
  createdAt: string
  updatedAt: string
}

/**
 * MobX store handling secrets list and CRUD workflows.
 */
export class SecretsStore {
  private readonly environment: WebEnvironment

  items: SecretListItem[] = []
  isLoading = false
  isSaving = false
  error: string | null = null
  search = ''

  /**
   * Creates a store bound to the web environment.
   */
  constructor(environment: WebEnvironment) {
    this.environment = environment
    makeAutoObservable(this)
  }

  /**
   * Updates the current search filter.
   */
  setSearch(value: string) {
    this.search = value
  }

  /**
   * Loads the secrets list from the API.
   */
  async loadList() {
    this.isLoading = true
    this.error = null

    try {
      const response = await this.environment.apiClient.listSecrets({
        search: this.search || undefined
      })

      runInAction(() => {
        this.items = response.items
      })
    } catch (error) {
      runInAction(() => {
        this.error =
          error instanceof Error ? error.message : 'Failed to load secrets'
      })
    } finally {
      runInAction(() => {
        this.isLoading = false
      })
    }
  }

  /**
   * Loads one secret from the API.
   */
  async getSecret(name: string) {
    return this.environment.apiClient.getSecret(name)
  }

  /**
   * Saves a secret and refreshes the list.
   */
  async saveSecret(payload: { name: string; value: string }) {
    this.isSaving = true
    this.error = null

    try {
      await this.environment.apiClient.upsertSecret(payload.name, {
        value: payload.value
      })

      await this.loadList()
    } catch (error) {
      runInAction(() => {
        this.error =
          error instanceof Error ? error.message : 'Failed to save secret'
      })
      throw error
    } finally {
      runInAction(() => {
        this.isSaving = false
      })
    }
  }

  /**
   * Deletes a secret and refreshes the list.
   */
  async deleteSecret(name: string) {
    this.isSaving = true
    this.error = null

    try {
      await this.environment.apiClient.deleteSecret(name)
      await this.loadList()
    } catch (error) {
      runInAction(() => {
        this.error =
          error instanceof Error ? error.message : 'Failed to delete secret'
      })
      throw error
    } finally {
      runInAction(() => {
        this.isSaving = false
      })
    }
  }
}
