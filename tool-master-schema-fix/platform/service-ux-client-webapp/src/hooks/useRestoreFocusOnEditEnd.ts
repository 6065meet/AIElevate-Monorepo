import { useLayoutEffect, useRef } from 'react'

interface UseRestoreFocusOnEditEndOptions {
  /**
   * Called synchronously (inside useLayoutEffect, before paint) when editing
   * ends. Use this to temporarily suppress any competing focus-restoration
   * logic — e.g. disable a trigger that a focus-scope library would otherwise
   * refocus via its own deferred setTimeout.
   */
  onTransitionStart?: () => void
  /**
   * Called inside setTimeout(0) after editing ends, once the competing
   * focus-restoration macrotask has had a chance to fire (and been blocked).
   * Use this to undo whatever onTransitionStart did.
   */
  onTransitionEnd?: () => void
}

/**
 * Restores focus to the first focusable element inside `containerRef` when
 * `isEditing` transitions from `true` to `false`.
 *
 * ## Why this is tricky
 * Libraries like React Aria use `setTimeout(0)` to restore focus to the
 * element that triggered a modal/overlay when it unmounts. Because their
 * setTimeout is queued before ours, they win the race and steal focus.
 *
 * ## How this solves it
 * `useLayoutEffect` fires synchronously after React commits DOM mutations —
 * before any macrotask (setTimeout). We:
 * 1. Call `onTransitionStart` (e.g. disable the competing trigger so its
 *    `.focus()` becomes a no-op).
 * 2. Focus the first button in the container immediately.
 * 3. Queue a `setTimeout(0)` to call `onTransitionEnd` (re-enable the trigger)
 *    — this runs after the library's conflicting timeout.
 *
 * ## Usage
 * ```tsx
 * const containerRef = useRestoreFocusOnEditEnd(isEditing, {
 *   onTransitionStart: () => setEditTransitioning(true),
 *   onTransitionEnd:   () => setEditTransitioning(false),
 * })
 *
 * return <div ref={containerRef}>...</div>
 * ```
 *
 * The container element must contain the button/focusable target as a
 * descendant — the hook queries `container.querySelector('button')`. If you
 * need a different selector you can wrap this hook and pass a custom one.
 *
 * @param isEditing - Whether the section is currently being edited.
 * @param options   - Optional transition callbacks (see above).
 * @param selector  - CSS selector for the element to focus. Defaults to `'button'`.
 * @returns A ref to attach to the container element.
 */
export function useRestoreFocusOnEditEnd<T extends HTMLElement = HTMLElement>(
  isEditing: boolean,
  options?: UseRestoreFocusOnEditEndOptions,
  selector = 'button'
) {
  const containerRef = useRef<T>(null)
  const wasEditingRef = useRef(false)

  // "Latest ref" pattern: keep stable refs to the callbacks so the main
  // layout effect only depends on `isEditing`. Without this, calling
  // onTransitionStart() would cause a re-render → new options object →
  // effect re-runs → cleanup cancels the re-enable setTimeout.
  const onTransitionStartRef = useRef(options?.onTransitionStart)
  const onTransitionEndRef = useRef(options?.onTransitionEnd)
  useLayoutEffect(() => {
    onTransitionStartRef.current = options?.onTransitionStart
    onTransitionEndRef.current = options?.onTransitionEnd
  })

  useLayoutEffect(() => {
    const wasEditing = wasEditingRef.current
    wasEditingRef.current = isEditing

    if (wasEditing && !isEditing) {
      onTransitionStartRef.current?.()

      const target = containerRef.current?.querySelector<HTMLElement>(selector)
      target?.focus()

      const id = setTimeout(() => onTransitionEndRef.current?.(), 0)
      return () => clearTimeout(id)
    }
  }, [isEditing, selector])

  return containerRef
}
