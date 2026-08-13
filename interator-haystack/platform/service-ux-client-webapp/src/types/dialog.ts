import type React from 'react'

/**
 * Centralized type for the showConfirm function used in handlers and components.
 * This represents the shape of the showConfirm method from useDialogContext.
 *
 * @param content - The React node to display in the dialog
 * @param options - Optional configuration for the dialog
 * @returns A promise that resolves when the dialog is confirmed or rejected
 */
export type ShowConfirmFn = (
  content: React.ReactNode,
  options?: {
    title?: string
    confirmLabel?: string
    cancelLabel?: string
    [key: string]: unknown // Allow additional dialog options
  }
) => Promise<unknown>
