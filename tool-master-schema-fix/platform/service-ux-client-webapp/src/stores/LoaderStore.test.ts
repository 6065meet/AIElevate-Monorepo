import { beforeEach, describe, expect, it } from 'vitest'
import { createTestContext } from '@/src/test/createTestContext'
import { LoaderStore } from './LoaderStore'

describe('LoaderStore', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
  })

  it('preserves metadata when normalizing a non-Error object', () => {
    const stores = testContext.createStores()
    const loaderStore = new LoaderStore(stores.rootStore)
    const cause = new Error('Root cause')
    const response = { status: 404 }

    loaderStore.setError({
      message: 'Claim not found',
      name: 'FetchClientError',
      status: 404,
      response,
      cause,
      type: 'fetch',
      isFetchClientError: true
    })

    expect(loaderStore.isError).toBe(true)
    expect(loaderStore.isLoading).toBe(false)
    expect(loaderStore.error).not.toBeNull()
    expect(loaderStore.error).toMatchObject({
      message: 'Claim not found',
      name: 'FetchClientError',
      status: 404,
      response,
      cause,
      type: 'fetch',
      isFetchClientError: true
    })
  })
})
