/**
 * Compatibility shim — the toast system now lives in the design system
 * (`libraries/design-system/service-design-system/src/components/current/toasts`).
 *
 * New code should import `useToast` / `toast` / `Toaster` (and the toast
 * duration constants) from '@/service-design-system' directly; this file only
 * exists so existing call sites keep working without churn.
 */

export type { ToastOptions as Toast } from '@/service-design-system'
export {
  TOAST_DURATION_DESTRUCTIVE_DEFAULT,
  TOAST_DURATION_SUCCESS,
  toastReducer as reducer,
  useToast
} from '@/service-design-system'
