import {
  action,
  computed,
  type IObservableValue,
  makeObservable,
  observable
} from 'mobx'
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
  /**
   * Route to navigate to when closing a drawer (only applicable for type='drawer')
   * @deprecated - Will be removed in future version, route sync now handled by useDrawerRouteSync hook
   */
  closeRoute?: string
  /** Callback to handle close requests (e.g., for unsaved changes confirmation) */
  onRequestClose?: () => Promise<void> | void
}

export type DrawerWidth = 'xs' | 'sm' | 'md' | 'lg' | 'xl'

export const DEFAULT_DRAWER_WIDTH: DrawerWidth = 'sm'
export const DEFAULT_PANE_WIDTH: DrawerWidth = 'lg'

/**
 * Animation duration for drawer close animation in milliseconds
 * Used to delay data clearing until animation completes
 */
export const DRAWER_CLOSE_ANIMATION_DURATION = 300

/**
 * Store for managing drawer and pane state and content
 * Drawers: Route-based, persist on reload, larger widths (sm/md/lg/xl)
 * Panes: State-based, lost on reload, smaller widths (xs/sm/md/lg)
 */
export class DrawerStore<TData = unknown> extends BaseStore<
  DrawerStoreOptions<TData>
> {
  private $type: IObservableValue<'drawer' | 'pane'> = observable.box('drawer')
  private $isOpen: IObservableValue<boolean> = observable.box(false)
  private $position: IObservableValue<'left' | 'right'> =
    observable.box('right')
  private $width: IObservableValue<DrawerWidth> =
    observable.box(DEFAULT_DRAWER_WIDTH)
  private $data: IObservableValue<TData | null> = observable.box(null)
  private $closeRoute?: string
  private $onRequestClose?: () => Promise<void> | void
  /** Internal reentrancy guard for close requests; intentionally not marked as @observable */
  private _isRequestingClose: boolean = false

  /**
   * Constructs a new DrawerStore instance
   */
  constructor(rootStore: RootStore, options: DrawerStoreOptions<TData>) {
    super(rootStore, options)

    // Set type (drawer or pane)
    if (this._options?.type) {
      this.$type.set(this._options.type)
    }

    // Apply default position
    if (this._options?.defaultPosition) {
      this.$position.set(this._options.defaultPosition)
    }

    // Apply default width based on type if not explicitly set
    if (this._options?.defaultWidth) {
      this.$width.set(this._options.defaultWidth)
    } else {
      // Panes default to DEFAULT_PANE_WIDTH, drawers default to DEFAULT_DRAWER_WIDTH
      this.$width.set(
        this.$type.get() === 'pane' ? DEFAULT_PANE_WIDTH : DEFAULT_DRAWER_WIDTH
      )
    }

    // Apply initial data if provided
    if (this._options?.data !== undefined) {
      this.$data.set(this._options.data)
    }

    // Store the close route if provided
    if (this._options?.closeRoute) {
      this.$closeRoute = this._options.closeRoute
    }

    // Store the onRequestClose callback if provided
    if (this._options?.onRequestClose) {
      this.$onRequestClose = this._options.onRequestClose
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
   * For drawers with a closeRoute, this will trigger navigation.
   * The actual drawer closing is handled by useDrawerRouteSync based on whether navigation succeeds.
   * This prevents the drawer from closing if navigation is blocked (e.g., by unsaved changes prompt).
   */
  close(): this {
    // For route-based drawers, only trigger navigation
    // Let useDrawerRouteSync handle the actual drawer state based on whether navigation succeeds
    if (this.$type.get() === 'drawer' && this.$closeRoute) {
      this.ui.navigate({ to: this.$closeRoute })
    } else {
      // For state-based panes or drawers without routes, close immediately
      this._performClose({ shouldNavigate: false })
    }
    return this
  }

  /**
   * Toggles the drawer/pane state
   */
  toggle(): this {
    if (this.$isOpen.get()) {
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
   * Sets the onRequestClose callback
   */
  @action
  setOnRequestClose(callback: (() => Promise<void> | void) | undefined): this {
    this.$onRequestClose = callback
    return this
  }

  /**
   * Clears the onRequestClose callback only if it currently matches the given
   * reference. Lets shared-drawer consumers safely reset "their own" callback
   * without clobbering one another; a no-op if a newer registration already
   * replaced it.
   */
  @action
  clearOnRequestCloseIfEquals(callback: () => Promise<void> | void): this {
    if (this.$onRequestClose === callback) {
      this.$onRequestClose = undefined
    }
    return this
  }

  /**
   * Sets the close route used when the drawer is closed via requestClose().
   * Allows callers whose base path depends on runtime params (e.g., a shared
   * drawer opened from multiple parent routes) to configure the destination
   * per-open rather than at construction time.
   */
  setCloseRoute(closeRoute: string | undefined): this {
    this.$closeRoute = closeRoute
    return this
  }

  /**
   * Requests to close the drawer, calling onRequestClose if set
   * This should be used when the user attempts to close (e.g., clicking outside)
   */
  async requestClose(): Promise<void> {
    // Prevent reentrancy - if already processing a close request, ignore subsequent calls
    if (this._isRequestingClose) {
      return
    }

    this._isRequestingClose = true
    try {
      if (this.$onRequestClose) {
        await this.$onRequestClose()
      } else {
        // Default behavior: For route-based drawers, navigate to closeRoute
        // For state-based panes, just close directly
        if (this.$type.get() === 'drawer' && this.$closeRoute) {
          this.ui.navigate({ to: this.$closeRoute })
        } else {
          this.close()
        }
      }
    } finally {
      this._isRequestingClose = false
    }
  }

  /**
   * Sets whether the drawer should be open based on the current route.
   * This is called by route effects to keep drawer state in sync with routing.
   */
  @action
  setOpenFromRoute(shouldBeOpen: boolean): this {
    if (shouldBeOpen && !this.$isOpen.get()) {
      this.open()
    } else if (!shouldBeOpen && this.$isOpen.get()) {
      this.closeWithoutNavigation()
    }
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
    return this.$type.get()
  }

  /**
   * Gets whether the drawer is currently open
   */
  @computed
  get isOpen(): boolean {
    return this.$isOpen.get()
  }

  /**
   * Gets the drawer position
   */
  @computed
  get position(): 'left' | 'right' {
    return this.$position.get()
  }

  /**
   * Gets the drawer width
   */
  @computed
  get width(): DrawerWidth {
    return this.$width.get()
  }

  /**
   * Retrieves the current data in the drawer
   */
  @computed
  get data(): TData | null {
    return this.$data.get()
  }

  /**
   * Gets the close route for navigation (drawer type only)
   */
  @computed
  get closeRoute(): string | undefined {
    return this.$closeRoute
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
    this.$isOpen.set(isOpen)
  }

  /**
   * Sets the drawer data
   */
  @action
  private _setData(data: TData | null): void {
    this.$data.set(data)
  }

  /**
   * Sets the drawer position
   */
  @action
  private _setPosition(position: 'left' | 'right'): void {
    this.$position.set(position)
  }

  /**
   * Sets the drawer width
   */
  @action
  private _setWidth(width: DrawerWidth): void {
    this.$width.set(width)
  }

  /**
   * Performs the drawer close operation with optional navigation
   * Centralizes the close logic to avoid duplication
   */
  private _performClose(options: { shouldNavigate: boolean }): void {
    this._setIsOpen(false)

    // Clear data after animation completes to keep content visible during close
    setTimeout(() => {
      this._setData(null)
    }, DRAWER_CLOSE_ANIMATION_DURATION)

    // Navigate to closeRoute if applicable and requested
    if (
      options.shouldNavigate &&
      this.$type.get() === 'drawer' &&
      this.$closeRoute
    ) {
      // Navigate immediately - the Drawer component now handles dismiss actions
      // by navigating first, so this is only called from explicit close() calls
      this.ui.navigate({ to: this.$closeRoute })
    }
  }

  /**
   * Static Methods
   */
}
