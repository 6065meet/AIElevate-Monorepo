import { useEffect } from 'react'
import { Toaster, useToast } from '@/service-design-system'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

/**
 * Platform wrapper around the design-system Toaster.
 *
 * Mounts the Toaster (which portals toasts into a document-level container)
 * and injects the toast functions into the store environment so non-React
 * code (stores) can raise toasts via `rootStore.environment.toastFunctions`.
 */
export function ToastProvider() {
  const toastState = useToast()
  const { rootStore } = useStores()
  const { t } = useTypedI18n()

  // Inject toast function into environment so stores can use it
  useEffect(() => {
    rootStore.environment._setToastFunctions(toastState)
  }, [rootStore])

  return <Toaster closeButtonAriaLabel={t('toast.closeButtonAriaLabel')} />
}
