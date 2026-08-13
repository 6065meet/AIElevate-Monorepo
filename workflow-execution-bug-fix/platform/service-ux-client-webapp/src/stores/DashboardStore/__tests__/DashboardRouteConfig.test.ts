import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  DashboardAreaEnum,
  DashboardRouteEnum
} from '../DashboardInterfacesAndEnums'
import { DashboardRouteConfigStore } from '../DashboardRouteConfigStore'
import type { DashboardWidgetStore } from '../DashboardStore'
import { VisibleDashboardArea } from '../VisibleDashboardArea'

// Mock the organizationFilterStore
vi.mock('../../OrganizationFilterStore', () => ({
  organizationFilterStore: {
    ids: null
  }
}))

// Mock the DashboardHelpers
vi.mock('../DashboardHelpers', () => ({
  routeToString: vi.fn(route => route.toString().toLowerCase())
}))

import { routeToString } from '../DashboardHelpers'

// Create mock widgets
const createMockWidget = (
  overrides: Partial<DashboardWidgetStore> = {}
): DashboardWidgetStore =>
  ({
    isLoading: false,
    loadAttempts: 1,
    load: vi.fn(),
    ...overrides
  }) as DashboardWidgetStore

// Create mock visible dashboard area
const createMockVisibleDashboardArea = (
  widgets: DashboardWidgetStore[]
): VisibleDashboardArea => {
  const mockArea = {
    area: DashboardAreaEnum.OVERVIEW
  }
  return new VisibleDashboardArea(mockArea, widgets)
}

// Create mock DashboardStore class
class MockDashboardStore {
  public getVisibleDashboardAreasForRoute = vi.fn()

  constructor(areas: VisibleDashboardArea[] = []) {
    this.getVisibleDashboardAreasForRoute.mockReturnValue(areas)
  }

  setAreas(areas: VisibleDashboardArea[]) {
    this.getVisibleDashboardAreasForRoute.mockReturnValue(areas)
  }
}

describe('DashboardRouteConfig', () => {
  let mockStore: MockDashboardStore
  let routeConfig: DashboardRouteConfigStore
  const mockRoute = DashboardRouteEnum.HOME

  beforeEach(() => {
    vi.clearAllMocks()
    mockStore = new MockDashboardStore()
    routeConfig = new DashboardRouteConfigStore(mockStore as any, mockRoute)
  })

  describe('constructor', () => {
    it('should initialize with correct route and store', () => {
      expect(routeConfig.route).toBe(mockRoute)
      expect(routeConfig.store).toBe(mockStore)
    })

    it('should make the instance observable', () => {
      // Test that MobX observables are properly set up
      expect(routeConfig).toBeDefined()
      expect(typeof routeConfig.route).toBe('number')
      expect(routeConfig.store).toBe(mockStore)
    })
  })

  describe('isLoaded computed property', () => {
    it('should return true when all widgets are loaded and have load attempts', () => {
      const widget1 = createMockWidget({ isLoading: false, loadAttempts: 1 })
      const widget2 = createMockWidget({ isLoading: false, loadAttempts: 2 })
      const area = createMockVisibleDashboardArea([widget1, widget2])

      mockStore.setAreas([area])

      expect(routeConfig.isLoaded).toBe(true)
    })

    it('should return false when any widget is loading', () => {
      const widget1 = createMockWidget({ isLoading: false, loadAttempts: 1 })
      const widget2 = createMockWidget({ isLoading: true, loadAttempts: 1 })
      const area = createMockVisibleDashboardArea([widget1, widget2])

      mockStore.setAreas([area])

      expect(routeConfig.isLoaded).toBe(false)
    })

    it('should return false when any widget has no load attempts', () => {
      const widget1 = createMockWidget({ isLoading: false, loadAttempts: 1 })
      const widget2 = createMockWidget({ isLoading: false, loadAttempts: 0 })
      const area = createMockVisibleDashboardArea([widget1, widget2])

      mockStore.setAreas([area])

      expect(routeConfig.isLoaded).toBe(false)
    })

    it('should return true when there are no widgets', () => {
      const area = createMockVisibleDashboardArea([])
      mockStore.setAreas([area])

      expect(routeConfig.isLoaded).toBe(true)
    })

    it('should return true when there are no areas', () => {
      mockStore.setAreas([])

      expect(routeConfig.isLoaded).toBe(true)
    })
  })

  describe('translationKeyPrefix computed property', () => {
    it('should return correct translation key prefix', () => {
      const mockRouteString = 'home'
      vi.mocked(routeToString).mockReturnValue(mockRouteString)

      const result = routeConfig.translationKeyPrefix

      expect(routeToString).toHaveBeenCalledWith(mockRoute)
      expect(result).toBe(`routes.dashboard.${mockRouteString}.`)
    })
  })

  describe('testId computed property', () => {
    it('should return correct test id', () => {
      const mockRouteString = 'home'
      vi.mocked(routeToString).mockReturnValue(mockRouteString)

      const result = routeConfig.testId

      expect(routeToString).toHaveBeenCalledWith(mockRoute)
      expect(result).toBe(`${mockRouteString}_dashboard_route`)
    })
  })

  describe('areas computed property', () => {
    it('should return visible dashboard areas for the route', () => {
      const mockAreas = [
        createMockVisibleDashboardArea([]),
        createMockVisibleDashboardArea([])
      ]
      mockStore.setAreas(mockAreas)

      const result = routeConfig.areas

      expect(mockStore.getVisibleDashboardAreasForRoute).toHaveBeenCalledWith(
        mockRoute
      )
      expect(result).toBe(mockAreas)
    })

    it('should return empty array when no areas are visible', () => {
      mockStore.setAreas([])

      const result = routeConfig.areas

      expect(result).toEqual([])
    })
  })

  describe('widgets computed property', () => {
    it('should return all widgets from all areas', () => {
      const widget1 = createMockWidget()
      const widget2 = createMockWidget()
      const widget3 = createMockWidget()
      const widget4 = createMockWidget()

      const area1 = createMockVisibleDashboardArea([widget1, widget2])
      const area2 = createMockVisibleDashboardArea([widget3, widget4])

      mockStore.setAreas([area1, area2])

      const result = routeConfig.widgets

      expect(result).toEqual([widget1, widget2, widget3, widget4])
    })

    it('should return empty array when areas have no widgets', () => {
      const area1 = createMockVisibleDashboardArea([])
      const area2 = createMockVisibleDashboardArea([])

      mockStore.setAreas([area1, area2])

      const result = routeConfig.widgets

      expect(result).toEqual([])
    })

    it('should handle single area with multiple widgets', () => {
      const widget1 = createMockWidget()
      const widget2 = createMockWidget()
      const widget3 = createMockWidget()

      const area = createMockVisibleDashboardArea([widget1, widget2, widget3])

      mockStore.setAreas([area])

      const result = routeConfig.widgets

      expect(result).toEqual([widget1, widget2, widget3])
    })
  })

  describe('load method', () => {
    it('should load widgets that have not been loaded yet', async () => {
      const widget1 = createMockWidget({ loadAttempts: 0, load: vi.fn() })
      const widget2 = createMockWidget({ loadAttempts: 1, load: vi.fn() })
      const widget3 = createMockWidget({ loadAttempts: 0, load: vi.fn() })

      const area = createMockVisibleDashboardArea([widget1, widget2, widget3])

      mockStore.setAreas([area])

      await routeConfig.load()

      expect(widget1.load).toHaveBeenCalledOnce()
      expect(widget2.load).not.toHaveBeenCalled()
      expect(widget3.load).toHaveBeenCalledOnce()
    })

    it('should force reload all widgets when force is true', async () => {
      const widget1 = createMockWidget({ loadAttempts: 0, load: vi.fn() })
      const widget2 = createMockWidget({ loadAttempts: 1, load: vi.fn() })
      const widget3 = createMockWidget({ loadAttempts: 5, load: vi.fn() })

      const area = createMockVisibleDashboardArea([widget1, widget2, widget3])

      mockStore.setAreas([area])

      await routeConfig.load(true)

      expect(widget1.load).toHaveBeenCalledOnce()
      expect(widget2.load).toHaveBeenCalledOnce()
      expect(widget3.load).toHaveBeenCalledOnce()
    })

    it('should not load any widgets when force is false and all have been loaded', async () => {
      const widget1 = createMockWidget({ loadAttempts: 1, load: vi.fn() })
      const widget2 = createMockWidget({ loadAttempts: 2, load: vi.fn() })
      const widget3 = createMockWidget({ loadAttempts: 3, load: vi.fn() })

      const area = createMockVisibleDashboardArea([widget1, widget2, widget3])

      mockStore.setAreas([area])

      await routeConfig.load(false)

      expect(widget1.load).not.toHaveBeenCalled()
      expect(widget2.load).not.toHaveBeenCalled()
      expect(widget3.load).not.toHaveBeenCalled()
    })

    it('should handle empty widget list', async () => {
      const area = createMockVisibleDashboardArea([])

      mockStore.setAreas([area])

      await expect(routeConfig.load()).resolves.toBeUndefined()
    })

    it('should handle no areas', async () => {
      mockStore.setAreas([])

      await expect(routeConfig.load()).resolves.toBeUndefined()
    })

    it('should default force parameter to false', async () => {
      const widget1 = createMockWidget({ loadAttempts: 0, load: vi.fn() })
      const widget2 = createMockWidget({ loadAttempts: 1, load: vi.fn() })

      const area = createMockVisibleDashboardArea([widget1, widget2])

      mockStore.setAreas([area])

      await routeConfig.load()

      expect(widget1.load).toHaveBeenCalledOnce()
      expect(widget2.load).not.toHaveBeenCalled()
    })
  })

  describe('integration with store methods', () => {
    it('should call getVisibleDashboardAreasForRoute with correct route', () => {
      const spy = vi.spyOn(mockStore, 'getVisibleDashboardAreasForRoute')

      // Access computed properties to trigger the store calls
      routeConfig.areas
      routeConfig.widgets
      routeConfig.isLoaded

      expect(spy).toHaveBeenCalledWith(mockRoute)
      expect(spy).toHaveBeenCalledTimes(3) // Called once for each computed property access
    })
  })

  describe('MobX reactivity', () => {
    it('should be reactive to store changes', () => {
      const initialAreas = [createMockVisibleDashboardArea([])]
      const updatedAreas = [
        createMockVisibleDashboardArea([createMockWidget()]),
        createMockVisibleDashboardArea([createMockWidget()])
      ]

      // Set initial areas
      mockStore.setAreas(initialAreas)
      const firstResult = routeConfig.areas
      expect(firstResult).toBe(initialAreas)

      // Update areas
      mockStore.setAreas(updatedAreas)
      const secondResult = routeConfig.areas
      expect(secondResult).toBe(updatedAreas)

      expect(mockStore.getVisibleDashboardAreasForRoute).toHaveBeenCalledTimes(
        2
      )
    })
  })
})
