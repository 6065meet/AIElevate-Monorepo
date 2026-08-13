import { makeAutoObservable } from 'mobx'
import { nanoid } from 'nanoid'

/**
 * Generic ListManager for centralized list logic
 */
export class ListManager<T extends { id: string }> {
  // Public properties
  list: T[] = []

  // Private properties
  private _createNew: () => T

  constructor(createNew: () => T) {
    this._createNew = createNew
    makeAutoObservable(this)
  }

  /**
   * Public API Methods
   */

  /**
   * Replaces the list, assigning a fresh id to every item
   */
  set(items: Omit<T, 'id'>[]) {
    // Cast is required: TypeScript cannot prove that Omit<T, 'id'> & { id: string }
    // is assignable back to the generic T, even though re-adding the only omitted
    // key reconstructs the full shape.
    this.list = items.map(item => ({ ...item, id: nanoid() }) as T)
  }

  /**
   * Appends a new item created from the factory, merged with the given fields
   */
  add(fields: Partial<T> = {}) {
    const newItem = { ...this._createNew(), ...fields }
    this.list = [...this.list, newItem]
  }

  /**
   * Applies partial updates to the item at the given index
   */
  update(index: number, updates: Partial<T>) {
    const item = this.list[index]

    if (item) {
      Object.assign(item, updates)
    }
  }

  /**
   * Removes the item at the given index, keeping at least one blank item
   */
  remove(index: number) {
    if (index >= 0 && index < this.list.length) {
      this.list = this.list.filter((_, i) => i !== index)
    }

    if (!this.list.length) {
      this.list = [this._createNew()]
    }
  }
}
