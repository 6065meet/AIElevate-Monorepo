import { vi } from 'vitest'

export type AccessEvent<P extends PropertyKey = PropertyKey> =
  | { kind: 'get'; prop: P }
  | { kind: 'set'; prop: P; value: unknown }
  | { kind: 'call'; prop: P; args: unknown[]; result: unknown }

export type ProxyWithSpies<T extends object> = ReturnType<
  typeof createProxyWithSpies<T>
>['spies']

/**
 * Creates a proxy wrapper around an object that spies on all property access.
 *
 * Features:
 * - Global spy that captures all property gets, sets, and method calls
 * - Per-property spies for focused testing
 * - Method spies that can be mocked with custom implementations
 * - Unified API through `spyFor` that returns appropriate spy type
 *
 * @param target - The object to wrap with spies
 * @returns Object with the proxied target and spy utilities
 */
export function createProxyWithSpies<T extends object>(target: T) {
  // Global spy that captures all access events
  const accessSpy = vi.fn<(e: AccessEvent<keyof T | symbol>) => void>()

  // Per-property observers for get/set operations
  const spyPerProp = new Map<PropertyKey, ReturnType<typeof vi.fn>>()

  // Method wrappers that can be mocked with custom implementations
  const methodWrappers = new Map<PropertyKey, ReturnType<typeof vi.fn>>()

  /**
   * Gets or creates a spy for a specific property.
   * - For functions: returns a vi.fn wrapper that can be mocked
   * - For other properties: returns a spy that observes get/set operations
   */
  function spyFor<K extends keyof T>(prop: K) {
    const value = (target as any)[prop]

    if (typeof value === 'function') {
      // Return method wrapper for functions
      let wrapper = methodWrappers.get(prop)
      if (!wrapper) {
        wrapper = createMethodWrapper(prop, value)
        methodWrappers.set(prop, wrapper)
      }
      return wrapper
    }

    // Return regular spy for non-functions
    let spy = spyPerProp.get(prop)
    if (!spy) {
      spy = vi.fn<(value: unknown) => void>()
      spyPerProp.set(prop, spy)
    }
    return spy as ReturnType<typeof vi.fn>
  }

  /**
   * Clears all spy call history and resets any user-provided mock
   * implementations on method wrappers back to their default (which
   * forwards to the original method).
   *
   * Note: as of Vitest 4, `vi.restoreAllMocks()` no longer resets the
   * implementation of `vi.fn()` wrappers (only of spies created with
   * `vi.spyOn`). To keep test isolation we explicitly `mockReset()`
   * each method wrapper here so that any `mockImplementation` set in
   * a previous test does not leak into the next one. `mockReset()`
   * on a `vi.fn(impl)` restores `impl`, which is exactly the
   * original-method-forwarding behaviour created in
   * `createMethodWrapper`.
   */
  function mockClear() {
    accessSpy.mockClear()
    spyPerProp.forEach(spy => {
      spy.mockClear()
    })
    methodWrappers.forEach(wrapper => {
      wrapper.mockReset()
    })
  }

  /**
   * Creates a vi.fn wrapper for a method that:
   * 1. Records the call in the global accessSpy
   * 2. Calls the per-property spy if it exists
   * 3. Executes the original method (unless mocked)
   */
  /** biome-ignore lint/complexity/noBannedTypes: Function is ok */
  function createMethodWrapper(prop: PropertyKey, originalMethod: Function) {
    return vi.fn(function (this: unknown, ...args: unknown[]) {
      const result = Reflect.apply(originalMethod, this, args)

      // Record in global spy
      accessSpy({ kind: 'call', prop: prop as any, args, result })

      // Notify per-property spy (just the args, not kind/result)
      const propSpy = spyPerProp.get(prop)
      if (propSpy) {
        Reflect.apply(propSpy, undefined, args)
      }

      return result
    })
  }

  const handler: ProxyHandler<T> = {
    get(target, prop, receiver) {
      const value = Reflect.get(target, prop, receiver)

      if (typeof value === 'function') {
        // Return a stable vi.fn wrapper for this method
        let wrapper = methodWrappers.get(prop)
        if (!wrapper) {
          wrapper = createMethodWrapper(prop, value)
          methodWrappers.set(prop, wrapper)
        }
        return wrapper
      }

      // Record property access in global spy
      accessSpy({ kind: 'get', prop: prop as any })

      // Notify per-property spy with the value
      const propSpy = spyPerProp.get(prop)
      if (propSpy) {
        Reflect.apply(propSpy, undefined, [value])
      }

      return value
    },

    set(target, prop, value, receiver) {
      const success = Reflect.set(target, prop, value, receiver)

      // Record property assignment in global spy
      accessSpy({ kind: 'set', prop: prop as any, value })

      // Notify per-property spy with the new value
      const propSpy = spyPerProp.get(prop)
      if (propSpy) {
        Reflect.apply(propSpy, undefined, [value])
      }

      return success
    }
  }

  const proxy = new Proxy(target, handler)

  return {
    proxy,
    spies: {
      /** Global spy that captures all property access events */
      accessSpy,
      /** Get or create a spy for a specific property */
      spyFor,
      /** Clear all spy call history */
      mockClear
    }
  }
}
