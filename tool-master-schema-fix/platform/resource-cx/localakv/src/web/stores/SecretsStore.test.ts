import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { WebEnvironment } from '@/web/environment/createEnvironment'
import { SecretsStore } from '@/web/stores/SecretsStore'

type ApiClientMock = {
  listSecrets: ReturnType<typeof vi.fn>
  getSecret: ReturnType<typeof vi.fn>
  upsertSecret: ReturnType<typeof vi.fn>
  deleteSecret: ReturnType<typeof vi.fn>
}

/**
 * Creates a mock API client used by store tests.
 */
function createApiClientMock(): ApiClientMock {
  return {
    listSecrets: vi.fn(),
    getSecret: vi.fn(),
    upsertSecret: vi.fn(),
    deleteSecret: vi.fn()
  }
}

/**
 * Creates a mocked web environment with API client stubs.
 */
function createEnvironmentMock(apiClient: ApiClientMock): WebEnvironment {
  return {
    config: {
      restBaseUrl: '/api',
      debug: false
    },
    apiClient: apiClient as unknown as WebEnvironment['apiClient']
  }
}

/**
 * Secrets store behavior unit tests.
 */
describe('SecretsStore', () => {
  let apiClient: ApiClientMock
  let store: SecretsStore

  /**
   * Recreates fresh store and API stubs before each test.
   */
  beforeEach(() => {
    apiClient = createApiClientMock()
    store = new SecretsStore(createEnvironmentMock(apiClient))
  })

  /**
   * Verifies list loading forwards search filter and stores returned items.
   */
  it('loads list with search filter and updates items', async () => {
    apiClient.listSecrets.mockResolvedValue({
      items: [
        {
          name: 'connection-secret-key',
          contentType: 'text/plain',
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z'
        }
      ]
    })

    store.setSearch('secret')

    await store.loadList()

    expect(apiClient.listSecrets).toHaveBeenCalledWith({
      search: 'secret'
    })
    expect(store.items).toHaveLength(1)
    expect(store.items[0]?.name).toBe('connection-secret-key')
    expect(store.isLoading).toBe(false)
    expect(store.error).toBeNull()
  })

  /**
   * Verifies list loading failure sets error and stops loading state.
   */
  it('sets an error when list loading fails', async () => {
    apiClient.listSecrets.mockRejectedValue(new Error('network down'))

    await store.loadList()

    expect(store.error).toBe('network down')
    expect(store.isLoading).toBe(false)
    expect(store.items).toEqual([])
  })

  /**
   * Verifies save flow upserts and refreshes the list.
   */
  it('saves a secret and refreshes list', async () => {
    apiClient.upsertSecret.mockResolvedValue({ secret: { name: 'demo.key' } })
    apiClient.listSecrets.mockResolvedValue({
      items: [
        {
          name: 'demo.key',
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z'
        }
      ]
    })

    await store.saveSecret({
      name: 'demo.key',
      value: 'abc'
    })

    expect(apiClient.upsertSecret).toHaveBeenCalledWith('demo.key', {
      value: 'abc'
    })
    expect(apiClient.listSecrets).toHaveBeenCalledTimes(1)
    expect(store.items[0]?.name).toBe('demo.key')
    expect(store.isSaving).toBe(false)
  })

  /**
   * Verifies save failure propagates and updates error state.
   */
  it('throws and stores error when save fails', async () => {
    apiClient.upsertSecret.mockRejectedValue(new Error('save failed'))

    await expect(
      store.saveSecret({
        name: 'demo.key',
        value: 'abc'
      })
    ).rejects.toThrow('save failed')

    expect(store.error).toBe('save failed')
    expect(store.isSaving).toBe(false)
  })

  /**
   * Verifies delete flow removes secret via API and refreshes list.
   */
  it('deletes a secret and refreshes list', async () => {
    apiClient.deleteSecret.mockResolvedValue({ deleted: true })
    apiClient.listSecrets.mockResolvedValue({ items: [] })

    await store.deleteSecret('demo.key')

    expect(apiClient.deleteSecret).toHaveBeenCalledWith('demo.key')
    expect(apiClient.listSecrets).toHaveBeenCalledTimes(1)
    expect(store.items).toEqual([])
    expect(store.isSaving).toBe(false)
  })
})
