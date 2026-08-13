import type { QueryClient } from '@tanstack/react-query'
import type { ProductSetupDomain } from '@/library-common-resources/validators/domains/ProductSetup'
import type { DebugLogger } from '@/src/libs/logger'
import type ProductSetupRestService from '@/src/libs/RestService/ProductSetupRestService'

/**
 * Query key factory for product setup related queries
 */
export const productSetupKeys = {
  all: ['productSetup'] as const,
  config: () => [...productSetupKeys.all, 'config'] as const,
  status: () => [...productSetupKeys.all, 'status'] as const,
  statusPolling: () => [...productSetupKeys.all, 'statusPolling'] as const
}

/**
 * Service for handling product setup configuration and status queries with TanStack Query caching.
 * This service centralizes product setup configuration and status fetching, as well as cache invalidation,
 * to avoid duplicate network requests and ensure cache consistency.
 */
export class ProductSetupQueryService {
  constructor(
    private readonly productSetupRestService: ProductSetupRestService,
    private readonly queryClient: QueryClient,
    private readonly logger: DebugLogger
  ) {}

  /**
   * Fetches product setup configuration using TanStack Query for caching
   * This method ensures that multiple calls to get product setup configuration
   * will use the same cached response, avoiding duplicate network requests
   */
  async fetchProductSetupConfig(): Promise<ProductSetupDomain.ProductSetupConfigResponse | null> {
    try {
      const result = await this.queryClient.fetchQuery({
        queryKey: productSetupKeys.config(),
        queryFn:
          async (): Promise<ProductSetupDomain.ProductSetupConfigResponse> => {
            return await this.productSetupRestService.config()
          },
        staleTime: 1000 * 30, // 30 seconds - consider data fresh for 30 seconds
        gcTime: 1000 * 60 * 5 // 5 minutes - keep in cache for 5 minutes
      })
      return result
    } catch (error) {
      this.logger.error('Failed to fetch product setup configuration', {
        error
      })
      return null
    }
  }

  /**
   * Fetches product setup status using TanStack Query for caching
   * This method ensures that multiple calls to get product setup status
   * will use the same cached response, avoiding duplicate network requests
   */
  async fetchProductSetupStatus(): Promise<ProductSetupDomain.ProductSetupStatusResponse | null> {
    try {
      const result = await this.queryClient.fetchQuery({
        queryKey: productSetupKeys.statusPolling(),
        queryFn:
          async (): Promise<ProductSetupDomain.ProductSetupStatusResponse> => {
            return await this.productSetupRestService.status()
          },
        staleTime: 1000 * 30, // 30 seconds - consider data fresh for 30 seconds
        gcTime: 1000 * 60 * 5 // 5 minutes - keep in cache for 5 minutes
      })
      return result
    } catch (error) {
      this.logger.error('Failed to fetch product setup status', { error })
      return null
    }
  }

  /**
   * Fetches product setup status with polling-friendly cache settings
   * Used specifically for bootstrap polling scenarios where we want fresher data
   */
  async fetchProductSetupStatusForPolling(): Promise<ProductSetupDomain.ProductSetupStatusResponse | null> {
    try {
      const result = await this.queryClient.fetchQuery({
        queryKey: productSetupKeys.status(),
        queryFn:
          async (): Promise<ProductSetupDomain.ProductSetupStatusResponse> => {
            return await this.productSetupRestService.status()
          },
        staleTime: 1000 * 2, // 2 seconds - align with polling interval
        gcTime: 1000 * 60 * 5 // 5 minutes - keep in cache for 5 minutes
      })
      return result
    } catch (error) {
      this.logger.error('Failed to fetch product setup status for polling', {
        error
      })
      return null
    }
  }

  /**
   * Invalidates the product setup configuration cache
   * Call this after operations that change the product setup configuration
   */
  async invalidateProductSetupConfig(): Promise<void> {
    await this.queryClient.invalidateQueries({
      queryKey: productSetupKeys.config()
    })
  }

  /**
   * Invalidates the product setup status cache
   * Call this after operations that change the product setup status (e.g., configuration changes)
   */
  async invalidateProductSetupStatus(): Promise<void> {
    await this.queryClient.invalidateQueries({
      queryKey: productSetupKeys.status()
    })
  }

  /**
   * Invalidates all product setup related caches
   * Call this after major configuration changes that affect both config and status
   */
  async invalidateAllProductSetup(): Promise<void> {
    await this.queryClient.invalidateQueries({
      queryKey: productSetupKeys.all
    })
  }
}
