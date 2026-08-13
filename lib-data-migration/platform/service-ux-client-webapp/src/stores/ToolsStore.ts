import { action, computed, makeObservable, observable } from 'mobx'
import type { ReactNode } from 'react'
import { BaseStore } from '@/src/stores/BaseStore'
import type { RootStore } from '@/src/stores/RootStore'

/**
 * Store for managing tools panel content
 */
export class ToolsStore extends BaseStore {
  @observable private $content: ReactNode | null = null

  constructor(rootStore: RootStore) {
    super(rootStore, null)

    makeObservable(this)
  }

  /**
   * Public Methods
   */

  /**
   * Computed Properties
   */

  /**
   * Gets the current tools content
   */
  @computed
  get content(): ReactNode | null {
    return this.$content
  }

  /**
   * Actions
   */

  /**
   * Sets new content for the tools panel
   */
  @action
  setContent(newContent: ReactNode | null): void {
    this.$content = newContent
  }

  /**
   * Clears the tools panel content
   */
  @action
  clearContent(): void {
    this.$content = null
  }

  /**
   * Private Methods
   */

  /**
   * Static Methods
   */
}
