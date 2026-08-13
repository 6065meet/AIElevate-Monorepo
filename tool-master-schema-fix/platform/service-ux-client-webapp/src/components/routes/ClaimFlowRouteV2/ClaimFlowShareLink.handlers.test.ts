import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { BaseStore } from '@/src/stores/BaseStore'
import * as shareLinkUtils from '@/src/utils/shareLink'
import { handleShareLink } from './ClaimFlowShareLink.handlers'

function createStore() {
  // Kept cast: the handler only touches `ui.toast` and `t`; a real BaseStore
  // would require the full RootStore/environment graph for no behavioral gain.
  return {
    ui: {
      toast: vi.fn()
    },
    t: (key: string) => key
  } as unknown as BaseStore<unknown>
}

describe('handleShareLink', () => {
  const originalLocation = window.location
  let shareLinkSpy: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    shareLinkSpy = vi
      .spyOn(shareLinkUtils, 'shareLink')
      .mockImplementation(vi.fn())

    Object.defineProperty(window, 'location', {
      value: {
        protocol: 'https:',
        host: 'app.example.com',
        hostname: 'app.example.com',
        port: '',
        pathname: '/claim-flow/2/claims/claim-123/details',
        search: '?tab=services&sort=desc',
        hash: '#service-456',
        origin: 'https://app.example.com',
        href: 'https://app.example.com/claim-flow/2/claims/claim-123/details?tab=services&sort=desc#service-456'
      },
      writable: true,
      configurable: true
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
    Object.defineProperty(window, 'location', {
      value: originalLocation,
      writable: true,
      configurable: true
    })
  })

  it('shares the current browser URL when no explicit URL builder is provided', () => {
    const store = createStore()

    handleShareLink(store)()

    expect(shareLinkSpy).toHaveBeenCalledWith({
      url: '/claim-flow/2/claims/claim-123/details?tab=services&sort=desc#service-456',
      toast: store.ui.toast,
      successTitle: 'common.shareLink.successToast.title',
      errorTitle: 'common.shareLink.errorToast.title',
      errorDescription: 'common.shareLink.errorToast.description',
      errorTextFieldLabel: 'common.shareLink.errorToast.textfield.label'
    })
  })

  it('shares the explicit URL unchanged for row-action handlers', () => {
    const store = createStore()
    const rowData = { id: 'claim-456' }

    handleShareLink(store, {
      getUrl: (claim: typeof rowData) =>
        `/claim-flow/2/claims/${claim.id}/details`
    })(rowData)

    expect(shareLinkSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        url: '/claim-flow/2/claims/claim-456/details'
      })
    )
  })

  it('does nothing when no URL can be resolved', () => {
    const store = createStore()

    handleShareLink(store, {
      getUrl: () => null
    })()

    expect(shareLinkSpy).not.toHaveBeenCalled()
  })
})
