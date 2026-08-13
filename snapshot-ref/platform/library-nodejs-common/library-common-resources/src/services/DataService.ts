import type { Logger } from '../types/Logger'

/**
 * DataService interface for cron services.
 * Provides the contract for methods needed by cron leader election and job tracking.
 *
 * Services should implement this interface with their own DataService that makes
 * appropriate calls to their data layer (e.g., via API Gateway).
 */
export interface DataService {
  /**
   * Get a document by ID from the specified index.
   */
  getDocument(
    index: string,
    docId: string,
    requestId?: string,
    userId?: string
  ): Promise<any>

  /**
   * Search documents in the specified index.
   * Returns search results (format may vary by implementation - could be raw ES response or wrapped).
   */
  searchDocuments(
    index: string,
    query: any,
    requestId?: string,
    userId?: string
  ): Promise<any>

  /**
   * Create or update a document by ID in the specified index.
   */
  createOrUpdateDocument(
    index: string,
    docId: string,
    document: any,
    requestId?: string,
    userId?: string
  ): Promise<any>

  /**
   * Delete a document by ID from the specified index.
   */
  deleteDocument(
    index: string,
    docId: string,
    requestId?: string,
    userId?: string
  ): Promise<any>
}

/**
 * Options for creating a DataService adapter.
 * This is provided for services that want to create an adapter wrapper
 * around their existing DataService to match the interface.
 */
export interface DataServiceAdapterOptions {
  dataService: any
  logger: Logger
  getEsIndex: (index: string) => string
}
