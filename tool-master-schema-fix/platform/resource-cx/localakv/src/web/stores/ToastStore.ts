import { makeAutoObservable } from 'mobx'

/**
 * Manages global toast notification state.
 */
export class ToastStore {
  /** Current toast message, or null when no toast is active. */
  message: string | null = null

  constructor() {
    makeAutoObservable(this)
  }

  /**
   * Shows a toast message. Replaces any currently displayed toast.
   */
  show(message: string) {
    this.message = message
  }

  /**
   * Dismisses the current toast.
   */
  dismiss() {
    this.message = null
  }
}
