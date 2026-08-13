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
  /** Route path that indicates the drawer should be open (e.g., '/contracts/$contractId/charges/$standardChargeId') */
  drawerRoute?: string
}

export type DrawerWidth = 'xs' | 'sm' | 'md' | 'lg' | 'xl'

/**
 * Animation duration for drawer close animation in milliseconds
 * Used to delay data clearing until animation completes
 */
const DRAWER_CLOSE_ANIMATION_DURATION = 300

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
  private $drawerRoute?: string
  @observable private $isClosing: boolean = false
  @observable private $pendingOpenPath: string | null = null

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

    // Store the drawer route if provided
    if (this._options?.drawerRoute) {
      this.$drawerRoute = this._options.drawerRoute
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
   * Closes the drawer/pane without navigation (for route-driven closing)
   * This is used when the route effect handles navigation to prevent circular loops
   */
  closeWithoutNavigation(): this {
    this._performClose({ shouldNavigate: false })
    return this
  }

  /**
   * Closes the drawer/pane and clears data
   * For drawers with a closeRoute, this will also navigate
   */
  close(): this {
    this._performClose({ shouldNavigate: true })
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
   * Synchronizes drawer state with the current route
   * Opens drawer if on drawer route, closes if not
   * @param currentPath - Current route pathname
   * @returns Promise that resolves when sync is complete
   */
  async syncWithRoute(currentPath: string): Promise<void> {
    if (!this.$drawerRoute) {
      return
    }

    const isOnDrawerRoute = currentPath.startsWith(`${this.$drawerRoute}/`)

    // If we're trying to open while closing, queue it
    if (isOnDrawerRoute && this.$isClosing) {
      this._setPendingOpenPath(currentPath)
      return
    }

    // Clear any pending open since we're processing now
    this._setPendingOpenPath(null)

    // Handle open
    if (isOnDrawerRoute && !this.$isOpen) {
      this.open()
      return
    }

    // Handle close
    if (!isOnDrawerRoute && this.$isOpen) {
      this._setIsClosing(true)
      this.closeWithoutNavigation()

      // After the close animation completes, clear closing flag and check for pending opens
      setTimeout(() => {
        this._setIsClosing(false)

        // If there's a pending open, process it now
        if (this.$pendingOpenPath) {
          const pendingPath = this.$pendingOpenPath
          this._setPendingOpenPath(null)
          void this.syncWithRoute(pendingPath)
        }
      }, DRAWER_CLOSE_ANIMATION_DURATION)
    }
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
   * Gets the close route for navigation (drawer type only)
   */
  @computed
  get closeRoute(): string | undefined {
    return this.$closeRoute
  }

  /**
   * Gets whether the drawer is currently in a closing transition
   * Used to prevent race conditions during rapid open/close cycles
   */
  @computed
  get isClosing(): boolean {
    return this.$isClosing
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
   * Sets the closing state
   */
  @action
  private _setIsClosing(isClosing: boolean): void {
    this.$isClosing = isClosing
  }

  /**
   * Sets the pending open path
   */
  @action
  private _setPendingOpenPath(path: string | null): void {
    this.$pendingOpenPath = path
  }

  /**
   * Performs the drawer close operation with optional navigation
   * Centralizes the close logic to avoid duplication
   * @param options - Configuration for close behavior
   */
  private _performClose(options: { shouldNavigate: boolean }): void {
    this._setIsOpen(false)

    // Clear data after animation completes to keep content visible during close
    setTimeout(() => {
      this._setData(null)
    }, DRAWER_CLOSE_ANIMATION_DURATION)

    // Navigate to closeRoute if applicable and requested
    if (options.shouldNavigate && this.$type === 'drawer' && this.$closeRoute) {
      // Navigate immediately - the Drawer component now handles dismiss actions
      // by navigating first, so this is only called from explicit close() calls
      this.navigate({ to: this.$closeRoute })
    }
  }

  /**
   * Static Methods
   */
}
