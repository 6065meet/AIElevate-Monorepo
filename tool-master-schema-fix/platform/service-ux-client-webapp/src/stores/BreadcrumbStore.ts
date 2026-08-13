import type { NavigateOptions } from '@tanstack/react-router'
import { action, computed, makeObservable, observable } from 'mobx'
import type { ReactNode } from 'react'
import { BaseStore } from '@/src/stores/BaseStore'
import type { RootStore } from '@/src/stores/RootStore'
import type { ValidRoutePath } from '@/src/types/router'

/**
 * Navigation options for breadcrumb routing.
 * Extends TanStack Router's NavigateOptions.
 */
export interface BreadcrumbNavigation extends NavigateOptions {}

export interface Breadcrumb {
  /** Generated href or internal key (used as unique key) */
  href: string
  /** Display label for the breadcrumb */
  label: ReactNode
  /** Navigation options (route path and params) */
  navigation?: BreadcrumbNavigation
  /** Order/depth in the breadcrumb trail (lower numbers appear first) */
  order: number
  /** Controls link rendering: true = always show link, false = never show link, 'auto' = show link except on last breadcrumb (default: 'auto') */
  showLink?: boolean | 'auto'
}

export interface BreadcrumbInput {
  /** Display label for the breadcrumb */
  label: ReactNode
  /** Navigation options - can be a simple ValidRoutePath or full navigation object with params */
  navigation?: ValidRoutePath | BreadcrumbNavigation
  /** Order/depth in the breadcrumb trail (defaults to end of trail if not provided) */
  order?: number
  /** Controls link rendering: true = always show link, false = never show link, 'auto' = show link except on last breadcrumb (default: 'auto') */
  showLink?: boolean | 'auto'
}

/**
 * Store for managing breadcrumb navigation state.
 *
 * Components can register breadcrumbs when they mount and unregister when they unmount.
 * The store maintains the breadcrumb trail and allows for complete override when needed.
 *
 * Usage in a component:
 * ```tsx
 * const { breadcrumbStore } = useStores()
 *
 * useEffect(() => {
 *   // Simple path
 *   const href = breadcrumbStore.registerBreadcrumb({
 *     label: 'Contracts',
 *     navigation: '/true-pay/contracts',
 *     order: 1
 *   })
 *
 *   // With route params
 *   const href2 = breadcrumbStore.registerBreadcrumb({
 *     label: contractName,
 *     navigation: {
 *       to: '/true-pay/contract-details/$contractId',
 *       params: { contractId }
 *     },
 *     order: 2
 *   })
 *
 *   return () => {
 *     breadcrumbStore.unregisterBreadcrumb(href)
 *     breadcrumbStore.unregisterBreadcrumb(href2)
 *   }
 * }, [contractName, contractId])
 * ```
 */
export class BreadcrumbStore extends BaseStore<null> {
  @observable.shallow private $breadcrumbs = new Map<string, Breadcrumb>()
  @observable.ref private $override: Breadcrumb[] | null = null
  private _nextStaticBreadcrumbKey = 0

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
   * Get the current breadcrumb trail, sorted by order.
   * If an override is set, returns that instead of registered breadcrumbs.
   */
  @computed
  get breadcrumbs(): Breadcrumb[] {
    if (this.$override !== null) {
      return this.$override
    }

    return Array.from(this.$breadcrumbs.values()).sort(
      (a, b) => a.order - b.order
    )
  }

  /**
   * Check if there are any breadcrumbs to display.
   */
  @computed
  get hasBreadcrumbs(): boolean {
    return this.breadcrumbs.length > 0
  }

  /**
   * Actions
   */

  /**
   * Register a breadcrumb. Returns the href for later unregistration.
   * - order defaults to end of trail (max + 1) if not provided
   */
  @action
  registerBreadcrumb(input: BreadcrumbInput): string {
    const navigation = input.navigation
      ? this._normalizeNavigation(input.navigation)
      : undefined
    const href = navigation
      ? this._generateHref(navigation)
      : this._generateStaticKey()
    const order = input.order ?? this._getNextOrder()
    const breadcrumb: Breadcrumb = {
      href,
      label: input.label,
      navigation,
      order,
      showLink: input.showLink
    }
    this.$breadcrumbs.set(href, breadcrumb)
    return href
  }

  /**
   * Unregister a breadcrumb by its href.
   */
  @action
  unregisterBreadcrumb(href: string): void {
    this.$breadcrumbs.delete(href)
  }

  /**
   * Update an existing breadcrumb (useful for updating label when data loads).
   */
  @action
  updateBreadcrumb(
    href: string,
    updates: Partial<Omit<Breadcrumb, 'href'>>
  ): void {
    const existing = this.$breadcrumbs.get(href)
    if (existing) {
      this.$breadcrumbs.set(href, { ...existing, ...updates })
    }
  }

  /**
   * Override the entire breadcrumb trail with a custom set.
   * Set to null to use the registered breadcrumbs instead.
   */
  @action
  setOverride(breadcrumbs: Breadcrumb[] | null): void {
    this.$override = breadcrumbs
  }

  /**
   * Clear all registered breadcrumbs (useful for cleanup).
   */
  @action
  clearAll(): void {
    this.$breadcrumbs.clear()
    this.$override = null
  }

  /**
   * Private Methods
   */

  /**
   * Generate href from navigation options using the router
   */
  private _generateHref(navigation: BreadcrumbNavigation): string {
    return this.rootStore.router.buildLocation(navigation).href
  }

  /**
   * Normalize navigation input to BreadcrumbNavigation object
   */
  private _normalizeNavigation(
    navigation: ValidRoutePath | BreadcrumbNavigation
  ): BreadcrumbNavigation {
    if (typeof navigation === 'string') {
      return { to: navigation }
    }
    return navigation
  }

  /**
   * Generate an internal key for breadcrumbs without navigation.
   */
  private _generateStaticKey(): string {
    const key = `__breadcrumb-${this._nextStaticBreadcrumbKey}`

    this._nextStaticBreadcrumbKey += 1

    return key
  }

  /**
   * Get the next order value (max current order + 1)
   */
  private _getNextOrder(): number {
    if (this.$breadcrumbs.size === 0) return 0
    const orders = Array.from(this.$breadcrumbs.values()).map(b => b.order)
    return Math.max(...orders) + 1
  }
}
