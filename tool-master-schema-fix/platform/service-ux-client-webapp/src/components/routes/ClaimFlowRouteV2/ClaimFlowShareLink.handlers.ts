import { action } from 'mobx'
import type { BaseStore } from '@/src/stores/BaseStore'
import { shareLink } from '@/src/utils/shareLink'

const TRANS_BASE = 'common.shareLink' as const

interface HandleShareLinkOptions<TArgs extends unknown[]> {
  getUrl?: (...args: TArgs) => string | null
}

function getCurrentBrowserUrl(): string | null {
  if (typeof window === 'undefined') {
    return null
  }

  return `${window.location.pathname}${window.location.search}${window.location.hash}`
}

/**
 * Handles copying a claim flow v2 page link to the clipboard.
 */
export function handleShareLink<TArgs extends unknown[] = []>(
  store: BaseStore<unknown>,
  options?: HandleShareLinkOptions<TArgs>
): (...args: TArgs) => void {
  return action((...args: TArgs) => {
    const url = options?.getUrl
      ? options.getUrl(...args)
      : getCurrentBrowserUrl()

    if (!url) {
      return
    }

    shareLink({
      url,
      toast: store.ui.toast,
      successTitle: store.t(`${TRANS_BASE}.successToast.title`),
      errorTitle: store.t(`${TRANS_BASE}.errorToast.title`),
      errorDescription: store.t(`${TRANS_BASE}.errorToast.description`),
      errorTextFieldLabel: store.t(`${TRANS_BASE}.errorToast.textfield.label`)
    })
  })
}
