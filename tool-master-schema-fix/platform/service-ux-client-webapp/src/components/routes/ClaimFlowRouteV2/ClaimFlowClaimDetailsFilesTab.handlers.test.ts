import { afterEach, describe, expect, it, vi } from 'vitest'

import { ClaimsV2Domain } from '@/library-common-resources/validators/domains/ClaimsV2'
import { ClaimFlowV2ClaimFileEntity } from '@/src/entities/ClaimFlowV2ClaimFileEntity'
import * as utils from '@/src/libs/utils'
import { ClaimFlowClaimDetailsFilesTabStore } from '@/src/stores/ClaimFlowClaimDetailsFilesTabStore'
import { createTestContext } from '@/src/test/createTestContext'
import {
  handleDownloadFile,
  handleLoadTab,
  handleOpenFileInNewTab
} from './ClaimFlowClaimDetailsFilesTab.handlers'

const TRANS_BASE = 'routes.claimFlow.2.claimDetails.tabs.files' as const

function createClaimFileEntity(
  t: ClaimFlowClaimDetailsFilesTabStore['t']
): ClaimFlowV2ClaimFileEntity {
  return ClaimFlowV2ClaimFileEntity.createEntity(createClaimFile(), { t })
}

function createClaimFile() {
  return ClaimsV2Domain.validators.ClaimsV2ClaimFileSchema.parse({
    id: 'submission-edi',
    filename: 'claim-123-initial-submission.edi',
    type: 'EDI',
    uploadedAt: '2026-04-05T14:02:00.000Z'
  })
}

describe('ClaimFlowClaimDetailsFilesTab handlers', () => {
  const testContext = createTestContext()
  let downloadBlobMock: ReturnType<typeof vi.spyOn> | undefined

  afterEach(() => {
    testContext.restoreAll()
    downloadBlobMock?.mockRestore()
  })

  it('loads the files tab for the requested claim id', () => {
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowClaimDetailsFilesTabStore(rootStore)
    const loadTabSpy = vi.spyOn(store, 'loadTab').mockResolvedValue(undefined)

    handleLoadTab(store)('claim-123')

    expect(loadTabSpy).toHaveBeenCalledWith('claim-123')
  })

  it('shows a success toast after a file download completes', async () => {
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowClaimDetailsFilesTabStore(rootStore)
    const toast = vi.fn(() => ({
      id: 'toast-id',
      dismiss: vi.fn(),
      update: vi.fn()
    }))

    environment.toastFunctions = {
      toasts: [],
      toast,
      dismiss: vi.fn()
    }

    const responseBlob = new Blob(['mock-file-content'], {
      type: 'text/plain'
    })
    downloadBlobMock = vi
      .spyOn(utils, 'downloadBlob')
      .mockImplementation(vi.fn())

    vi.spyOn(store, 'fetchFile').mockResolvedValue({
      status: 'success',
      blob: responseBlob,
      filename: 'claim-123-downloaded.edi'
    })

    handleDownloadFile(store)(createClaimFileEntity(store.t))
    await Promise.resolve()

    expect(downloadBlobMock).toHaveBeenCalledWith(
      responseBlob,
      'claim-123-downloaded.edi'
    )
    expect(toast).toHaveBeenCalledWith({
      title: store.t(`${TRANS_BASE}.downloadSuccess.title`),
      description: store.t(`${TRANS_BASE}.downloadSuccess.description`, {
        filename: 'claim-123-downloaded.edi'
      }),
      variant: 'success'
    })
  })

  it('shows an error toast when the file download fails', async () => {
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowClaimDetailsFilesTabStore(rootStore)
    const toast = vi.fn(() => ({
      id: 'toast-id',
      dismiss: vi.fn(),
      update: vi.fn()
    }))

    environment.toastFunctions = {
      toasts: [],
      toast,
      dismiss: vi.fn()
    }

    vi.spyOn(store, 'fetchFile').mockResolvedValue({
      status: 'error'
    })
    downloadBlobMock = vi
      .spyOn(utils, 'downloadBlob')
      .mockImplementation(vi.fn())

    handleDownloadFile(store)(createClaimFileEntity(store.t))
    await Promise.resolve()

    expect(downloadBlobMock).not.toHaveBeenCalled()
    expect(toast).toHaveBeenCalledWith({
      title: store.t(`${TRANS_BASE}.downloadError.title`),
      description: store.t(`${TRANS_BASE}.downloadError.description`),
      variant: 'destructive'
    })
  })

  it('shows a blocked toast when the browser rejects opening a preview tab', () => {
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowClaimDetailsFilesTabStore(rootStore)
    const toast = vi.fn(() => ({
      id: 'toast-id',
      dismiss: vi.fn(),
      update: vi.fn()
    }))

    environment.toastFunctions = {
      toasts: [],
      toast,
      dismiss: vi.fn()
    }

    const openSpy = vi.spyOn(window, 'open').mockReturnValue(null)

    handleOpenFileInNewTab(store)(createClaimFileEntity(store.t))

    expect(openSpy).toHaveBeenCalledWith('', '_blank')
    expect(toast).toHaveBeenCalledWith({
      title: store.t(`${TRANS_BASE}.openInNewTabBlocked.title`),
      description: store.t(`${TRANS_BASE}.openInNewTabBlocked.description`),
      variant: 'destructive'
    })
  })

  it('opens the selected file in a preview window', async () => {
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowClaimDetailsFilesTabStore(rootStore)
    const newTab = Object.assign(Object.create(window), {
      opener: window,
      focus: vi.fn(),
      close: vi.fn(),
      addEventListener: vi.fn(),
      document: {
        title: '',
        body: {
          innerHTML: '',
          appendChild: vi.fn()
        },
        createElement: vi.fn((tagName: string) => {
          if (tagName !== 'pre') {
            throw new Error(`Unexpected tagName: ${tagName}`)
          }

          return {
            textContent: '',
            style: {}
          }
        })
      }
    })

    environment.spies.claimsV2RestService
      .spyFor('getClaimFiles')
      .mockResolvedValue([createClaimFile()])

    environment.spies.claimsV2RestService
      .spyFor('downloadClaimFile')
      .mockResolvedValue({
        blob: new Blob(['mock-file-content'], { type: 'text/plain' }),
        filename: 'claim-123-downloaded.edi'
      })

    await store.loadTab('claim-123')

    const openSpy = vi.spyOn(window, 'open').mockReturnValue(newTab)

    handleOpenFileInNewTab(store)(createClaimFileEntity(store.t))
    await new Promise(resolve => {
      setTimeout(resolve, 0)
    })

    expect(openSpy).toHaveBeenCalledWith('', '_blank')
    expect(newTab.document.title).toBe('claim-123-initial-submission.edi')
    expect(newTab.document.createElement).toHaveBeenCalledWith('pre')
    expect(newTab.document.body.appendChild).toHaveBeenCalledTimes(1)
    expect(newTab.document.body.appendChild).toHaveBeenCalledWith(
      expect.objectContaining({
        textContent: 'mock-file-content'
      })
    )
    expect(newTab.focus).toHaveBeenCalledTimes(1)
  })
})
