import { makeAutoObservable, runInAction } from 'mobx'
import { nanoid } from 'nanoid'
// Generic ListManager for centralized list logic
export class ListManager<T extends { id: string }> {
  list: T[] = []
  private createNew: () => T

  constructor(createNew: () => T) {
    this.createNew = createNew
    makeAutoObservable(this)
  }

  set(items: Omit<T, 'id'>[]) {
    runInAction(() => {
      this.list = items.map(item => ({ ...item, id: nanoid() }) as T)
    })
  }

  add(fields: Partial<T> = {}) {
    runInAction(() => {
      const newItem = { ...this.createNew(), ...fields }
      this.list = [...this.list, newItem]
    })
  }

  update(index: number, updates: Partial<T>) {
    const item = this.list[index]
    if (item) {
      Object.assign(item, updates)
    }
  }

  remove(index: number) {
    runInAction(() => {
      if (index >= 0 && index < this.list.length) {
        this.list = this.list.filter((_, i) => i !== index)
      }
      if (!this.list.length) {
        this.list = [this.createNew()]
      }
    })
  }
}
