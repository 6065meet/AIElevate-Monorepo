import { observer } from 'mobx-react-lite'
import { Toast } from '@/web/components/Toast'
import { useStores } from '@/web/hooks/useStores'

/**
 * Observes the toast store and renders a Toast when a message is active.
 * Place at the root layout so toasts survive route transitions.
 */
export const ToastContainer = observer(function ToastContainer() {
  const { toastStore } = useStores()

  if (!toastStore.message) {
    return null
  }

  return (
    <Toast message={toastStore.message} onDone={() => toastStore.dismiss()} />
  )
})
