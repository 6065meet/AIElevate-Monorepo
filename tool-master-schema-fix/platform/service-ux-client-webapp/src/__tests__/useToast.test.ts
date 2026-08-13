import { act, renderHook } from '@testing-library/react'
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  test,
  vi
} from 'vitest'
import {
  reducer,
  TOAST_DURATION_DESTRUCTIVE_DEFAULT,
  TOAST_DURATION_SUCCESS,
  useToast
} from '../hooks/useToast'

describe('useToast', () => {
  afterEach(() => {
    // Clear any running timers between tests
    vi.clearAllTimers()

    // Reset any mocked functions
    vi.clearAllMocks()

    // Dismiss all toasts to reset state between tests
    const { result } = renderHook(() => useToast())
    act(() => {
      result.current.dismiss()
    })
  })

  test('should return initial state with empty toasts array', () => {
    const { result } = renderHook(() => useToast())

    expect(result.current.toasts).toEqual([])
    expect(typeof result.current.toast).toBe('function')
    expect(typeof result.current.dismiss).toBe('function')
  })

  test('should add a toast', () => {
    const { result } = renderHook(() => useToast())

    act(() => {
      result.current.toast({
        title: 'Test Toast',
        description: 'This is a test toast',
        variant: 'default'
      })
    })

    expect(result.current.toasts.length).toBe(1)
    expect(result.current.toasts[0].title).toBe('Test Toast')
    expect(result.current.toasts[0].description).toBe('This is a test toast')
    expect(result.current.toasts[0].variant).toBe('default')
    expect(result.current.toasts[0].open).toBe(true)
    expect(typeof result.current.toasts[0].id).toBe('string')
  })

  test('should update a toast', () => {
    const { result } = renderHook(() => useToast())

    let toastControls!: ReturnType<typeof result.current.toast>

    act(() => {
      toastControls = result.current.toast({
        title: 'Initial Title',
        description: 'Initial description'
      })
    })

    act(() => {
      toastControls.update({
        title: 'Updated Title',
        description: 'Updated description'
      })
    })

    expect(result.current.toasts.length).toBe(1)
    expect(result.current.toasts[0].title).toBe('Updated Title')
    expect(result.current.toasts[0].description).toBe('Updated description')
  })

  test('should dismiss a specific toast by id', () => {
    const { result } = renderHook(() => useToast())

    let toastId: string

    act(() => {
      const toast = result.current.toast({
        title: 'Test Toast'
      })
      toastId = toast.id
    })

    expect(result.current.toasts[0].open).toBe(true)

    act(() => {
      result.current.dismiss(toastId)
    })

    expect(result.current.toasts[0].open).toBe(false)
  })

  test('should dismiss all toasts when no id is provided', () => {
    const { result } = renderHook(() => useToast())

    act(() => {
      result.current.toast({ title: 'Toast 1' })
      result.current.toast({ title: 'Toast 2' })
    })

    expect(result.current.toasts.length).toBe(1) // Due to TOAST_LIMIT = 1
    expect(result.current.toasts[0].open).toBe(true)

    act(() => {
      result.current.dismiss()
    })

    expect(result.current.toasts[0].open).toBe(false)
  })

  test('toast function returns toast controls (dismiss, update)', () => {
    const { result } = renderHook(() => useToast())

    let toastControls!: ReturnType<typeof result.current.toast>

    act(() => {
      toastControls = result.current.toast({
        title: 'Test Toast'
      })
    })

    expect(typeof toastControls.id).toBe('string')
    expect(typeof toastControls.dismiss).toBe('function')
    expect(typeof toastControls.update).toBe('function')

    // Test the update function
    act(() => {
      toastControls.update({
        title: 'Updated via controls'
      })
    })

    expect(result.current.toasts[0].title).toBe('Updated via controls')

    // Test the dismiss function
    act(() => {
      toastControls.dismiss()
    })

    expect(result.current.toasts[0].open).toBe(false)
  })

  test('should enforce toast limit', () => {
    const { result } = renderHook(() => useToast())

    act(() => {
      result.current.toast({ title: 'Toast 1' })
      result.current.toast({ title: 'Toast 2' })
      result.current.toast({ title: 'Toast 3' })
    })

    // With TOAST_LIMIT = 1, we should only see the most recent toast
    expect(result.current.toasts.length).toBe(1)
    expect(result.current.toasts[0].title).toBe('Toast 3')
  })
})

describe('reducer', () => {
  test('should handle ADD_TOAST action', () => {
    const initialState = { toasts: [] }
    const toast = { id: '1', title: 'Test', open: true }
    const action = { type: 'ADD_TOAST' as const, toast }

    const newState = reducer(initialState, action)

    expect(newState.toasts).toEqual([toast])
  })

  test('should handle UPDATE_TOAST action', () => {
    const initialState = {
      toasts: [
        {
          id: '1',
          title: 'Old Title',
          description: 'Old description',
          open: true
        }
      ]
    }
    const action = {
      type: 'UPDATE_TOAST' as const,
      toast: { id: '1', title: 'New Title' }
    }

    const newState = reducer(initialState, action)

    expect(newState.toasts[0].title).toBe('New Title')
    expect(newState.toasts[0].description).toBe('Old description')
  })

  test('should handle DISMISS_TOAST action for specific toast', () => {
    const initialState = {
      toasts: [
        { id: '1', title: 'Toast 1', open: true },
        { id: '2', title: 'Toast 2', open: true }
      ]
    }
    const action = { type: 'DISMISS_TOAST' as const, toastId: '1' }

    const newState = reducer(initialState, action)

    expect(newState.toasts[0].open).toBe(false)
    expect(newState.toasts[1].open).toBe(true)
  })

  test('should handle DISMISS_TOAST action for all toasts', () => {
    const initialState = {
      toasts: [
        { id: '1', title: 'Toast 1', open: true },
        { id: '2', title: 'Toast 2', open: true }
      ]
    }
    const action = { type: 'DISMISS_TOAST' as const }

    const newState = reducer(initialState, action)

    expect(newState.toasts[0].open).toBe(false)
    expect(newState.toasts[1].open).toBe(false)
  })

  test('should handle REMOVE_TOAST action for specific toast', () => {
    const initialState = {
      toasts: [
        { id: '1', title: 'Toast 1', open: true },
        { id: '2', title: 'Toast 2', open: true }
      ]
    }
    const action = { type: 'REMOVE_TOAST' as const, toastId: '1' }

    const newState = reducer(initialState, action)

    expect(newState.toasts.length).toBe(1)
    expect(newState.toasts[0].id).toBe('2')
  })

  test('should handle REMOVE_TOAST action for all toasts', () => {
    const initialState = {
      toasts: [
        { id: '1', title: 'Toast 1', open: true },
        { id: '2', title: 'Toast 2', open: true }
      ]
    }
    const action = { type: 'REMOVE_TOAST' as const }

    const newState = reducer(initialState, action)

    expect(newState.toasts.length).toBe(0)
  })
})

describe('auto-dismiss timers', () => {
  beforeAll(() => {
    // The global test setup calls vi.setSystemTime(), which puts vitest into
    // date-mocked state. useFakeTimers() throws if called while date is already
    // mocked, so we must reset first then install fake timers for this suite only.
    vi.useRealTimers()
    vi.useFakeTimers({
      toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval']
    })
  })

  afterAll(() => {
    // Restore real timers and re-apply the global fixed date from test-setup.ts.
    vi.useRealTimers()
    vi.setSystemTime(new Date('2025-04-17T12:00:00Z'))
  })

  afterEach(() => {
    vi.clearAllTimers()

    // Reset shared module-level state between tests.
    const { result } = renderHook(() => useToast())
    act(() => {
      result.current.dismiss()
    })
  })

  test('success toasts auto-dismiss after TOAST_DURATION_SUCCESS ms', () => {
    const { result } = renderHook(() => useToast())

    act(() => {
      result.current.toast({ title: 'Success', variant: 'success' })
    })

    expect(result.current.toasts[0].open).toBe(true)

    act(() => {
      vi.advanceTimersByTime(TOAST_DURATION_SUCCESS)
    })

    expect(result.current.toasts[0].open).toBe(false)
  })

  test('destructive toasts auto-dismiss after TOAST_DURATION_DESTRUCTIVE_DEFAULT ms', () => {
    const { result } = renderHook(() => useToast())

    act(() => {
      result.current.toast({ title: 'Error', variant: 'destructive' })
    })

    expect(result.current.toasts[0].open).toBe(true)

    act(() => {
      vi.advanceTimersByTime(TOAST_DURATION_DESTRUCTIVE_DEFAULT - 1)
    })

    expect(result.current.toasts[0].open).toBe(true)

    act(() => {
      vi.advanceTimersByTime(1)
    })

    expect(result.current.toasts[0].open).toBe(false)
  })

  test('explicit duration overrides the variant default', () => {
    const { result } = renderHook(() => useToast())
    const customDuration = 2000

    act(() => {
      result.current.toast({
        title: 'Custom',
        variant: 'success',
        duration: customDuration
      })
    })

    act(() => {
      vi.advanceTimersByTime(customDuration - 1)
    })

    expect(result.current.toasts[0].open).toBe(true)

    act(() => {
      vi.advanceTimersByTime(1)
    })

    expect(result.current.toasts[0].open).toBe(false)
  })

  test('toasts with duration: POSITIVE_INFINITY never auto-dismiss', () => {
    const { result } = renderHook(() => useToast())

    act(() => {
      result.current.toast({
        title: 'Persistent',
        variant: 'destructive',
        duration: Number.POSITIVE_INFINITY
      })
    })

    act(() => {
      vi.advanceTimersByTime(TOAST_DURATION_DESTRUCTIVE_DEFAULT * 10)
    })

    expect(result.current.toasts[0].open).toBe(true)
  })

  test('manual dismiss before auto-dismiss fires does not cause a double-dismiss', () => {
    const { result } = renderHook(() => useToast())
    let toastId!: string

    act(() => {
      const controls = result.current.toast({
        title: 'Success',
        variant: 'success'
      })
      toastId = controls.id
    })

    act(() => {
      result.current.dismiss(toastId)
    })

    // Toast is closed but not yet removed (TOAST_REMOVE_DELAY hasn't elapsed).
    expect(result.current.toasts[0].open).toBe(false)

    // Advance past the original auto-dismiss timeout but stay within TOAST_REMOVE_DELAY
    // so we can verify the toast stays closed and isn't reopened by a stale timer.
    act(() => {
      vi.advanceTimersByTime(999)
    })

    expect(result.current.toasts[0].open).toBe(false)

    // Advance past TOAST_REMOVE_DELAY — the toast is now removed from the array entirely.
    act(() => {
      vi.advanceTimersByTime(TOAST_DURATION_SUCCESS)
    })

    expect(result.current.toasts.length).toBe(0)
  })

  test('update() without duration resets auto-dismiss using the existing variant default', () => {
    const { result } = renderHook(() => useToast())
    let controls!: ReturnType<typeof result.current.toast>

    act(() => {
      controls = result.current.toast({ title: 'Original', variant: 'success' })
    })

    // Advance partway through the original timer, then update the toast.
    act(() => {
      vi.advanceTimersByTime(TOAST_DURATION_SUCCESS / 2)
      controls.update({ title: 'Updated' })
    })

    // The original timer is cancelled, and update() should schedule a new timer
    // using the success default duration.
    act(() => {
      vi.advanceTimersByTime(TOAST_DURATION_SUCCESS - 1)
    })

    expect(result.current.toasts[0].open).toBe(true)
    expect(result.current.toasts[0].title).toBe('Updated')

    act(() => {
      vi.advanceTimersByTime(1)
    })

    expect(result.current.toasts[0].open).toBe(false)
  })

  test('update() from loading to success auto-dismisses with success default when duration is omitted', () => {
    const { result } = renderHook(() => useToast())
    let controls!: ReturnType<typeof result.current.toast>

    act(() => {
      controls = result.current.toast({ title: 'Loading', variant: 'default' })
    })

    act(() => {
      controls.update({ title: 'Success', variant: 'success' })
    })

    expect(result.current.toasts[0].duration).toBe(TOAST_DURATION_SUCCESS)

    act(() => {
      vi.advanceTimersByTime(TOAST_DURATION_SUCCESS - 1)
    })

    expect(result.current.toasts[0].open).toBe(true)

    act(() => {
      vi.advanceTimersByTime(1)
    })

    expect(result.current.toasts[0].open).toBe(false)
  })

  test('update() from loading to destructive auto-dismisses with destructive default when duration is omitted', () => {
    const { result } = renderHook(() => useToast())
    let controls!: ReturnType<typeof result.current.toast>

    act(() => {
      controls = result.current.toast({ title: 'Loading', variant: 'default' })
    })

    act(() => {
      controls.update({ title: 'Error', variant: 'destructive' })
    })

    expect(result.current.toasts[0].duration).toBe(
      TOAST_DURATION_DESTRUCTIVE_DEFAULT
    )

    act(() => {
      vi.advanceTimersByTime(TOAST_DURATION_DESTRUCTIVE_DEFAULT - 1)
    })

    expect(result.current.toasts[0].open).toBe(true)

    act(() => {
      vi.advanceTimersByTime(1)
    })

    expect(result.current.toasts[0].open).toBe(false)
  })

  test('update() with a finite duration schedules a new auto-dismiss timer', () => {
    const { result } = renderHook(() => useToast())
    let controls!: ReturnType<typeof result.current.toast>
    const updateDuration = 3000

    act(() => {
      // Create a persistent toast so the initial auto-dismiss timer is not set.
      controls = result.current.toast({
        title: 'Persistent',
        variant: 'destructive',
        duration: Number.POSITIVE_INFINITY
      })
    })

    expect(result.current.toasts[0].open).toBe(true)

    act(() => {
      controls.update({ title: 'Updated', duration: updateDuration })
    })

    // Just before the new timer fires — toast must remain open.
    act(() => {
      vi.advanceTimersByTime(updateDuration - 1)
    })

    expect(result.current.toasts[0].open).toBe(true)

    // Exactly at the new timer boundary — toast must be dismissed.
    act(() => {
      vi.advanceTimersByTime(1)
    })

    expect(result.current.toasts[0].open).toBe(false)
  })
})
