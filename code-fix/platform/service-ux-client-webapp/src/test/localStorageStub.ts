/**
 * Extended Storage interface with additional testing utilities
 */
interface ExtendedStorage extends Storage {
  // biome-ignore lint/suspicious/noExplicitAny: Utility method to parse stored JSON values should allow any return type
  parseItem: (key: string) => any
}

/**
 * Mock implementation of browser localStorage for testing environments
 * Provides in-memory storage that mimics the Storage interface
 */
export default class LocalStorageStub implements ExtendedStorage {
  // Private properties
  private _store: Record<string, string> = {}

  // Constructor
  constructor(initialData: Record<string, string> = {}) {
    this._store = { ...initialData }
  }

  /**
   * Public API Methods
   */

  getItem(key: string): string | null {
    return this._store[key] ?? null
  }

  setItem(key: string, value: string): void {
    this._store[key] = value.toString()
  }

  removeItem(key: string): void {
    delete this._store[key]
  }

  clear(): void {
    this._store = {}
  }

  key(index: number): string | null {
    const keys = Object.keys(this._store)
    return keys[index] ?? null
  }

  get length(): number {
    return Object.keys(this._store).length
  }

  /**
   * Parses stored JSON value or returns null if parsing fails
   */
  // biome-ignore lint/suspicious/noExplicitAny: Utility method to parse stored JSON values should allow any return type
  parseItem(key: string): any {
    const item = this._store[key]

    if (!item) {
      return null
    }

    try {
      return JSON.parse(item)
    } catch {
      return null
    }
  }
}
