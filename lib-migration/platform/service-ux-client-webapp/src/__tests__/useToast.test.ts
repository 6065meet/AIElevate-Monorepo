import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { reducer, useToast } from '../hooks/useToast'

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

    let toastControls: {
      id: string
      dismiss: () => void
      update: (props: any) => void
    }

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

    let toastControls = {} as {
      id: string
      dismiss: () => void
      update: (props: any) => void
    }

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
