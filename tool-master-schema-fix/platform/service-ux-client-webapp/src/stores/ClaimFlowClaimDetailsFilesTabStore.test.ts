import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ClaimsV2Domain } from '@/library-common-resources/validators/domains/ClaimsV2'
import { createTestContext } from '@/src/test/createTestContext'
import { ClaimFlowClaimDetailsFilesTabStore } from './ClaimFlowClaimDetailsFilesTabStore'

function createClaimFile(
  overrides?: Partial<ClaimsV2Domain.ClaimsV2ClaimFile>
): ClaimsV2Domain.ClaimsV2ClaimFile {
  return ClaimsV2Domain.validators.ClaimsV2ClaimFileSchema.parse({
    id: 'submission-edi',
    filename: 'claim-123-initial-submission.edi',
    type: 'EDI',
    uploadedAt: '2026-04-05T14:02:00.000Z',
    ...overrides
  })
}

describe('ClaimFlowClaimDetailsFilesTabStore', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    vi.useRealTimers()
    testContext.restoreAll()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('loads files and keeps them sorted by uploaded date descending', async () => {
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowClaimDetailsFilesTabStore(rootStore)

    environment.spies.claimsV2RestService
      .spyFor('getClaimFiles')
      .mockResolvedValue([
        createClaimFile({
          id: 'oldest',
          filename: 'claim-123-reconciliation.csv',
          type: 'CSV',
          uploadedAt: '2026-04-01T08:27:00.000Z'
        }),
        createClaimFile({
          id: 'newest',
          filename: 'claim-123-remittance.era',
          type: 'ERA',
          uploadedAt: '2026-04-05T14:18:00.000Z'
        }),
        createClaimFile({
          id: 'middle',
          filename: 'claim-123-denial-summary.pdf',
          type: 'PDF',
          uploadedAt: '2026-04-04T10:45:00.000Z'
        })
      ])

    await store.loadTab('claim-123')

    expect(
      environment.spies.claimsV2RestService.spyFor('getClaimFiles')
    ).toHaveBeenCalledWith({ id: 'claim-123' }, undefined)
    expect(store.files.map(file => file.id)).toEqual([
      'newest',
      'middle',
      'oldest'
    ])
  })

  it('fetches the selected file payload with the filename returned by the API', async () => {
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowClaimDetailsFilesTabStore(rootStore)
    const responseBlob = new Blob(['mock-file-content'], {
      type: 'text/plain'
    })

    environment.spies.claimsV2RestService
      .spyFor('getClaimFiles')
      .mockResolvedValue([
        createClaimFile({
          id: 'submission-edi',
          filename: 'claim-123-initial-submission.edi'
        })
      ])
    environment.spies.claimsV2RestService
      .spyFor('downloadClaimFile')
      .mockResolvedValue({
        blob: responseBlob,
        filename: 'claim-123-downloaded.edi'
      })

    await store.loadTab('claim-123')
    const result = await store.fetchFile('submission-edi')

    expect(
      environment.spies.claimsV2RestService.spyFor('downloadClaimFile')
    ).toHaveBeenCalledWith(
      { id: 'claim-123', fileId: 'submission-edi' },
      'claim-123-initial-submission.edi',
      undefined
    )
    expect(result).toEqual({
      status: 'success',
      blob: responseBlob,
      filename: 'claim-123-downloaded.edi'
    })
  })

  it('returns an error result instead of rejecting when the file request fails', async () => {
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowClaimDetailsFilesTabStore(rootStore)

    environment.spies.claimsV2RestService
      .spyFor('getClaimFiles')
      .mockResolvedValue([
        createClaimFile({
          id: 'submission-edi',
          filename: 'claim-123-initial-submission.edi'
        })
      ])
    environment.spies.claimsV2RestService
      .spyFor('downloadClaimFile')
      .mockRejectedValue(new Error('download failed'))

    await store.loadTab('claim-123')

    await expect(store.fetchFile('submission-edi')).resolves.toEqual({
      status: 'error'
    })
  })

  it('returns a skipped result when the requested file is not available', async () => {
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowClaimDetailsFilesTabStore(rootStore)

    environment.spies.claimsV2RestService
      .spyFor('getClaimFiles')
      .mockResolvedValue([
        createClaimFile({
          id: 'submission-edi',
          filename: 'claim-123-initial-submission.edi'
        })
      ])

    await store.loadTab('claim-123')

    expect(await store.fetchFile('missing-file')).toEqual({
      status: 'skipped'
    })
    expect(
      environment.spies.claimsV2RestService.spyFor('downloadClaimFile')
    ).not.toHaveBeenCalled()
  })

  // TODO: Re-enable once the Files tab filter UI is fixed and wired back in.
  it.skip('filters files by filename, type, and uploaded date range', async () => {
    vi.useFakeTimers()

    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowClaimDetailsFilesTabStore(rootStore)

    environment.spies.claimsV2RestService
      .spyFor('getClaimFiles')
      .mockResolvedValue([
        createClaimFile({
          id: 'submission-edi',
          filename: 'claim-123-initial-submission.edi',
          type: 'EDI',
          uploadedAt: '2026-04-01T08:27:00.000Z'
        }),
        createClaimFile({
          id: 'remittance-era',
          filename: 'claim-123-remittance.era',
          type: 'ERA',
          uploadedAt: '2026-04-05T14:18:00.000Z'
        }),
        createClaimFile({
          id: 'denial-pdf',
          filename: 'claim-123-denial-summary.pdf',
          type: 'PDF',
          uploadedAt: '2026-04-04T10:45:00.000Z'
        })
      ])

    await store.loadTab('claim-123')

    store.setSelectedFilterValues('filename', ['claim-123-remittance.era'])
    vi.runOnlyPendingTimers()
    expect(store.files.map(file => file.id)).toEqual(['remittance-era'])

    store.clearAllFilters()
    store.setSelectedFilterValues('type', ['PDF'])
    vi.runOnlyPendingTimers()
    expect(store.files.map(file => file.id)).toEqual(['denial-pdf'])

    store.clearAllFilters()
    store.setSelectedFilterValues('uploadedAt', [
      'gte:2026-04-04',
      'lt:2026-04-06'
    ])
    vi.runOnlyPendingTimers()
    expect(store.files.map(file => file.id)).toEqual([
      'remittance-era',
      'denial-pdf'
    ])
  })
})
