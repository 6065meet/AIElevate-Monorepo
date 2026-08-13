import { type ReactNode, useEffect, useState } from 'react'

import type {
  ToastActionElement,
  ToastPosition,
  ToastProps
} from '@/src/components/ui/toast'

const TOAST_LIMIT = 1
const TOAST_REMOVE_DELAY = 1000

/** Auto-dismiss duration (ms) applied to `success` toasts by default. */
export const TOAST_DURATION_SUCCESS = 5000

/**
 * Auto-dismiss duration (ms) applied to `destructive` toasts by default.
 * Callers that need indefinite display should pass `duration: Number.POSITIVE_INFINITY`
 * explicitly, which takes precedence over this default (see spread order in `toast()`).
 */
export const TOAST_DURATION_DESTRUCTIVE_DEFAULT = 10000

type ToasterToast = Omit<ToastProps, 'title' | 'description'> & {
  id: string
  title?: ReactNode
  description?: ReactNode
  action?: ToastActionElement
  isDismissable?: boolean
  position?: ToastPosition
  testIdKey?: string
}

const actionTypes = {
  ADD_TOAST: 'ADD_TOAST',
  UPDATE_TOAST: 'UPDATE_TOAST',
  DISMISS_TOAST: 'DISMISS_TOAST',
  REMOVE_TOAST: 'REMOVE_TOAST'
} as const

let count = 0

function genId() {
  count = (count + 1) % Number.MAX_VALUE
  return count.toString()
}

type ActionType = typeof actionTypes

type Action =
  | {
      type: ActionType['ADD_TOAST']
      toast: ToasterToast
    }
  | {
      type: ActionType['UPDATE_TOAST']
      toast: Partial<ToasterToast>
    }
  | {
      type: ActionType['DISMISS_TOAST']
      toastId?: ToasterToast['id']
    }
  | {
      type: ActionType['REMOVE_TOAST']
      toastId?: ToasterToast['id']
    }

interface State {
  toasts: ToasterToast[]
}

const toastTimeouts = new Map<string, ReturnType<typeof setTimeout>>()

/** Tracks auto-dismiss timers so they can be cancelled on manual dismiss or update. */
const autoDismissTimeouts = new Map<string, ReturnType<typeof setTimeout>>()

const clearAutoDismissTimeout = (toastId: string) => {
  const existing = autoDismissTimeouts.get(toastId)
  if (existing !== undefined) {
    clearTimeout(existing)
    autoDismissTimeouts.delete(toastId)
  }
}

const addToRemoveQueue = (toastId: string) => {
  if (toastTimeouts.has(toastId)) {
    return
  }

  const timeout = setTimeout(() => {
    toastTimeouts.delete(toastId)
    dispatch({
      type: 'REMOVE_TOAST',
      toastId: toastId
    })
  }, TOAST_REMOVE_DELAY)

  toastTimeouts.set(toastId, timeout)
}

export const reducer = (state: State, action: Action): State => {
  switch (action.type) {
    case 'ADD_TOAST':
      return {
        ...state,
        toasts: [action.toast, ...state.toasts].slice(0, TOAST_LIMIT)
      }

    case 'UPDATE_TOAST':
      return {
        ...state,
        toasts: state.toasts.map(t =>
          t.id === action.toast.id ? { ...t, ...action.toast } : t
        )
      }

    case 'DISMISS_TOAST': {
      const { toastId } = action

      if (toastId) {
        clearAutoDismissTimeout(toastId)
        addToRemoveQueue(toastId)
      } else {
        state.toasts.forEach(toast => {
          clearAutoDismissTimeout(toast.id)
          addToRemoveQueue(toast.id)
        })
      }

      return {
        ...state,
        toasts: state.toasts.map(t =>
          t.id === toastId || toastId === undefined
            ? {
                ...t,
                open: false
              }
            : t
        )
      }
    }
    case 'REMOVE_TOAST':
      if (action.toastId === undefined) {
        state.toasts.forEach(toast => clearAutoDismissTimeout(toast.id))
        return {
          ...state,
          toasts: []
        }
      }
      clearAutoDismissTimeout(action.toastId)
      return {
        ...state,
        toasts: state.toasts.filter(t => t.id !== action.toastId)
      }
  }
}

const listeners: Array<(state: State) => void> = []

let memoryState: State = { toasts: [] }

function dispatch(action: Action) {
  memoryState = reducer(memoryState, action)
  listeners.forEach(listener => {
    listener(memoryState)
  })
}

export type Toast = Omit<ToasterToast, 'id'>

function toast({ ...props }: Toast) {
  const id = genId()

  const variantDuration =
    props.variant === 'success'
      ? TOAST_DURATION_SUCCESS
      : props.variant === 'destructive'
        ? TOAST_DURATION_DESTRUCTIVE_DEFAULT
        : undefined

  const update = (props: Partial<ToasterToast>) => {
    clearAutoDismissTimeout(id)
    dispatch({
      type: 'UPDATE_TOAST',
      toast: { ...props, id }
    })
  }
  const dismiss = () => dispatch({ type: 'DISMISS_TOAST', toastId: id })

  // Resolve the effective duration: explicit caller value takes precedence, then variant default.
  // We drive auto-dismiss via setTimeout because Radix's internal timer does not reliably fire
  // when `open` is a controlled prop held externally (it only restarts on open state transitions).
  const effectiveDuration = props.duration ?? variantDuration

  dispatch({
    type: 'ADD_TOAST',
    toast: {
      ...(variantDuration !== undefined && { duration: variantDuration }),
      ...props, // caller's explicit `duration` overrides the variant default above
      id,
      open: true,
      onOpenChange: open => {
        if (!open) dismiss()
      }
    }
  })

  if (
    effectiveDuration !== undefined &&
    effectiveDuration !== Number.POSITIVE_INFINITY
  ) {
    autoDismissTimeouts.set(id, setTimeout(dismiss, effectiveDuration))
  }

  return {
    id: id,
    dismiss,
    update
  }
}

export function useToast() {
  const [state, setState] = useState<State>(memoryState)

  useEffect(() => {
    listeners.push(setState)
    return () => {
      const index = listeners.indexOf(setState)
      if (index > -1) {
        listeners.splice(index, 1)
      }
    }
  }, [state])

  return {
    ...state,
    toast,
    dismiss: (toastId?: string) => dispatch({ type: 'DISMISS_TOAST', toastId })
  }
}
