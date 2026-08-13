import { action, computed, makeObservable, observable } from 'mobx'
import type { ComponentType } from 'react'
import type { Nullable } from '@/library-common-resources/types/helpers'
import { BaseStore } from '@/src/stores/BaseStore'
import type { RootStore } from '@/src/stores/RootStore'

/**
 * Type for React components that can be dynamically rendered in the sidebar.
 * Uses ComponentType without props constraint to allow flexibility for future
 * components that may need props.
 */
// biome-ignore lint/suspicious/noExplicitAny: ComponentType requires any for maximum flexibility with dynamic components
type SidebarComponent = ComponentType<any>

const STORAGE_KEYS = {
  SIDEBAR_RAIL_VIEW: 'sidebarRailView'
} as const

/**
 * Store for managing sidebar state including content, subpanel content, and rail view mode
 */
export class SidebarStore extends BaseStore {
  @observable private $content: Nullable<SidebarComponent> = null
  @observable private $subpanelContent: Nullable<SidebarComponent> = null
  @observable private $isRailView: boolean

  constructor(rootStore: RootStore) {
    super(rootStore, null)

    const savedRailView = localStorage.getItem(STORAGE_KEYS.SIDEBAR_RAIL_VIEW)
    this.$isRailView = savedRailView ? JSON.parse(savedRailView) : false

    makeObservable(this)
  }

  /**
   * Public Methods
   */

  /**
   * Computed Properties
   */

  /**
   * Gets the current sidebar content
   */
  @computed
  get content(): Nullable<SidebarComponent> {
    return this.$content
  }

  /**
   * Gets the current subpanel content
   */
  @computed
  get subpanelContent(): Nullable<SidebarComponent> {
    return this.$subpanelContent
  }

  /**
   * Gets whether the sidebar is in rail view mode
   */
  @computed
  get isRailView(): boolean {
    return this.$isRailView
  }

  /**
   * Actions
   */

  /**
   * Sets the sidebar content
   */
  @action
  setContent(newContent: SidebarComponent): void {
    this.$content = newContent
  }

  /**
   * Clears the sidebar content
   */
  @action
  clearContent(): void {
    this.$content = null
  }

  /**
   * Sets the subpanel content
   */
  @action
  setSubpanelContent(newContent: SidebarComponent): void {
    this.$subpanelContent = newContent
  }

  /**
   * Clears the subpanel content
   */
  @action
  clearSubpanelContent(): void {
    this.$subpanelContent = null
  }

  /**
   * Sets the rail view mode and persists to localStorage
   */
  @action
  setIsRailView(isRailView: boolean): void {
    this.$isRailView = isRailView
    localStorage.setItem(
      STORAGE_KEYS.SIDEBAR_RAIL_VIEW,
      JSON.stringify(isRailView)
    )
  }

  /**
   * Private Methods
   */

  /**
   * Static Methods
   */
}
