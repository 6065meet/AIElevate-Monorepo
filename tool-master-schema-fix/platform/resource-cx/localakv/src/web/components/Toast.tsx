import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

/**
 * Props for the Toast notification component.
 */
type Props = {
  /** The message to display. */
  message: string
  /** Duration in ms before auto-dismiss. Defaults to 3000. */
  duration?: number
  /** Called after the leave animation completes. */
  onDone: () => void
}

/**
 * Auto-dismissing toast notification fixed to the bottom-right of the viewport.
 * Renders into document.body via a portal so it survives parent unmount.
 * Fades in on mount and fades out before calling `onDone`.
 */
export function Toast({ message, duration = 3000, onDone }: Props) {
  const [leaving, setLeaving] = useState(false)

  useEffect(() => {
    const leaveTimer = setTimeout(() => {
      setLeaving(true)
    }, duration)

    return () => {
      clearTimeout(leaveTimer)
    }
  }, [duration])

  /**
   * Fires onDone after the leave animation ends.
   */
  const handleAnimationEnd = () => {
    if (leaving) {
      onDone()
    }
  }

  return createPortal(
    <div
      className={`toast${leaving ? ' toast--leaving' : ''}`}
      role="status"
      aria-live="polite"
      onAnimationEnd={handleAnimationEnd}
    >
      {message}
    </div>,
    document.body
  )
}
