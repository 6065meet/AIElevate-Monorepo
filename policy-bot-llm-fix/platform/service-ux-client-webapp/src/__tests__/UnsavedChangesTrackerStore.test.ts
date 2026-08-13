import { describe, expect, it } from 'vitest'
import { UnsavedChangesTrackerStore } from '../libs/helpers/UnsavedChangesTrackerStore'

type TestState = {
  stringValue: string
  numberValue: number
  booleanValue: boolean
  arrayValue: string[]
  nestedObject: {
    prop1: string
    prop2: number
  }
}

describe('UnsavedChangesTracker', () => {
  it('should initialize without saved state', () => {
    const tracker = new UnsavedChangesTrackerStore<TestState>()
    expect(tracker.getLastSavedHash()).toBeNull()
  })

  it('should save current state', () => {
    const tracker = new UnsavedChangesTrackerStore<TestState>()
    const state: TestState = {
      stringValue: 'test',
      numberValue: 42,
      booleanValue: true,
      arrayValue: ['a', 'b', 'c'],
      nestedObject: {
        prop1: 'nested',
        prop2: 123
      }
    }

    tracker.saveCurrentState(state)
    expect(tracker.getLastSavedHash()).not.toBeNull()
  })

  it('should detect no changes when state is identical', () => {
    const tracker = new UnsavedChangesTrackerStore<TestState>()
    const state: TestState = {
      stringValue: 'test',
      numberValue: 42,
      booleanValue: true,
      arrayValue: ['a', 'b', 'c'],
      nestedObject: {
        prop1: 'nested',
        prop2: 123
      }
    }

    tracker.saveCurrentState(state)
    expect(tracker.hasUnsavedChanges(state)).toBe(false)
  })

  it('should detect changes in primitive values', () => {
    const tracker = new UnsavedChangesTrackerStore<TestState>()
    const originalState: TestState = {
      stringValue: 'test',
      numberValue: 42,
      booleanValue: true,
      arrayValue: ['a', 'b', 'c'],
      nestedObject: {
        prop1: 'nested',
        prop2: 123
      }
    }

    tracker.saveCurrentState(originalState)

    // Test string change
    const changedState1 = { ...originalState, stringValue: 'changed' }
    expect(tracker.hasUnsavedChanges(changedState1)).toBe(true)

    // Test number change
    const changedState2 = { ...originalState, numberValue: 99 }
    expect(tracker.hasUnsavedChanges(changedState2)).toBe(true)

    // Test boolean change
    const changedState3 = { ...originalState, booleanValue: false }
    expect(tracker.hasUnsavedChanges(changedState3)).toBe(true)
  })

  it('should detect changes in arrays', () => {
    const tracker = new UnsavedChangesTrackerStore<TestState>()
    const originalState: TestState = {
      stringValue: 'test',
      numberValue: 42,
      booleanValue: true,
      arrayValue: ['a', 'b', 'c'],
      nestedObject: {
        prop1: 'nested',
        prop2: 123
      }
    }

    tracker.saveCurrentState(originalState)

    // Test array content change
    const changedState1 = { ...originalState, arrayValue: ['a', 'b', 'd'] }
    expect(tracker.hasUnsavedChanges(changedState1)).toBe(true)

    // Test array length change
    const changedState2 = { ...originalState, arrayValue: ['a', 'b'] }
    expect(tracker.hasUnsavedChanges(changedState2)).toBe(true)

    // Test array order change
    const changedState3 = { ...originalState, arrayValue: ['b', 'a', 'c'] }
    expect(tracker.hasUnsavedChanges(changedState3)).toBe(true)
  })

  it('should detect changes in nested objects', () => {
    const tracker = new UnsavedChangesTrackerStore<TestState>()
    const originalState: TestState = {
      stringValue: 'test',
      numberValue: 42,
      booleanValue: true,
      arrayValue: ['a', 'b', 'c'],
      nestedObject: {
        prop1: 'nested',
        prop2: 123
      }
    }

    tracker.saveCurrentState(originalState)

    // Test nested object property change
    const changedState1 = {
      ...originalState,
      nestedObject: {
        ...originalState.nestedObject,
        prop1: 'changed'
      }
    }
    expect(tracker.hasUnsavedChanges(changedState1)).toBe(true)

    const changedState2 = {
      ...originalState,
      nestedObject: {
        ...originalState.nestedObject,
        prop2: 999
      }
    }
    expect(tracker.hasUnsavedChanges(changedState2)).toBe(true)
  })

  it('should reset tracker state', () => {
    const tracker = new UnsavedChangesTrackerStore<TestState>()
    const state: TestState = {
      stringValue: 'test',
      numberValue: 42,
      booleanValue: true,
      arrayValue: ['a', 'b', 'c'],
      nestedObject: {
        prop1: 'nested',
        prop2: 123
      }
    }

    tracker.saveCurrentState(state)
    expect(tracker.getLastSavedHash()).not.toBeNull()

    tracker.reset()
    expect(tracker.getLastSavedHash()).toBeNull()
  })

  it('should handle null and undefined values', () => {
    type NullableState = {
      nullValue: null
      undefinedValue: undefined
      optionalString?: string
    }

    const tracker = new UnsavedChangesTrackerStore<NullableState>()
    const state: NullableState = {
      nullValue: null,
      undefinedValue: undefined
    }

    tracker.saveCurrentState(state)
    expect(tracker.hasUnsavedChanges(state)).toBe(false)

    const changedState = { ...state, optionalString: 'added' }
    expect(tracker.hasUnsavedChanges(changedState)).toBe(true)
  })

  it('should support hash-based comparison for efficient change detection', () => {
    const tracker = new UnsavedChangesTrackerStore<TestState>()

    const state: TestState = {
      stringValue: 'test',
      numberValue: 42,
      booleanValue: true,
      arrayValue: ['a', 'b', 'c'],
      nestedObject: {
        prop1: 'nested',
        prop2: 123
      }
    }

    // Initially no saved state
    expect(tracker.getLastSavedHash()).toBeNull()

    // Save state
    tracker.saveCurrentState(state)
    expect(tracker.getLastSavedHash()).not.toBeNull()
    expect(tracker.hasUnsavedChanges(state)).toBe(false)

    // Make a change
    const changedState = { ...state, stringValue: 'changed' }
    expect(tracker.hasUnsavedChanges(changedState)).toBe(true)

    // Revert change
    expect(tracker.hasUnsavedChanges(state)).toBe(false)
  })

  it('should generate consistent hashes for identical objects', () => {
    const tracker1 = new UnsavedChangesTrackerStore<TestState>()
    const tracker2 = new UnsavedChangesTrackerStore<TestState>()

    const state1: TestState = {
      stringValue: 'test',
      numberValue: 42,
      booleanValue: true,
      arrayValue: ['a', 'b', 'c'],
      nestedObject: {
        prop1: 'nested',
        prop2: 123
      }
    }

    const state2: TestState = {
      stringValue: 'test',
      numberValue: 42,
      booleanValue: true,
      arrayValue: ['a', 'b', 'c'],
      nestedObject: {
        prop1: 'nested',
        prop2: 123
      }
    }

    tracker1.saveCurrentState(state1)
    tracker2.saveCurrentState(state2)

    // Should generate the same hash for identical objects
    expect(tracker1.getLastSavedHash()).toBe(tracker2.getLastSavedHash())
  })
})
