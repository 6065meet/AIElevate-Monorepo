import { action, computed, makeObservable, observable } from 'mobx'
import { BaseStore } from '@/src/stores/BaseStore'
import type { RootStore } from '@/src/stores/RootStore'

/**
 * Options interface for the DrawerStore
 */
interface DrawerStoreOptions<TData> {
  type?: 'drawer' | 'pane'
  defaultPosition?: 'left' | 'right'
  defaultWidth?: DrawerWidth
  data?: TData
  /** Route to navigate to when closing a drawer (only applicable for type='drawer') */
  closeRoute?: string
}

export type DrawerWidth = 'xs' | 'sm' | 'md' | 'lg' | 'xl'

/**
 * Store for managing drawer and pane state and content
 * Drawers: Route-based, persist on reload, larger widths (sm/md/lg/xl)
 * Panes: State-based, lost on reload, smaller widths (xs/sm/md/lg)
 */
export class DrawerStore<TData = unknown> extends BaseStore<
  DrawerStoreOptions<TData>
> {
  @observable private $type: 'drawer' | 'pane' = 'drawer'
  @observable private $isOpen: boolean = false
  @observable private $position: 'left' | 'right' = 'right'
  @observable private $width: DrawerWidth = 'xl'
  @observable private $data: TData | null = null
  private $closeRoute?: string

  /**
   * Constructs a new DrawerStore instance
   */
  constructor(rootStore: RootStore, options: DrawerStoreOptions<TData>) {
    super(rootStore, options)

    // Set type (drawer or pane)
    if (this._options?.type) {
      this.$type = this._options.type
    }

    // Apply default position
    if (this._options?.defaultPosition) {
      this.$position = this._options.defaultPosition
    }

    // Apply default width based on type if not explicitly set
    if (this._options?.defaultWidth) {
      this.$width = this._options.defaultWidth
    } else {
      // Panes default to 'lg', drawers default to 'xl'
      this.$width = this.$type === 'pane' ? 'lg' : 'xl'
    }

    // Apply initial data if provided
    if (this._options?.data !== undefined) {
      this.$data = this._options.data
    }

    // Store the close route if provided
    if (this._options?.closeRoute) {
      this.$closeRoute = this._options.closeRoute
    }

    makeObservable(this)
  }

  /**
   * Public Methods
   */

  /**
   * Opens the drawer/pane
   */
  open(): this {
    this._setIsOpen(true)
    return this
  }

  /**
   * Closes the drawer/pane and clears data
   * For drawers with a closeRoute, this will also navigate
   */
  close(): this {
    this._setIsOpen(false)
    this._setData(null)

    // If this is a drawer with a closeRoute, navigate to it
    if (this.$type === 'drawer' && this.$closeRoute) {
      this.navigate({ to: this.$closeRoute })
    }

    return this
  }

  /**
   * Toggles the drawer/pane state
   */
  toggle(): this {
    if (this.$isOpen) {
      this.close()
    } else {
      this.open()
    }
    return this
  }

  /**
   * Sets the drawer data without opening
   */
  setData(data: TData | null): this {
    this._setData(data)
    return this
  }

  /**
   * Sets the drawer width
   */
  setWidth(width: DrawerWidth): this {
    this._setWidth(width)
    return this
  }

  /**
   * Sets the drawer position
   */
  setPosition(position: 'left' | 'right'): this {
    this._setPosition(position)
    return this
  }

  /**
   * Computed Properties
   */

  /**
   * Gets the drawer/pane type
   */
  @computed
  get type(): 'drawer' | 'pane' {
    return this.$type
  }

  /**
   * Gets whether the drawer is currently open
   */
  @computed
  get isOpen(): boolean {
    return this.$isOpen
  }

  /**
   * Gets the drawer position
   */
  @computed
  get position(): 'left' | 'right' {
    return this.$position
  }

  /**
   * Gets the drawer width
   */
  @computed
  get width(): DrawerWidth {
    return this.$width
  }

  /**
   * Retrieves the current data in the drawer
   */
  @computed
  get data(): TData | null {
    return this.$data
  }

  /**
   * Actions
   */

  /**
   * Private Methods
   */

  /**
   * Sets the drawer open state
   */
  @action
  private _setIsOpen(isOpen: boolean): void {
    this.$isOpen = isOpen
  }

  /**
   * Sets the drawer data
   */
  @action
  private _setData(data: TData | null): void {
    this.$data = data
  }

  /**
   * Sets the drawer position
   */
  @action
  private _setPosition(position: 'left' | 'right'): void {
    this.$position = position
  }

  /**
   * Sets the drawer width
   */
  @action
  private _setWidth(width: DrawerWidth): void {
    this.$width = width
  }

  /**
   * Static Methods
   */
}
