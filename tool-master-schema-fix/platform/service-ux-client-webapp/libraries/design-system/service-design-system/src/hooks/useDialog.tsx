import type React from 'react'
import type { ReactNode } from 'react'
import { createContext, useCallback, useContext, useRef, useState } from 'react'
import {
  AlertDialog,
  type AlertDialogProps
} from '@/service-design-system/components/current/dialogs/AlertDialog/AlertDialog'
import {
  ConfirmDialog,
  type ConfirmDialogProps
} from '@/service-design-system/components/current/dialogs/ConfirmDialog/ConfirmDialog'
import {
  Dialog,
  type DialogProps
} from '@/service-design-system/components/current/dialogs/Dialog/Dialog'

interface UseDialogConfirmOptions
  extends Omit<
    ConfirmDialogProps,
    'isOpen' | 'onConfirm' | 'onCancel' | 'children'
  > {}
interface UseDialogAlertOptions
  extends Omit<AlertDialogProps, 'isOpen' | 'onOpenChange' | 'children'> {}
interface UseDialogDialogOptions
  extends Omit<DialogProps, 'isOpen' | 'onOpenChange' | 'children'> {}

export function useDialog() {
  const [dialogState, setDialogState] = useState<{
    open: boolean
    content: ReactNode
    options?: UseDialogConfirmOptions
    resolve?: (value: unknown) => void
    reject?: (reason?: any) => void
  }>({ open: false, content: null })

  const [alertState, setAlertState] = useState<{
    open: boolean
    content: ReactNode
    options?: UseDialogAlertOptions
    resolve?: () => void
  }>({ open: false, content: null })

  const [dialogCustomState, setDialogCustomState] = useState<{
    open: boolean
    content: ReactNode
    options?: UseDialogDialogOptions
    resolve?: (value: unknown) => void
    reject?: (reason?: any) => void
  }>({ open: false, content: null })

  const showConfirm = useCallback(
    (content: ReactNode, options?: UseDialogConfirmOptions) => {
      return new Promise((resolve, reject) => {
        setDialogState({
          open: true,
          content,
          options,
          resolve,
          reject
        })
      })
    },
    []
  )

  const showAlert = useCallback(
    (content: ReactNode, options?: UseDialogAlertOptions) => {
      return new Promise<void>(resolve => {
        setAlertState({
          open: true,
          content,
          options,
          resolve
        })
      })
    },
    []
  )

  const showDialog = useCallback(
    (content: ReactNode, options?: UseDialogDialogOptions) => {
      return new Promise((resolve, reject) => {
        setDialogCustomState({
          open: true,
          content,
          options,
          resolve,
          reject
        })
      })
    },
    []
  )

  const handleConfirm = useCallback(() => {
    dialogState.resolve?.(true)
    setDialogState(s => ({ ...s, open: false }))
    return true
  }, [dialogState])

  const handleCancel = useCallback(() => {
    dialogState.reject?.(new Error('Dialog cancelled'))
    setDialogState(s => ({ ...s, open: false }))
    return true
  }, [dialogState])

  const handleAlertClose = useCallback(() => {
    alertState.resolve?.()
    setAlertState(s => ({ ...s, open: false }))
    return true
  }, [alertState])

  const handleDialogClose = useCallback(() => {
    dialogCustomState.resolve?.(true)
    setDialogCustomState(s => ({ ...s, open: false }))
    return true
  }, [dialogCustomState])

  // Render the Confirm dialog only when open
  const DialogPortal = dialogState.open ? (
    <ConfirmDialog
      isOpen={dialogState.open}
      onConfirm={handleConfirm}
      onCancel={handleCancel}
      {...dialogState.options}
    >
      {dialogState.content}
    </ConfirmDialog>
  ) : null

  const AlertPortal = alertState.open ? (
    <AlertDialog
      isOpen={alertState.open}
      onOpenChange={open => {
        if (!open) handleAlertClose()
      }}
      onOk={handleAlertClose}
      {...alertState.options}
    >
      {alertState.content}
    </AlertDialog>
  ) : null

  const DialogCustomPortal = dialogCustomState.open ? (
    <Dialog
      isOpen={dialogCustomState.open}
      onOpenChange={open => {
        if (!open) handleDialogClose()
      }}
      {...dialogCustomState.options}
    >
      {dialogCustomState.content}
    </Dialog>
  ) : null

  return {
    showConfirm,
    DialogPortal,
    showAlert,
    AlertPortal,
    showDialog,
    DialogCustomPortal
  }
}

interface DialogContextValue {
  showConfirm: ReturnType<typeof useDialog>['showConfirm']
  showAlert: ReturnType<typeof useDialog>['showAlert']
  showDialog: ReturnType<typeof useDialog>['showDialog']
  DialogPortal: React.ReactNode
  AlertPortal: React.ReactNode
  DialogCustomPortal: React.ReactNode
}

const DialogContext = createContext<DialogContextValue | undefined>(undefined)

export function DialogProvider({ children }: { children: React.ReactNode }) {
  const dialog = useDialog()
  return (
    <DialogContext.Provider value={dialog}>
      {children}
      {dialog.DialogPortal}
      {dialog.AlertPortal}
      {dialog.DialogCustomPortal}
    </DialogContext.Provider>
  )
}

export function useDialogContext() {
  const ctx = useContext(DialogContext)
  return ctx ?? null
}

// Optionally, for backwards compatibility, you can export useDialog as useDialogContext
// export { useDialogContext as useDialog }
