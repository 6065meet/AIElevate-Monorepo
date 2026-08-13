import type { z } from 'zod'
import {
  BadGatewayError,
  ValidationError
} from '@/library-common-resources/errors/exceptions'
import type {
  FetchClientRequestConfig,
  FetchClientResponse
} from '@/library-common-resources/http'
import { isFetchClientError } from '@/library-common-resources/http'
import { RelationalDataDomain } from '@/library-common-resources/validators/domains/RelationalData'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'

/**
 * Correlation identifiers forwarded to the gateway as request headers. This is
 * a transport concern rather than domain data, so it lives with the client
 * instead of in the shared validator domain.
 */
export interface RelationalDataRequestContext {
  requestId?: string
  userId?: string
}

/**
 * Typed client for the relational data (PostgreSQL) endpoints exposed through
 * the API gateway. Covers readiness, single-row CRUD, table queries, bulk
 * operations, and atomic transactions.
 *
 * Domain repositories should consume this client; routes and controllers
 * should not pass table names directly.
 */
export class RelationalDataService extends BaseEnvironment {
  /**
   * Public API Methods
   */

  /**
   * Gets the relational data service readiness status through the gateway
   */
  async getStatus(
    context: RelationalDataRequestContext = {}
  ): Promise<RelationalDataDomain.RelationalDataStatusResponse> {
    const data = await this._send('getStatus', context, {}, config =>
      this.environment.fetchClient.get(`${this._baseUrl}/status`, config)
    )

    return this._parseResponse(
      RelationalDataDomain.validators.RelationalDataStatusResponseSchema,
      data,
      'status'
    )
  }

  /**
   * Lists rows from a registered relational table with offset pagination
   */
  async listRows(
    table: string,
    options: { page?: number; pageSize?: number } = {},
    context: RelationalDataRequestContext = {}
  ): Promise<RelationalDataDomain.PaginatedTableResponse> {
    const page = options.page ?? 1
    const pageSize = options.pageSize ?? 50

    this._parseRequest(
      RelationalDataDomain.validators.TableQueryRequestSchema.pick({
        page: true,
        page_size: true
      }),
      { page, page_size: pageSize },
      'pagination options'
    )

    const searchParams = new URLSearchParams({
      page: String(page),
      page_size: String(pageSize)
    })
    const url = `${this._baseUrl}/tables/${this._pathSegment(table)}?${searchParams.toString()}`

    const data = await this._send(
      'listRows',
      context,
      { table, page, pageSize },
      config => this.environment.fetchClient.get(url, config)
    )

    return this._parseResponse(
      RelationalDataDomain.validators.PaginatedTableResponseSchema,
      data,
      'table listing'
    )
  }

  /**
   * Gets one row by identifier with optional eager-loaded relationships
   */
  async getRow(
    table: string,
    id: string,
    joins: string[] = [],
    context: RelationalDataRequestContext = {}
  ): Promise<RelationalDataDomain.RowResponse> {
    this._parseRequest(
      RelationalDataDomain.validators.RelationalDataIdentifierSchema,
      id,
      'row identifier'
    )

    const normalizedJoins = joins.map(join => this._nonEmpty(join, 'join'))
    const query = normalizedJoins.length
      ? `?${new URLSearchParams({ joins: normalizedJoins.join(',') }).toString()}`
      : ''
    const url = `${this._baseUrl}/tables/${this._pathSegment(table)}/${this._pathSegment(id)}${query}`

    const data = await this._send(
      'getRow',
      context,
      { table, id, joins: normalizedJoins },
      config => this.environment.fetchClient.get(url, config)
    )

    return this._parseResponse(
      RelationalDataDomain.validators.RowResponseSchema,
      data,
      'row'
    )
  }

  /**
   * Queries a registered relational table with filters, joins, and ordering
   */
  async queryRows(
    table: string,
    request: RelationalDataDomain.TableQueryRequest,
    context: RelationalDataRequestContext = {}
  ): Promise<RelationalDataDomain.PaginatedTableResponse> {
    const body = this._parseRequest(
      RelationalDataDomain.validators.TableQueryRequestSchema,
      request,
      'table query body'
    )
    const url = `${this._baseUrl}/tables/${this._pathSegment(table)}/query`

    const data = await this._send('queryRows', context, { table }, config =>
      this.environment.fetchClient.post(url, body, config)
    )

    return this._parseResponse(
      RelationalDataDomain.validators.PaginatedTableResponseSchema,
      data,
      'table listing'
    )
  }

  /**
   * Creates one row in a registered relational table
   */
  async createRow(
    table: string,
    request: RelationalDataDomain.CreateRowRequest,
    context: RelationalDataRequestContext = {}
  ): Promise<RelationalDataDomain.RowResponse> {
    const body = this._parseRequest(
      RelationalDataDomain.validators.CreateRowRequestSchema,
      request,
      'create row body'
    )
    const url = `${this._baseUrl}/tables/${this._pathSegment(table)}`

    const data = await this._send('createRow', context, { table }, config =>
      this.environment.fetchClient.post(url, body, config)
    )

    return this._parseResponse(
      RelationalDataDomain.validators.RowResponseSchema,
      data,
      'row'
    )
  }

  /**
   * Updates selected fields on one relational row
   */
  async updateRow(
    table: string,
    id: string,
    request: RelationalDataDomain.UpdateRowRequest,
    context: RelationalDataRequestContext = {}
  ): Promise<RelationalDataDomain.RowResponse> {
    this._parseRequest(
      RelationalDataDomain.validators.RelationalDataIdentifierSchema,
      id,
      'row identifier'
    )

    const body = this._parseRequest(
      RelationalDataDomain.validators.UpdateRowRequestSchema,
      request,
      'update row body'
    )
    const url = `${this._baseUrl}/tables/${this._pathSegment(table)}/${this._pathSegment(id)}`

    const data = await this._send('updateRow', context, { table, id }, config =>
      this.environment.fetchClient.put(url, body, config)
    )

    return this._parseResponse(
      RelationalDataDomain.validators.RowResponseSchema,
      data,
      'row'
    )
  }

  /**
   * Creates or updates one relational row by identifier
   */
  async upsertRow(
    table: string,
    request: RelationalDataDomain.UpsertRowRequest,
    context: RelationalDataRequestContext = {}
  ): Promise<RelationalDataDomain.RowResponse> {
    const body = this._parseRequest(
      RelationalDataDomain.validators.UpsertRowRequestSchema,
      request,
      'upsert row body'
    )
    const url = `${this._baseUrl}/tables/${this._pathSegment(table)}/upsert`

    const data = await this._send(
      'upsertRow',
      context,
      { table, id: body.id },
      config => this.environment.fetchClient.post(url, body, config)
    )

    return this._parseResponse(
      RelationalDataDomain.validators.RowResponseSchema,
      data,
      'row'
    )
  }

  /**
   * Deletes one relational row by identifier
   */
  async deleteRow(
    table: string,
    id: string,
    context: RelationalDataRequestContext = {}
  ): Promise<void> {
    this._parseRequest(
      RelationalDataDomain.validators.RelationalDataIdentifierSchema,
      id,
      'row identifier'
    )

    const url = `${this._baseUrl}/tables/${this._pathSegment(table)}/${this._pathSegment(id)}`

    await this._send('deleteRow', context, { table, id }, config =>
      this.environment.fetchClient.delete(url, undefined, config)
    )
  }

  /**
   * Creates multiple rows in one relational bulk request
   */
  async bulkCreate(
    table: string,
    request: RelationalDataDomain.BulkCreateRequest,
    context: RelationalDataRequestContext = {}
  ): Promise<RelationalDataDomain.BulkOperationResponse> {
    const body = this._parseRequest(
      RelationalDataDomain.validators.BulkCreateRequestSchema,
      request,
      'bulk create body'
    )
    const url = `${this._baseUrl}/tables/${this._pathSegment(table)}/bulk`

    const data = await this._send(
      'bulkCreate',
      context,
      { table, rowCount: body.rows.length },
      config => this.environment.fetchClient.post(url, body, config)
    )

    return this._parseResponse(
      RelationalDataDomain.validators.BulkOperationResponseSchema,
      data,
      'bulk operation'
    )
  }

  /**
   * Updates multiple relational rows in one bulk request
   */
  async bulkUpdate(
    table: string,
    request: RelationalDataDomain.BulkUpdateRequest,
    context: RelationalDataRequestContext = {}
  ): Promise<RelationalDataDomain.BulkOperationResponse> {
    const body = this._parseRequest(
      RelationalDataDomain.validators.BulkUpdateRequestSchema,
      request,
      'bulk update body'
    )
    const url = `${this._baseUrl}/tables/${this._pathSegment(table)}/bulk`

    const data = await this._send(
      'bulkUpdate',
      context,
      { table, rowCount: body.rows.length },
      config => this.environment.fetchClient.put(url, body, config)
    )

    return this._parseResponse(
      RelationalDataDomain.validators.BulkOperationResponseSchema,
      data,
      'bulk operation'
    )
  }

  /**
   * Deletes multiple relational rows in one bulk request
   */
  async bulkDelete(
    table: string,
    request: RelationalDataDomain.BulkDeleteRequest,
    context: RelationalDataRequestContext = {}
  ): Promise<RelationalDataDomain.BulkOperationResponse> {
    const body = this._parseRequest(
      RelationalDataDomain.validators.BulkDeleteRequestSchema,
      request,
      'bulk delete body'
    )
    const url = `${this._baseUrl}/tables/${this._pathSegment(table)}/bulk`

    const data = await this._send(
      'bulkDelete',
      context,
      { table, idCount: body.ids.length },
      config => this.environment.fetchClient.delete(url, body, config)
    )

    return this._parseResponse(
      RelationalDataDomain.validators.BulkOperationResponseSchema,
      data,
      'bulk operation'
    )
  }

  /**
   * Executes a recursive set of relational operations atomically
   */
  async executeTransaction(
    request: RelationalDataDomain.TransactionRequest,
    context: RelationalDataRequestContext = {}
  ): Promise<RelationalDataDomain.TransactionResponse> {
    const body = this._parseRequest(
      RelationalDataDomain.validators.TransactionRequestSchema,
      request,
      'transaction body'
    )
    const url = `${this._baseUrl}/transactions`

    const data = await this._send(
      'executeTransaction',
      context,
      { operationCount: body.operations.length },
      config => this.environment.fetchClient.post(url, body, config)
    )

    return this._parseResponse(
      RelationalDataDomain.validators.TransactionResponseSchema,
      data,
      'transaction'
    )
  }

  /**
   * Private Implementation
   */

  /**
   * Builds the relational data API base URL exposed by the gateway
   */
  private get _baseUrl(): string {
    return `${this.appConfig.apiGatewayUrl.replace(/\/$/, '')}/relational-data/api/v1`
  }

  /**
   * Issues one gateway request, logging and normalizing any transport failure.
   * Callers validate the returned payload themselves via _parseResponse.
   */
  private async _send(
    operation: string,
    context: RelationalDataRequestContext,
    metadata: Record<string, unknown>,
    send: (
      config: FetchClientRequestConfig
    ) => Promise<FetchClientResponse<unknown>>
  ): Promise<unknown> {
    try {
      const response = await send(this._requestConfig(context))

      return response.data
    } catch (error) {
      this.logger.error({
        message: `Gateway call failed during relational data ${operation}`,
        requestId: context.requestId || 'unknown',
        userId: context.userId || 'unknown',
        metadata: {
          ...metadata,
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      })

      throw this._gatewayError(operation, error)
    }
  }

  /**
   * Converts a transport failure into a BadGatewayError carrying the upstream
   * detail, which FetchClient otherwise leaves buried in error.response.data
   */
  private _gatewayError(operation: string, error: unknown): Error {
    if (!isFetchClientError(error)) {
      return error instanceof Error ? error : new Error(String(error))
    }

    const status = error.response?.status
    const detail = this._upstreamDetail(error.response?.data)

    return new BadGatewayError(
      [
        `Relational data gateway call failed during ${operation}`,
        status ? ` (status ${status})` : '',
        detail ? `: ${detail}` : ''
      ].join('')
    )
  }

  /**
   * Reads the FastAPI `detail` field off an upstream error payload
   */
  private _upstreamDetail(data: unknown): string | undefined {
    if (!data || typeof data !== 'object' || !('detail' in data)) {
      return undefined
    }

    const detail = data.detail

    if (detail === undefined || detail === null) {
      return undefined
    }

    return typeof detail === 'string' ? detail : JSON.stringify(detail)
  }

  /**
   * Validates and URL-encodes one dynamic path segment
   */
  private _pathSegment(value: string): string {
    return encodeURIComponent(this._nonEmpty(value, 'path segment'))
  }

  /**
   * Trims and validates a required string value
   */
  private _nonEmpty(value: string, label: string): string {
    const normalized = value.trim()

    if (!normalized) {
      throw new ValidationError(`${label} must not be empty`)
    }

    return normalized
  }

  /**
   * Validates caller-supplied input, reporting failures as a 400 rather than
   * letting a raw ZodError surface as a 500
   */
  private _parseRequest<S extends z.ZodType>(
    schema: S,
    value: unknown,
    label: string
  ): z.output<S> {
    const result = schema.safeParse(value)

    if (!result.success) {
      throw new ValidationError(
        `Invalid ${label} for relational data request`,
        result.error
      )
    }

    return result.data
  }

  /**
   * Validates a gateway response envelope. A mismatch here means the upstream
   * broke its contract, so it is reported as a 502 rather than a 400.
   */
  private _parseResponse<S extends z.ZodType>(
    schema: S,
    value: unknown,
    operation: string
  ): z.output<S> {
    const result = schema.safeParse(value)

    if (!result.success) {
      throw new BadGatewayError(
        `Relational data gateway returned an unexpected ${operation} response`
      )
    }

    return result.data
  }

  /**
   * Builds timeout and correlation configuration for gateway requests
   */
  private _requestConfig(
    context: RelationalDataRequestContext
  ): FetchClientRequestConfig {
    const headers: Record<string, string> = {}

    if (context.requestId) {
      headers['x-request-id'] = context.requestId
    }
    if (context.userId) {
      headers['x-user-id'] = context.userId
    }

    return {
      headers,
      timeout: this.appConfig.relationalDataRequestTimeoutMs
    }
  }
}
