import { describe, expect, it, vi } from 'vitest'
import { BaseDataGridUserPreferenceStore } from './BaseDataGridUserPreferenceStore'

/**
 * Builds a minimal store instance without running the constructor, mirroring
 * the Object.create pattern used by BaseDataGridStore.test.ts.
 */
function createTestInstance(getOnePreference: ReturnType<typeof vi.fn>): {
  store: BaseDataGridUserPreferenceStore
  logger: { log: ReturnType<typeof vi.fn>; error: ReturnType<typeof vi.fn> }
} {
  const rawInstance = Object.create(BaseDataGridUserPreferenceStore.prototype)
  const logger = { log: vi.fn(), error: vi.fn() }
  const mutableInstance: {
    _options: { preferenceName: string }
    _validColumnIdsCache: undefined
    rootStore: {
      environment: { logger: typeof logger }
      stores: { userStore: { getOnePreference: ReturnType<typeof vi.fn> } }
    }
  } = rawInstance

  mutableInstance._options = {
    preferenceName: 'grid-filter-state-ehr-connection-v2'
  }
  mutableInstance._validColumnIdsCache = undefined
  mutableInstance.rootStore = {
    environment: { logger },
    stores: { userStore: { getOnePreference } }
  }

  return { store: rawInstance, logger }
}

function createFetchClientError(status: number): Error {
  return Object.assign(new Error(`HTTP ${status}`), {
    isFetchClientError: true,
    response: { status }
  })
}

describe('BaseDataGridUserPreferenceStore.getDataGridState', () => {
  it('returns the persisted state when the preference exists', async () => {
    const value = { columnOrder: ['system', 'name'] }
    const { store } = createTestInstance(
      vi.fn().mockResolvedValue({
        name: 'grid-filter-state-ehr-connection-v2',
        value
      })
    )

    await expect(store.getDataGridState()).resolves.toEqual(value)
  })

  it('returns null when no preference exists (null response)', async () => {
    const { store } = createTestInstance(vi.fn().mockResolvedValue(null))

    await expect(store.getDataGridState()).resolves.toBeNull()
  })

  it('returns null on a 404 (legacy "no preference" signal)', async () => {
    const { store, logger } = createTestInstance(
      vi.fn().mockRejectedValue(createFetchClientError(404))
    )

    await expect(store.getDataGridState()).resolves.toBeNull()
    expect(logger.error).not.toHaveBeenCalled()
  })

  it('rethrows other failures so callers do not mistake them for "no preference"', async () => {
    const { store, logger } = createTestInstance(
      vi.fn().mockRejectedValue(createFetchClientError(500))
    )

    await expect(store.getDataGridState()).rejects.toThrow('HTTP 500')
    expect(logger.error).toHaveBeenCalled()
  })

  it('rethrows network errors', async () => {
    const { store } = createTestInstance(
      vi.fn().mockRejectedValue(new Error('Failed to fetch'))
    )

    await expect(store.getDataGridState()).rejects.toThrow('Failed to fetch')
  })
})

/**
 * Builds a store instance wired for save/load/delete, mirroring the
 * Object.create pattern above.
 */
function createSaveTestInstance(): {
  store: BaseDataGridUserPreferenceStore
  getOnePreference: ReturnType<typeof vi.fn>
  setPreference: ReturnType<typeof vi.fn>
  deletePreference: ReturnType<typeof vi.fn>
} {
  const rawInstance = Object.create(BaseDataGridUserPreferenceStore.prototype)
  const getOnePreference = vi.fn().mockResolvedValue(null)
  const setPreference = vi.fn().mockResolvedValue(undefined)
  const deletePreference = vi.fn().mockResolvedValue(undefined)
  const mutableInstance: {
    _options: { preferenceName: string }
    _validColumnIdsCache: null
    rootStore: unknown
  } = rawInstance

  mutableInstance._options = {
    preferenceName: 'grid-filter-state-ehr-connection-v2'
  }
  // null: skip schema-based column filtering so tests exercise the state as given
  mutableInstance._validColumnIdsCache = null
  mutableInstance.rootStore = {
    environment: { logger: { log: vi.fn(), error: vi.fn(), warn: vi.fn() } },
    stores: {
      userStore: { getOnePreference, setPreference, deletePreference }
    }
  }

  return {
    store: rawInstance,
    getOnePreference,
    setPreference,
    deletePreference
  }
}

describe('BaseDataGridUserPreferenceStore.saveDataGridState', () => {
  const state = {
    visibleFilters: { payer: true },
    sortModel: { colId: 'name', sort: 'asc' as const },
    columnState: { name: { width: 100 } },
    columnOrder: ['name', 'system'],
    isColumnsPanelOpen: false
  }

  it('saves when nothing is known about the server state', async () => {
    const { store, setPreference } = createSaveTestInstance()

    await store.saveDataGridState(state)

    expect(setPreference).toHaveBeenCalledTimes(1)
  })

  it('skips a repeated save of identical state', async () => {
    const { store, setPreference } = createSaveTestInstance()

    await store.saveDataGridState(state)
    await store.saveDataGridState({ ...state })

    expect(setPreference).toHaveBeenCalledTimes(1)
  })

  it('skips a save that matches the state just loaded from the server', async () => {
    const { store, getOnePreference, setPreference } = createSaveTestInstance()
    // Key order differs from the object the grid rebuilds, as it would after a
    // JSON round-trip; comparison must be order-insensitive.
    getOnePreference.mockResolvedValue({
      name: 'grid-filter-state-ehr-connection-v2',
      value: {
        isColumnsPanelOpen: false,
        columnOrder: ['name', 'system'],
        columnState: { name: { width: 100 } },
        sortModel: { sort: 'asc', colId: 'name' },
        visibleFilters: { payer: true }
      }
    })

    await store.getDataGridState()
    await store.saveDataGridState(state)

    expect(setPreference).not.toHaveBeenCalled()
  })

  it('saves when the state actually changed', async () => {
    const { store, setPreference } = createSaveTestInstance()

    await store.saveDataGridState(state)
    await store.saveDataGridState({ ...state, isColumnsPanelOpen: true })

    expect(setPreference).toHaveBeenCalledTimes(2)
  })

  it('does not treat array reordering as unchanged', async () => {
    const { store, setPreference } = createSaveTestInstance()

    await store.saveDataGridState(state)
    await store.saveDataGridState({ ...state, columnOrder: ['system', 'name'] })

    expect(setPreference).toHaveBeenCalledTimes(2)
  })

  it('retries after a failed save instead of suppressing it as a no-op', async () => {
    const { store, setPreference } = createSaveTestInstance()
    setPreference.mockRejectedValueOnce(new Error('boom'))

    await store.saveDataGridState(state)
    await store.saveDataGridState(state)

    expect(setPreference).toHaveBeenCalledTimes(2)
  })

  it('saves again after the preference is deleted', async () => {
    const { store, setPreference } = createSaveTestInstance()

    await store.saveDataGridState(state)
    await store.deleteDataGridState()
    await store.saveDataGridState(state)

    expect(setPreference).toHaveBeenCalledTimes(2)
  })
})
