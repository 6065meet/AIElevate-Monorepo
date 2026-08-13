import { Router } from 'express'
import { z } from 'zod'
import {
  getExceptionMessage,
  ValidationError
} from '@/library-common-resources/errors/exceptions'
import { Fixtures } from '@/library-common-resources/testing/fixtures'
import { ValidatorMiddlewareFactory } from '@/library-common-resources/utils/middlewares/ValidatorMiddlewareFactory'
import { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import { getValidatorMiddlewareFactoryParams } from '@/src/lib/validatorMiddlewareFactory'

const router = Router()

const withValidators = new ValidatorMiddlewareFactory(
  getValidatorMiddlewareFactoryParams()
).create()

// TruePay mappers for ES ↔ API conversion
const {
  mapContractToApiResponse,
  mapPayerToApiResponse,
  mapStandardChargeToApiResponse,
  mapProvisionToApiResponse,
  mapModifierToApiResponse
} = ContractDomain.mappers

// Generate a random number of contracts between 50 and 150
const randomContractCount = Fixtures.utils.random(50, 150)
// Use TruePay fixtures for ES-structured data
const truePayFixtures = Fixtures.truepayContracts({
  seed: 1,
  count: randomContractCount
})

/**
 * Generic sorting helper for arrays
 * @param items Array of items to sort
 * @param sort Sort configuration with field and order
 * @returns Sorted array (mutates original)
 */
function applySorting<T extends Record<string, unknown>>(
  items: T[],
  sort?: { field: string; order?: 'asc' | 'desc' }
): T[] {
  if (!sort?.field) return items

  const { field, order = 'asc' } = sort
  const direction = order === 'desc' ? -1 : 1

  return items.sort((a, b) => {
    const aVal = a[field]
    const bVal = b[field]

    // Handle null/undefined
    if (aVal == null && bVal == null) return 0
    if (aVal == null) return direction
    if (bVal == null) return -direction

    // String comparison
    if (typeof aVal === 'string' && typeof bVal === 'string') {
      return aVal.localeCompare(bVal) * direction
    }

    // Number comparison
    if (typeof aVal === 'number' && typeof bVal === 'number') {
      return (aVal - bVal) * direction
    }

    // Date comparison
    if (aVal instanceof Date && bVal instanceof Date) {
      return (aVal.getTime() - bVal.getTime()) * direction
    }

    // Fallback to string comparison
    return String(aVal).localeCompare(String(bVal)) * direction
  })
}

/**
 * @swagger
 * /contracts/payers:
 *   post:
 *     summary: List contract payers with search, sort, and pagination
 *     description: Retrieves a paginated list of payers associated with contracts. Supports text search by payer name, sorting, and both limit-offset and bookmark-based pagination.
 *     tags:
 *       - Contracts
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               search:
 *                 type: string
 *                 description: Search term to filter payers by name (case-insensitive partial match)
 *                 example: "Blue Cross"
 *               sort:
 *                 type: object
 *                 description: Sorting configuration
 *                 properties:
 *                   field:
 *                     type: string
 *                     description: Field to sort by
 *                     enum: [id, name]
 *                     example: "name"
 *                   order:
 *                     type: string
 *                     description: Sort order
 *                     enum: [asc, desc]
 *                     default: asc
 *                     example: "asc"
 *                 required:
 *                   - field
 *               paging:
 *                 oneOf:
 *                   - type: object
 *                     title: Limit-Offset Pagination
 *                     properties:
 *                       type:
 *                         type: string
 *                         enum: [limit-offset]
 *                         description: Pagination type
 *                       limit:
 *                         type: integer
 *                         minimum: 1
 *                         maximum: 1000
 *                         description: Number of results to return
 *                         example: 25
 *                       offset:
 *                         type: integer
 *                         minimum: 0
 *                         description: Number of results to skip
 *                         example: 0
 *                     required:
 *                       - type
 *                       - limit
 *                       - offset
 *                   - type: object
 *                     title: Bookmark Pagination
 *                     properties:
 *                       type:
 *                         type: string
 *                         enum: [bookmark]
 *                         description: Pagination type
 *                       pageSize:
 *                         type: integer
 *                         minimum: 1
 *                         maximum: 1000
 *                         description: Number of results per page
 *                         example: 50
 *                       searchAfter:
 *                         type: array
 *                         items:
 *                           oneOf:
 *                             - type: string
 *                             - type: number
 *                         description: Cursor from previous response for next page
 *                         example: ["payer-abc123"]
 *                     required:
 *                       - type
 *                       - pageSize
 *     responses:
 *       200:
 *         description: Successfully retrieved payers list
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 totals:
 *                   type: object
 *                   properties:
 *                     count:
 *                       type: integer
 *                       minimum: 0
 *                       description: Total number of payers matching the search criteria
 *                       example: 42
 *                   required:
 *                     - count
 *                 docs:
 *                   type: array
 *                   description: Array of payer objects for the current page
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: string
 *                         description: Unique payer identifier
 *                         example: "payer-123"
 *                       name:
 *                         type: string
 *                         description: Payer name
 *                         example: "Blue Cross Blue Shield"
 *                     required:
 *                       - id
 *                       - name
 *                 searchAfter:
 *                   type: array
 *                   items:
 *                     oneOf:
 *                       - type: string
 *                       - type: number
 *                   description: Cursor for next page (only present if more results exist)
 *                   example: ["payer-xyz789"]
 *               required:
 *                 - totals
 *                 - docs
 *       400:
 *         description: Invalid request parameters
 *       500:
 *         description: Internal server error
 */
router.post(
  '/payers',
  withValidators({
    method: 'post',
    path: '/contracts/payers',
    summary: 'List contracts payers with search, sort, filter, and pagination',
    body: {
      description: 'Request body for filtering, sorting, and pagination',
      schema: ContractDomain.validators.PayersGetRequestSchema
    },
    response: {
      description: 'Paginated list of payers',
      schema: ContractDomain.validators.PayersGetPaginatedResponseSchema,
      parsingStrategy: 'strict'
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved contracts payers list',
      onError: 'Failed to retrieve contracts payers list'
    }
  })(async ({ send, body }) => {
    // Get all TruePay payers and map to API format
    const allPayers = truePayFixtures.payers.list().map(mapPayerToApiResponse)

    // Apply search if provided
    let filteredPayers = allPayers
    if (body?.search) {
      const searchLower = body.search.toLowerCase()
      filteredPayers = allPayers.filter(payer =>
        payer.name.toLowerCase().includes(searchLower)
      )
    }

    // Apply sorting if provided
    if (body?.sort) {
      applySorting(filteredPayers, body.sort)
    }

    // Handle pagination
    const paging = body?.paging
    let pagePayers: typeof allPayers
    let searchAfter: (string | number)[] | undefined

    if (!paging) {
      // No pagination specified - return first 50 items
      pagePayers = filteredPayers.slice(0, 50)
    } else if (paging.type === 'limit-offset') {
      // Limit/offset pagination
      const { limit, offset } = paging
      pagePayers = filteredPayers.slice(offset, offset + limit)
    } else {
      // Bookmark-based pagination
      const { pageSize, searchAfter: currentSearchAfter } = paging

      let startIndex = 0
      if (currentSearchAfter && currentSearchAfter.length > 0) {
        const lastId = currentSearchAfter[0] as string
        const lastIndex = filteredPayers.findIndex(p => p.id === lastId)
        startIndex = lastIndex >= 0 ? lastIndex + 1 : 0
      }

      pagePayers = filteredPayers.slice(startIndex, startIndex + pageSize)

      // Set searchAfter for next page
      if (
        pagePayers.length > 0 &&
        startIndex + pageSize < filteredPayers.length
      ) {
        const lastPayer = pagePayers[pagePayers.length - 1]
        searchAfter = [lastPayer.id]
      }
    }

    send({
      totals: {
        count: filteredPayers.length
      },
      docs: pagePayers,
      searchAfter
    })
  })
)

/**
 * @swagger
 * /contracts/list:
 *   post:
 *     summary: List contracts with search, sort, filter, and pagination
 *     description: Retrieves a paginated list of contracts with advanced filtering capabilities. Supports text search across contract name, payer, and provider fields. Filter by status, date ranges, and specific payers. Includes both limit-offset and bookmark-based pagination.
 *     tags:
 *       - Contracts
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               search:
 *                 type: string
 *                 description: Search term to filter contracts across name, payer, and provider fields (case-insensitive partial match)
 *                 example: "hospital"
 *               name:
 *                 type: string
 *                 description: Filter by contract name (case-insensitive partial match)
 *                 example: "Medicare"
 *               payers:
 *                 type: array
 *                 items:
 *                   type: string
 *                 description: Filter by specific payer names (case-insensitive exact match)
 *                 example: ["Blue Cross Blue Shield", "Aetna"]
 *               status:
 *                 type: string
 *                 description: Filter by contract status
 *                 enum: [active, draft, expired, inactive]
 *                 example: "active"
 *               effectiveDate:
 *                 type: object
 *                 description: Filter by effective date using comparison operator
 *                 properties:
 *                   operator:
 *                     type: string
 *                     description: Comparison operator
 *                     enum: [">=", ">", "<", "<="]
 *                     example: ">="
 *                   value:
 *                     type: string
 *                     format: date
 *                     description: Date value in ISO format (YYYY-MM-DD)
 *                     example: "2024-01-01"
 *                 required:
 *                   - operator
 *                   - value
 *               endDate:
 *                 type: object
 *                 description: Filter by end date using comparison operator
 *                 properties:
 *                   operator:
 *                     type: string
 *                     description: Comparison operator
 *                     enum: [">=", ">", "<", "<="]
 *                     example: "<="
 *                   value:
 *                     type: string
 *                     format: date
 *                     description: Date value in ISO format (YYYY-MM-DD)
 *                     example: "2025-12-31"
 *                 required:
 *                   - operator
 *                   - value
 *               sort:
 *                 type: object
 *                 description: Sorting configuration
 *                 properties:
 *                   field:
 *                     type: string
 *                     description: Field to sort by
 *                     enum: [id, contractName, payer, provider, status, effectiveDate, endDate]
 *                     example: "contractName"
 *                   order:
 *                     type: string
 *                     description: Sort order
 *                     enum: [asc, desc]
 *                     default: asc
 *                     example: "asc"
 *                 required:
 *                   - field
 *               paging:
 *                 oneOf:
 *                   - type: object
 *                     title: Limit-Offset Pagination
 *                     properties:
 *                       type:
 *                         type: string
 *                         enum: [limit-offset]
 *                       limit:
 *                         type: integer
 *                         minimum: 1
 *                         maximum: 1000
 *                         example: 25
 *                       offset:
 *                         type: integer
 *                         minimum: 0
 *                         example: 0
 *                     required:
 *                       - type
 *                       - limit
 *                       - offset
 *                   - type: object
 *                     title: Bookmark Pagination
 *                     properties:
 *                       type:
 *                         type: string
 *                         enum: [bookmark]
 *                       pageSize:
 *                         type: integer
 *                         minimum: 1
 *                         maximum: 1000
 *                         example: 50
 *                       searchAfter:
 *                         type: array
 *                         items:
 *                           oneOf:
 *                             - type: string
 *                             - type: number
 *                         example: ["contract-abc123"]
 *                     required:
 *                       - type
 *                       - pageSize
 *     responses:
 *       200:
 *         description: Successfully retrieved contracts list
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 totals:
 *                   type: object
 *                   properties:
 *                     count:
 *                       type: integer
 *                       minimum: 0
 *                       description: Total number of contracts matching the filter criteria
 *                       example: 156
 *                   required:
 *                     - count
 *                 docs:
 *                   type: array
 *                   description: Array of contract objects for the current page
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: string
 *                         description: Unique contract identifier
 *                         example: "contract-123"
 *                       contractName:
 *                         type: string
 *                         description: Name of the contract
 *                         example: "Medicare Part B Agreement"
 *                       payer:
 *                         type: string
 *                         description: Payer name
 *                         example: "Blue Cross Blue Shield"
 *                       provider:
 *                         type: string
 *                         description: Provider name
 *                         example: "Regional Medical Center"
 *                       organizationIds:
 *                         type: array
 *                         items:
 *                           type: string
 *                         description: Array of organization IDs associated with the contract
 *                         example: ["org-123", "org-456"]
 *                       effectiveDate:
 *                         type: string
 *                         format: date
 *                         description: Contract effective date (ISO format)
 *                         example: "2024-01-01"
 *                       endDate:
 *                         type: string
 *                         format: date
 *                         description: Contract end date (ISO format)
 *                         example: "2025-12-31"
 *                       status:
 *                         type: string
 *                         enum: [active, draft, expired, inactive]
 *                         description: Contract status
 *                         example: "active"
 *                       createdAt:
 *                         type: string
 *                         format: date-time
 *                         description: Contract creation timestamp
 *                         example: "2024-01-15T10:30:00Z"
 *                       _status:
 *                         type: string
 *                         enum: [missingContract, uploadInProgress, processing, draft, published]
 *                         description: Internal processing status
 *                         example: "published"
 *                     required:
 *                       - id
 *                       - contractName
 *                       - payer
 *                       - provider
 *                       - organizationIds
 *                       - effectiveDate
 *                       - endDate
 *                       - status
 *                       - _status
 *                 searchAfter:
 *                   type: array
 *                   items:
 *                     oneOf:
 *                       - type: string
 *                       - type: number
 *                   description: Cursor for next page (only present if more results exist)
 *                   example: ["contract-xyz789"]
 *               required:
 *                 - totals
 *                 - docs
 *       400:
 *         description: Invalid request parameters
 *       500:
 *         description: Internal server error
 */
router.post(
  '/list',
  withValidators({
    method: 'post',
    path: '/contracts/list',
    summary: 'List contracts with search, sort, filter, and pagination',
    body: {
      description: 'Request body for filtering, sorting, and pagination',
      schema: ContractDomain.validators.ContractsGetRequestSchema
    },
    response: {
      description: 'Paginated list of contracts',
      schema: ContractDomain.validators.ContractsGetPaginatedResponseSchema,
      parsingStrategy: 'strict'
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved contracts list',
      onError: 'Failed to retrieve contracts list'
    }
  })(async ({ send, body, locals }) => {
    const orgs =
      await locals.environment.organizationsController.getAllOrganizations()

    // Get TruePay contracts and map to API format
    const truePayContracts = truePayFixtures.contracts.list({
      orgIds: Fixtures.utils.getIds(orgs)
    })

    // Get payers for resolving payer names
    const payers = truePayFixtures.payers.list()
    const payerMap = new Map(payers.map(p => [p.payer_id, p.payer_name]))

    // Map to API format, resolving payer names
    const allContracts = truePayContracts.map(contract => {
      const apiContract = mapContractToApiResponse(contract)
      // Try to resolve payer name from first charge's payer_id
      const contractCharges = truePayFixtures.charges.list({
        contractId: contract.id
      })
      if (contractCharges.length > 0) {
        const payerName = payerMap.get(contractCharges[0].payer_id)
        if (payerName) {
          apiContract.payer = payerName
        }
      }
      return apiContract
    })

    // Apply search if provided
    let filteredContracts = allContracts
    if (body?.search) {
      const searchLower = body.search.toLowerCase()
      filteredContracts = allContracts.filter(
        contract =>
          contract.contractName.toLowerCase().includes(searchLower) ||
          contract.payer?.toLowerCase().includes(searchLower) ||
          contract.provider?.toLowerCase().includes(searchLower)
      )
    }

    // Apply filters
    if (body?.name) {
      const nameLower = body.name.toLowerCase()
      filteredContracts = filteredContracts.filter(c =>
        c.contractName.toLowerCase().includes(nameLower)
      )
    }
    if (body?.payers && body.payers.length > 0) {
      const payersLower = body.payers.map(p => p.toLowerCase())
      filteredContracts = filteredContracts.filter(
        c => c.payer && payersLower.includes(c.payer.toLowerCase())
      )
    }
    if (body?.status) {
      filteredContracts = filteredContracts.filter(
        c => c.status === body.status
      )
    }
    if (body?.effectiveDate) {
      const { operator, value } = body.effectiveDate
      const filterDate = new Date(value)
      filteredContracts = filteredContracts.filter(c => {
        if (!c.effectiveDate) return false
        const date = new Date(c.effectiveDate)
        switch (operator) {
          case '>=':
            return date >= filterDate
          case '>':
            return date > filterDate
          case '<=':
            return date <= filterDate
          case '<':
            return date < filterDate
          default:
            return true
        }
      })
    }
    if (body?.endDate) {
      const { operator, value } = body.endDate
      const filterDate = new Date(value)
      filteredContracts = filteredContracts.filter(c => {
        if (!c.endDate) return false
        const date = new Date(c.endDate)
        switch (operator) {
          case '>=':
            return date >= filterDate
          case '>':
            return date > filterDate
          case '<=':
            return date <= filterDate
          case '<':
            return date < filterDate
          default:
            return true
        }
      })
    }

    // Apply sorting if provided
    if (body?.sort) {
      applySorting(filteredContracts, body.sort)
    }

    // Handle pagination
    const paging = body?.paging
    let pageContracts: typeof allContracts
    let searchAfter: (string | number)[] | undefined

    if (!paging) {
      // No pagination specified - return first 50 items
      pageContracts = filteredContracts.slice(0, 50)
    } else if (paging.type === 'limit-offset') {
      // Limit/offset pagination
      const { limit, offset } = paging
      pageContracts = filteredContracts.slice(offset, offset + limit)
    } else {
      // Bookmark-based pagination
      const { pageSize, searchAfter: currentSearchAfter } = paging

      let startIndex = 0
      if (currentSearchAfter && currentSearchAfter.length > 0) {
        const lastId = currentSearchAfter[0] as string
        const lastIndex = filteredContracts.findIndex(c => c.id === lastId)
        startIndex = lastIndex >= 0 ? lastIndex + 1 : 0
      }

      pageContracts = filteredContracts.slice(startIndex, startIndex + pageSize)

      // Set searchAfter for next page
      if (
        pageContracts.length > 0 &&
        startIndex + pageSize < filteredContracts.length
      ) {
        const lastContract = pageContracts[pageContracts.length - 1]
        searchAfter = [lastContract.id]
      }
    }

    send({
      totals: {
        count: filteredContracts.length
      },
      docs: pageContracts,
      searchAfter
    })
  })
)

router.get(
  '/template',
  withValidators({
    method: 'get',
    path: '/contracts/template',
    summary: 'Get contract template',
    response: {
      description: 'Contract template text',
      schema: ContractDomain.validators.ContractTemplateGetResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved contract template',
      onError: 'Failed to retrieve contract template'
    }
  })(async ({ send }) => {
    const template = {
      template: truePayFixtures.template
    }

    send(template)
  })
)

/**
 * @swagger
 * /contracts/{id}/provisions:
 *   post:
 *     summary: List contract provisions with search, sort, filter, and pagination
 *     description: Retrieves a paginated list of provisions for a specific contract. Supports text search across payer, plan, and description fields. Filter by payer and plan. Includes sorting and both limit-offset and bookmark-based pagination.
 *     tags:
 *       - Contracts
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Contract ID
 *         example: "contract-123"
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               search:
 *                 type: string
 *                 description: Search term to filter provisions across payer, plan, and description (case-insensitive partial match)
 *                 example: "prior authorization"
 *               payer:
 *                 type: string
 *                 description: Filter by payer name (case-insensitive exact match)
 *                 example: "Blue Cross Blue Shield"
 *               plan:
 *                 type: string
 *                 description: Filter by plan name (exact match)
 *                 example: "PPO"
 *               sort:
 *                 type: object
 *                 description: Sorting configuration
 *                 properties:
 *                   field:
 *                     type: string
 *                     description: Field to sort by
 *                     enum: [id, payer, plan, description]
 *                     example: "payer"
 *                   order:
 *                     type: string
 *                     description: Sort order
 *                     enum: [asc, desc]
 *                     default: asc
 *                     example: "asc"
 *                 required:
 *                   - field
 *               paging:
 *                 oneOf:
 *                   - type: object
 *                     title: Limit-Offset Pagination
 *                     properties:
 *                       type:
 *                         type: string
 *                         enum: [limit-offset]
 *                       limit:
 *                         type: integer
 *                         minimum: 1
 *                         maximum: 1000
 *                         example: 25
 *                       offset:
 *                         type: integer
 *                         minimum: 0
 *                         example: 0
 *                     required:
 *                       - type
 *                       - limit
 *                       - offset
 *                   - type: object
 *                     title: Bookmark Pagination
 *                     properties:
 *                       type:
 *                         type: string
 *                         enum: [bookmark]
 *                       pageSize:
 *                         type: integer
 *                         minimum: 1
 *                         maximum: 1000
 *                         example: 50
 *                       searchAfter:
 *                         type: array
 *                         items:
 *                           oneOf:
 *                             - type: string
 *                             - type: number
 *                         example: ["provision-abc123"]
 *                     required:
 *                       - type
 *                       - pageSize
 *     responses:
 *       200:
 *         description: Successfully retrieved provisions list
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 totals:
 *                   type: object
 *                   properties:
 *                     count:
 *                       type: integer
 *                       minimum: 0
 *                       description: Total number of provisions matching the filter criteria
 *                       example: 45
 *                   required:
 *                     - count
 *                 docs:
 *                   type: array
 *                   description: Array of provision objects for the current page
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: string
 *                         description: Unique provision identifier
 *                         example: "provision-123"
 *                       payer:
 *                         type: string
 *                         description: Payer name
 *                         example: "Blue Cross Blue Shield"
 *                       plan:
 *                         type: string
 *                         description: Plan name
 *                         example: "PPO"
 *                       description:
 *                         type: string
 *                         description: Provision description
 *                         example: "Prior authorization required for specialty drugs"
 *                     required:
 *                       - id
 *                       - payer
 *                       - plan
 *                       - description
 *                 searchAfter:
 *                   type: array
 *                   items:
 *                     oneOf:
 *                       - type: string
 *                       - type: number
 *                   description: Cursor for next page (only present if more results exist)
 *                   example: ["provision-xyz789"]
 *               required:
 *                 - totals
 *                 - docs
 *       400:
 *         description: Invalid request parameters
 *       404:
 *         description: Contract not found
 *       500:
 *         description: Internal server error
 */
router.post(
  '/:id/provisions',
  withValidators({
    method: 'post',
    path: '/contracts/:id/provisions',
    summary: 'Get contract provisions by contract ID',
    params: {
      description: 'Parameters for retrieving a contract by ID',
      schema: ContractDomain.validators.ContractDetailsGetRequestSchema
    },
    body: {
      description: 'Request body for filtering and pagination',
      schema: ContractDomain.validators.ContractProvisionsListRequestSchema
    },
    response: {
      description: 'Contract provisions list',
      schema: ContractDomain.validators.ContractProvisionsListResponseSchema,
      parsingStrategy: 'strict'
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved contract provisions',
      onError: 'Failed to retrieve contract provisions'
    }
  })(async ({ send, params, body, sendNotFoundError }) => {
    const contractId = params.id

    // Verify contract exists
    const contract = truePayFixtures.contracts.byId(contractId)
    if (!contract) {
      return sendNotFoundError({
        error: `Contract with ID ${contractId} not found`
      })
    }

    // Get all provisions for this contract (TruePay ES format)
    const allTruePayProvisions = truePayFixtures.provisions.list({ contractId })

    // Map TruePay ES provisions to API format for filtering
    const allProvisions = allTruePayProvisions.map(mapProvisionToApiResponse)

    // Apply filtering if provided
    let filteredProvisions = allProvisions
    if (body?.search) {
      const searchLower = body.search.toLowerCase()
      filteredProvisions = allProvisions.filter(provision => {
        // Search across payer, plan, and description
        return (
          provision.payer.toLowerCase().includes(searchLower) ||
          provision.plan.toLowerCase().includes(searchLower) ||
          provision.description.toLowerCase().includes(searchLower)
        )
      })
    }
    if (body?.payer) {
      const payerLC = body.payer.toLowerCase()
      filteredProvisions = filteredProvisions.filter(
        p => p.payer.toLowerCase() === payerLC
      )
    }
    if (body?.plan) {
      const bodyPlan = body.plan
      filteredProvisions = filteredProvisions.filter(p => p.plan === bodyPlan)
    }

    // Apply sorting if provided
    if (body?.sort) {
      applySorting(filteredProvisions, body.sort)
    }

    // Handle pagination
    const paging = body?.paging
    let pageProvisions: typeof allProvisions
    let searchAfter: (string | number)[] | undefined

    if (!paging) {
      // No pagination specified - return first 50 items
      pageProvisions = filteredProvisions.slice(0, 50)
    } else if (paging.type === 'limit-offset') {
      // Limit/offset pagination
      const { limit, offset } = paging
      pageProvisions = filteredProvisions.slice(offset, offset + limit)
    } else {
      // Bookmark-based pagination (simulated - in real implementation would use ES search_after)
      const { pageSize, searchAfter: currentSearchAfter } = paging

      let startIndex = 0
      if (currentSearchAfter && currentSearchAfter.length > 0) {
        // Find the index after the last item from previous page
        // In real implementation, ES would handle this with search_after
        const lastId = currentSearchAfter[0] as string
        const lastIndex = filteredProvisions.findIndex(p => p.id === lastId)
        startIndex = lastIndex >= 0 ? lastIndex + 1 : 0
      }

      pageProvisions = filteredProvisions.slice(
        startIndex,
        startIndex + pageSize
      )

      // Set searchAfter for next page (use last item's ID)
      if (
        pageProvisions.length > 0 &&
        startIndex + pageSize < filteredProvisions.length
      ) {
        const lastProvision = pageProvisions[pageProvisions.length - 1]
        searchAfter = [lastProvision.id]
      }
    }

    send({
      totals: {
        count: filteredProvisions.length
      },
      docs: pageProvisions,
      searchAfter
    })
  })
)

/**
 * @swagger
 * /contracts/{id}/modifiers:
 *   post:
 *     summary: List contract modifiers with search, sort, filter, and pagination
 *     description: Retrieves a paginated list of modifiers for a specific contract. Supports text search across modifier code, license number, payer, plan, and description fields. Filter by license number, payer, and plan. Includes sorting and both limit-offset and bookmark-based pagination.
 *     tags:
 *       - Contracts
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Contract ID
 *         example: "contract-123"
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               search:
 *                 type: string
 *                 description: Search term to filter modifiers across modifier code, license number, payer, plan, and description (case-insensitive partial match)
 *                 example: "bilateral"
 *               licenseNumber:
 *                 type: string
 *                 description: Filter by license number (case-insensitive exact match)
 *                 example: "LIC-12345"
 *               payer:
 *                 type: string
 *                 description: Filter by payer name (case-insensitive exact match)
 *                 example: "Cigna"
 *               plan:
 *                 type: string
 *                 description: Filter by plan name (exact match)
 *                 example: "EPO"
 *               sort:
 *                 type: object
 *                 description: Sorting configuration
 *                 properties:
 *                   field:
 *                     type: string
 *                     description: Field to sort by
 *                     enum: [id, modifier, licenseNumber, payer, plan, description]
 *                     example: "modifier"
 *                   order:
 *                     type: string
 *                     description: Sort order
 *                     enum: [asc, desc]
 *                     default: asc
 *                     example: "asc"
 *                 required:
 *                   - field
 *               paging:
 *                 oneOf:
 *                   - type: object
 *                     title: Limit-Offset Pagination
 *                     properties:
 *                       type:
 *                         type: string
 *                         enum: [limit-offset]
 *                       limit:
 *                         type: integer
 *                         minimum: 1
 *                         maximum: 1000
 *                         example: 25
 *                       offset:
 *                         type: integer
 *                         minimum: 0
 *                         example: 0
 *                     required:
 *                       - type
 *                       - limit
 *                       - offset
 *                   - type: object
 *                     title: Bookmark Pagination
 *                     properties:
 *                       type:
 *                         type: string
 *                         enum: [bookmark]
 *                       pageSize:
 *                         type: integer
 *                         minimum: 1
 *                         maximum: 1000
 *                         example: 50
 *                       searchAfter:
 *                         type: array
 *                         items:
 *                           oneOf:
 *                             - type: string
 *                             - type: number
 *                         example: ["modifier-abc123"]
 *                     required:
 *                       - type
 *                       - pageSize
 *     responses:
 *       200:
 *         description: Successfully retrieved modifiers list
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 totals:
 *                   type: object
 *                   properties:
 *                     count:
 *                       type: integer
 *                       minimum: 0
 *                       description: Total number of modifiers matching the filter criteria
 *                       example: 28
 *                   required:
 *                     - count
 *                 docs:
 *                   type: array
 *                   description: Array of modifier objects for the current page
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: string
 *                         description: Unique modifier identifier
 *                         example: "modifier-123"
 *                       modifier:
 *                         type: string
 *                         description: Modifier code (e.g., 25, 50, 59)
 *                         example: "25"
 *                       licenseNumber:
 *                         type: string
 *                         description: License number associated with the modifier
 *                         example: "LIC-12345"
 *                       payer:
 *                         type: string
 *                         description: Payer name
 *                         example: "Blue Cross Blue Shield"
 *                       plan:
 *                         type: string
 *                         description: Plan name
 *                         example: "PPO"
 *                       description:
 *                         type: string
 *                         description: Modifier description
 *                         example: "Significant, separately identifiable E/M service"
 *                     required:
 *                       - id
 *                       - modifier
 *                       - licenseNumber
 *                       - payer
 *                       - plan
 *                       - description
 *                 searchAfter:
 *                   type: array
 *                   items:
 *                     oneOf:
 *                       - type: string
 *                       - type: number
 *                   description: Cursor for next page (only present if more results exist)
 *                   example: ["modifier-xyz789"]
 *               required:
 *                 - totals
 *                 - docs
 *       400:
 *         description: Invalid request parameters
 *       404:
 *         description: Contract not found
 *       500:
 *         description: Internal server error
 */
router.post(
  '/:id/modifiers',
  withValidators({
    method: 'post',
    path: '/contracts/:id/modifiers',
    summary: 'Get contract modifiers by contract ID',
    params: {
      description: 'Parameters for retrieving a contract by ID',
      schema: ContractDomain.validators.ContractDetailsGetRequestSchema
    },
    body: {
      description: 'Request body for filtering and pagination',
      schema: ContractDomain.validators.ContractModifiersListRequestSchema
    },
    response: {
      description: 'Contract modifiers list',
      schema: ContractDomain.validators.ContractModifiersListResponseSchema,
      parsingStrategy: 'strict'
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved contract modifiers',
      onError: 'Failed to retrieve contract modifiers'
    }
  })(async ({ send, params, body, sendNotFoundError }) => {
    const contractId = params.id

    // Verify contract exists
    const contract = truePayFixtures.contracts.byId(contractId)
    if (!contract) {
      return sendNotFoundError({
        error: `Contract with ID ${contractId} not found`
      })
    }

    // Get all modifiers for this contract (TruePay ES format)
    const allTruePayModifiers = truePayFixtures.modifiers.list({ contractId })

    // Map TruePay ES modifiers to API format
    const allModifiers = allTruePayModifiers.map(mapModifierToApiResponse)

    // Apply filtering if provided
    let filteredModifiers = allModifiers
    if (body?.search) {
      const searchLower = body.search.toLowerCase()
      filteredModifiers = allModifiers.filter(modifier => {
        // Search across modifier, licenseNumber, payer, plan, and description
        return (
          modifier.modifier.toLowerCase().includes(searchLower) ||
          modifier.licenseNumber.toLowerCase().includes(searchLower) ||
          modifier.payer.toLowerCase().includes(searchLower) ||
          modifier.plan.toLowerCase().includes(searchLower) ||
          modifier.description.toLowerCase().includes(searchLower)
        )
      })
    }
    if (body?.licenseNumber) {
      const licenseNumberLC = body.licenseNumber.toLowerCase()
      filteredModifiers = filteredModifiers.filter(
        m => m.licenseNumber.toLowerCase() === licenseNumberLC
      )
    }
    if (body?.payer) {
      const payerLC = body.payer.toLowerCase()
      filteredModifiers = filteredModifiers.filter(
        m => m.payer.toLowerCase() === payerLC
      )
    }
    if (body?.plan) {
      const bodyPlan = body.plan
      filteredModifiers = filteredModifiers.filter(m => m.plan === bodyPlan)
    }

    // Apply sorting if provided
    if (body?.sort) {
      applySorting(filteredModifiers, body.sort)
    }

    // Handle pagination
    const paging = body?.paging
    let pageModifiers: typeof allModifiers
    let searchAfter: (string | number)[] | undefined

    if (!paging) {
      // No pagination specified - return first 50 items
      pageModifiers = filteredModifiers.slice(0, 50)
    } else if (paging.type === 'limit-offset') {
      // Limit/offset pagination
      const { limit, offset } = paging
      pageModifiers = filteredModifiers.slice(offset, offset + limit)
    } else {
      // Bookmark-based pagination (simulated - in real implementation would use ES search_after)
      const { pageSize, searchAfter: currentSearchAfter } = paging

      let startIndex = 0
      if (currentSearchAfter && currentSearchAfter.length > 0) {
        // Find the index after the last item from previous page
        // In real implementation, ES would handle this with search_after
        const lastId = currentSearchAfter[0] as string
        const lastIndex = filteredModifiers.findIndex(m => m.id === lastId)
        startIndex = lastIndex >= 0 ? lastIndex + 1 : 0
      }

      pageModifiers = filteredModifiers.slice(startIndex, startIndex + pageSize)

      // Set searchAfter for next page (use last item's ID)
      if (
        pageModifiers.length > 0 &&
        startIndex + pageSize < filteredModifiers.length
      ) {
        const lastModifier = pageModifiers[pageModifiers.length - 1]
        searchAfter = [lastModifier.id]
      }
    }

    send({
      totals: {
        count: filteredModifiers.length
      },
      docs: pageModifiers,
      searchAfter
    })
  })
)

/**
 * @swagger
 * /contracts/{id}/charges:
 *   post:
 *     summary: List contract charges with search, sort, filter, and pagination
 *     description: Retrieves a paginated list of charges (fee schedules) for a specific contract. Supports text search across code, code type, and values. Filter by code type and code. Includes sorting and both limit-offset and bookmark-based pagination.
 *     tags:
 *       - Contracts
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Contract ID
 *         example: "contract-123"
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               search:
 *                 type: string
 *                 description: Search term to filter charges across code, code type, and values (case-insensitive partial match)
 *                 example: "99213"
 *               codeType:
 *                 type: string
 *                 description: Filter by code type (case-insensitive exact match)
 *                 enum: [CPT, HCPCS, Revenue]
 *                 example: "CPT"
 *               code:
 *                 type: string
 *                 description: Filter by code (case-insensitive exact match)
 *                 example: "99213"
 *               sort:
 *                 type: object
 *                 description: Sorting configuration
 *                 properties:
 *                   field:
 *                     type: string
 *                     description: Field to sort by
 *                     enum: [id, code, codeType, codeDescription, contractedRate, medicareRate, percentOfBilled, percentOfMedicare]
 *                     example: "code"
 *                   order:
 *                     type: string
 *                     description: Sort order
 *                     enum: [asc, desc]
 *                     default: asc
 *                     example: "asc"
 *                 required:
 *                   - field
 *               paging:
 *                 oneOf:
 *                   - type: object
 *                     title: Limit-Offset Pagination
 *                     properties:
 *                       type:
 *                         type: string
 *                         enum: [limit-offset]
 *                       limit:
 *                         type: integer
 *                         minimum: 1
 *                         maximum: 1000
 *                         example: 25
 *                       offset:
 *                         type: integer
 *                         minimum: 0
 *                         example: 0
 *                     required:
 *                       - type
 *                       - limit
 *                       - offset
 *                   - type: object
 *                     title: Bookmark Pagination
 *                     properties:
 *                       type:
 *                         type: string
 *                         enum: [bookmark]
 *                       pageSize:
 *                         type: integer
 *                         minimum: 1
 *                         maximum: 1000
 *                         example: 50
 *                       searchAfter:
 *                         type: array
 *                         items:
 *                           oneOf:
 *                             - type: string
 *                             - type: number
 *                         example: ["charge-abc123"]
 *                     required:
 *                       - type
 *                       - pageSize
 *     responses:
 *       200:
 *         description: Successfully retrieved charges list
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 totals:
 *                   type: object
 *                   properties:
 *                     count:
 *                       type: integer
 *                       minimum: 0
 *                       description: Total number of charges matching the filter criteria
 *                       example: 156
 *                   required:
 *                     - count
 *                 docs:
 *                   type: array
 *                   description: Array of charge objects for the current page
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: string
 *                         description: Unique charge identifier
 *                         example: "charge-123"
 *                       code:
 *                         type: string
 *                         description: Procedure/service code (CPT, HCPCS, or Revenue code)
 *                         example: "99213"
 *                       codeType:
 *                         type: string
 *                         description: Type of code
 *                         enum: [CPT, HCPCS, Revenue]
 *                         example: "CPT"
 *                       codeDescription:
 *                         type: string
 *                         description: Description of the code
 *                         example: "Office or other outpatient visit for evaluation and management"
 *                       contractedRate:
 *                         type: number
 *                         description: Contracted rate amount
 *                         example: 125.50
 *                       medicareRate:
 *                         type: number
 *                         description: Medicare rate amount
 *                         example: 110.75
 *                       percentOfBilled:
 *                         type: number
 *                         description: Percentage of billed amount
 *                         example: 85.5
 *                       percentOfMedicare:
 *                         type: number
 *                         description: Percentage of Medicare rate
 *                         example: 113.3
 *                     required:
 *                       - id
 *                       - code
 *                       - codeType
 *                       - codeDescription
 *                       - contractedRate
 *                       - medicareRate
 *                       - percentOfBilled
 *                       - percentOfMedicare
 *                 searchAfter:
 *                   type: array
 *                   items:
 *                     oneOf:
 *                       - type: string
 *                       - type: number
 *                   description: Cursor for next page (only present if more results exist)
 *                   example: ["charge-xyz789"]
 *               required:
 *                 - totals
 *                 - docs
 *       400:
 *         description: Invalid request parameters
 *       404:
 *         description: Contract not found
 *       500:
 *         description: Internal server error
 */
router.post(
  '/:id/charges',
  withValidators({
    method: 'post',
    path: '/contracts/:id/charges',
    summary: 'Get contract charges by contract ID',
    params: {
      description: 'Parameters for retrieving a contract by ID',
      schema: ContractDomain.validators.ContractDetailsGetRequestSchema
    },
    body: {
      description: 'Request body for filtering and pagination',
      schema: ContractDomain.validators.ContractChargesListRequestSchema
    },
    response: {
      description: 'Contract charges list',
      schema: ContractDomain.validators.ContractChargesListResponseSchema,
      parsingStrategy: 'strict'
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved contract charges',
      onError: 'Failed to retrieve contract charges'
    }
  })(async ({ send, params, body, sendNotFoundError }) => {
    const contractId = params.id

    // Verify contract exists
    const contract = truePayFixtures.contracts.byId(contractId)
    if (!contract) {
      return sendNotFoundError({
        error: `Contract with ID ${contractId} not found`
      })
    }

    // Get all charges for this contract (TruePay ES format)
    const allTruePayCharges = truePayFixtures.charges.list({ contractId })

    // Map TruePay ES charges to API format
    const allCharges = allTruePayCharges.map(mapStandardChargeToApiResponse)

    // Apply filtering if provided
    let filteredCharges = allCharges
    if (body?.search) {
      const searchLower = body.search.toLowerCase()
      filteredCharges = allCharges.filter(charge => {
        // Search across code, codeType, and values
        return (
          charge.code.toLowerCase().includes(searchLower) ||
          charge.codeType.toLowerCase().includes(searchLower) ||
          charge.values.some(
            v =>
              v.value?.toLowerCase().includes(searchLower) ||
              v.label.toLowerCase().includes(searchLower)
          )
        )
      })
    }
    if (body?.codeType) {
      filteredCharges = filteredCharges.filter(
        c => c.codeType === body.codeType
      )
    }
    if (body?.code) {
      filteredCharges = filteredCharges.filter(c => c.code === body.code)
    }

    // Apply sorting if provided
    if (body?.sort) {
      applySorting(filteredCharges, body.sort)
    }

    // Handle pagination
    const paging = body?.paging
    let pageCharges: typeof allCharges
    let searchAfter: (string | number)[] | undefined

    if (!paging) {
      // No pagination specified - return first 50 items
      pageCharges = filteredCharges.slice(0, 50)
    } else if (paging.type === 'limit-offset') {
      // Limit/offset pagination
      const { limit, offset } = paging
      pageCharges = filteredCharges.slice(offset, offset + limit)
    } else {
      // Bookmark-based pagination (simulated - in real implementation would use ES search_after)
      const { pageSize, searchAfter: currentSearchAfter } = paging

      let startIndex = 0
      if (currentSearchAfter && currentSearchAfter.length > 0) {
        // Find the index after the last item from previous page
        // In real implementation, ES would handle this with search_after
        const lastId = currentSearchAfter[0] as string
        const lastIndex = filteredCharges.findIndex(c => c.id === lastId)
        startIndex = lastIndex >= 0 ? lastIndex + 1 : 0
      }

      pageCharges = filteredCharges.slice(startIndex, startIndex + pageSize)

      // Set searchAfter for next page (use last item's ID)
      if (
        pageCharges.length > 0 &&
        startIndex + pageSize < filteredCharges.length
      ) {
        const lastCharge = pageCharges[pageCharges.length - 1]
        searchAfter = [lastCharge.id]
      }
    }

    send({
      totals: {
        count: filteredCharges.length
      },
      docs: pageCharges,
      searchAfter
    })
  })
)

/**
 * @swagger
 * /contracts/{id}/charges/filter-options:
 *   post:
 *     summary: Get unique filter options for a specific charge field
 *     description: |
 *       Retrieves a list of unique values for a specified field from the contract's charges.
 *       This is useful for populating filter dropdowns in the UI. Supports optional search
 *       to narrow down options and limit to control the number of returned values.
 *
 *       **Available Fields:**
 *       - `code` - Billing codes (CPT, HCPCS, NDC, etc.)
 *       - `codeType` - Code types (CPT, HCPCS, ICD, DRG, MS-DRG, NDC, etc.)
 *       - `setting` - Care settings (inpatient, outpatient, both)
 *       - `methodology` - Contracting methodologies (case rate, fee schedule, percent of total billed charges, per diem, other)
 *       - `payer` - Payer names
 *       - `plan` - Plan names
 *       - `description` - Code descriptions
 *       - `grossCharge` - Gross charge amounts
 *       - `discountedCash` - Discounted cash prices
 *       - `contractedRate` - Standard charge amounts in dollars
 *       - `minimumCharge` - Minimum negotiated charges
 *       - `maximumCharge` - Maximum negotiated charges
 *       - `estimatedAmount` - Estimated allowed amounts
 *       - `drugTypeOfMeasurement` - Drug measurement types (GR, ML, ME, UN, F2, GM, EA)
 *       - `drugUnitOfMeasurement` - Drug unit descriptions
 *     tags:
 *       - Contracts
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Contract ID
 *         example: "contract-123"
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - field
 *             properties:
 *               field:
 *                 type: string
 *                 description: The charge field to get unique options for
 *                 enum:
 *                   - code
 *                   - codeType
 *                   - setting
 *                   - methodology
 *                   - payer
 *                   - plan
 *                   - description
 *                   - grossCharge
 *                   - discountedCash
 *                   - contractedRate
 *                   - minimumCharge
 *                   - maximumCharge
 *                   - estimatedAmount
 *                   - drugTypeOfMeasurement
 *                   - drugUnitOfMeasurement
 *                 example: "codeType"
 *               search:
 *                 type: string
 *                 maxLength: 100
 *                 description: Optional search term to filter options (case-insensitive partial match)
 *                 example: "CPT"
 *               limit:
 *                 type: integer
 *                 minimum: 1
 *                 maximum: 500
 *                 default: 250
 *                 description: Maximum number of options to return
 *                 example: 100
 *           examples:
 *             getCodeTypes:
 *               summary: Get all code types
 *               value:
 *                 field: "codeType"
 *             getSettings:
 *               summary: Get all care settings
 *               value:
 *                 field: "setting"
 *             getMethodologies:
 *               summary: Get all methodologies
 *               value:
 *                 field: "methodology"
 *             searchCodes:
 *               summary: Search for specific codes
 *               value:
 *                 field: "code"
 *                 search: "992"
 *                 limit: 50
 *             getPayers:
 *               summary: Get all payers
 *               value:
 *                 field: "payer"
 *             getDrugMeasurements:
 *               summary: Get drug measurement types (for NDC codes)
 *               value:
 *                 field: "drugTypeOfMeasurement"
 *     responses:
 *       200:
 *         description: Successfully retrieved filter options
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               required:
 *                 - field
 *                 - options
 *               properties:
 *                 field:
 *                   type: string
 *                   description: The field that was queried
 *                   enum:
 *                     - code
 *                     - codeType
 *                     - setting
 *                     - methodology
 *                     - payer
 *                     - plan
 *                     - description
 *                     - grossCharge
 *                     - discountedCash
 *                     - contractedRate
 *                     - minimumCharge
 *                     - maximumCharge
 *                     - estimatedAmount
 *                     - drugTypeOfMeasurement
 *                     - drugUnitOfMeasurement
 *                   example: "codeType"
 *                 options:
 *                   type: array
 *                   description: Array of unique values for the field, sorted alphabetically
 *                   items:
 *                     type: string
 *                   example: ["APC", "CDM", "CDT", "CPT", "DRG", "EAPG", "HCPCS", "HIPPS", "ICD", "LOCAL", "MS-DRG", "NDC", "RC"]
 *             examples:
 *               codeTypes:
 *                 summary: Code types response
 *                 value:
 *                   field: "codeType"
 *                   options: ["APC", "CPT", "DRG", "HCPCS", "ICD", "MS-DRG", "NDC"]
 *               settings:
 *                 summary: Settings response
 *                 value:
 *                   field: "setting"
 *                   options: ["both", "inpatient", "outpatient"]
 *               methodologies:
 *                 summary: Methodologies response
 *                 value:
 *                   field: "methodology"
 *                   options: ["case rate", "fee schedule", "other", "per diem", "percent of total billed charges"]
 *               drugTypes:
 *                 summary: Drug measurement types response
 *                 value:
 *                   field: "drugTypeOfMeasurement"
 *                   options: ["EA", "GM", "GR", "ME", "ML", "UN"]
 *       400:
 *         description: Invalid request parameters (invalid field name, search too long, etc.)
 *       404:
 *         description: Contract not found
 *       500:
 *         description: Internal server error
 */
router.post(
  '/:id/charges/filter-options',
  withValidators({
    method: 'post',
    path: '/contracts/:id/charges/filter-options',
    summary: 'Get filter options for contract charges',
    params: {
      description: 'Parameters for retrieving a contract by ID',
      schema: ContractDomain.validators.ContractDetailsGetRequestSchema
    },
    body: {
      description: 'Request body for filter options',
      schema: ContractDomain.validators.ContractChargeFilterOptionsRequestSchema
    },
    response: {
      description: 'Filter options for contract charges',
      schema:
        ContractDomain.validators.ContractChargeFilterOptionsResponseSchema,
      parsingStrategy: 'strict'
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved contract charge filter options',
      onError: 'Failed to retrieve contract charge filter options'
    }
  })(async ({ send, params, body, sendNotFoundError }) => {
    const contractId = params.id

    // Verify contract exists
    const contract = truePayFixtures.contracts.byId(contractId)
    if (!contract) {
      return sendNotFoundError({
        error: `Contract with ID ${contractId} not found`
      })
    }

    // Get all charges for this contract (TruePay ES format)
    const allTruePayCharges = truePayFixtures.charges.list({ contractId })

    // Map to API format for filtering
    const allCharges = allTruePayCharges.map(mapStandardChargeToApiResponse)

    const { field, search, limit = 250 } = body

    // Helper function to extract unique values by label match from mapped API response
    const extractValuesByLabel = (
      charges: typeof allCharges,
      labelMatch: string
    ): string[] => {
      return [
        ...new Set(
          charges.flatMap(charge =>
            charge.values
              .filter(v => v.label.toLowerCase().includes(labelMatch))
              .map(v => String(v.value))
          )
        )
      ]
    }

    // Helper function to extract unique values from raw TruePay charges
    const extractFromTruePay = (
      extractor: (
        charge: (typeof allTruePayCharges)[0]
      ) => string | number | undefined | null
    ): string[] => {
      return [
        ...new Set(
          allTruePayCharges
            .map(extractor)
            .filter(
              (v): v is string | number =>
                v !== undefined && v !== null && v !== ''
            )
            .map(v => String(v))
        )
      ]
    }

    // Extract unique values for the requested field
    let options: string[] = []

    switch (field) {
      // Fields from mapped API response
      case 'code':
        options = [...new Set(allCharges.map(charge => charge.code))]
        break
      case 'payer':
        options = extractValuesByLabel(allCharges, 'payer')
        break
      case 'plan':
        options = extractValuesByLabel(allCharges, 'plan')
        break
      case 'description':
        options = extractFromTruePay(c => c.description)
        break
      case 'contractedRate':
        options = extractFromTruePay(c => c.standard_charge_dollar)
        break
      case 'estimatedAmount':
        options = extractFromTruePay(c => c.estimated_amount)
        break

      // Fields from raw TruePay ES data
      case 'codeType':
        options = extractFromTruePay(c => c.code_type)
        break
      case 'setting':
        options = extractFromTruePay(c => c.setting)
        break
      case 'methodology':
        options = extractFromTruePay(c => c.methodology)
        break
      case 'grossCharge':
        options = extractFromTruePay(c => c.gross_charge)
        break
      case 'discountedCash':
        options = extractFromTruePay(c => c.discounted_cash)
        break
      case 'minimumCharge':
        options = extractFromTruePay(c => c.minimum_charge)
        break
      case 'maximumCharge':
        options = extractFromTruePay(c => c.maximum_charge)
        break
      case 'drugTypeOfMeasurement':
        options = extractFromTruePay(c => c.drug_type_of_measurement)
        break
      case 'drugUnitOfMeasurement':
        options = extractFromTruePay(c => c.drug_unit_of_measurement)
        break
      default:
        options = []
    }

    // Filter by search term if provided
    if (search) {
      const searchLower = search.toLowerCase()
      options = options.filter(option =>
        option.toLowerCase().includes(searchLower)
      )
    }

    // Sort alphabetically
    options.sort((a, b) => a.localeCompare(b))

    // Apply limit
    options = options.slice(0, limit)

    send({
      field,
      options
    })
  })
)

router.patch(
  '/:id/charges/:chargeId',
  withValidators({
    method: 'patch',
    path: '/contracts/:id/charges/:chargeId',
    summary: 'Update contract charge by contract ID and charge ID',
    params: {
      description: 'Parameters for retrieving a contract and charge by IDs',
      schema: z.any()
    },
    response: {
      description: 'Contract charge details',
      schema: z.any()
    },
    loggerMessages: {
      onSuccess: 'Successfully updated contract charge',
      onError: 'Failed to update contract charge'
    }
  })(async ({ sendNotImplementedError }) => {
    return sendNotImplementedError({
      error: 'Not implemented'
    })
  })
)

router.get(
  '/:id/provisions',
  withValidators({
    method: 'get',
    path: '/contracts/:id/provisions',
    summary: 'Get contract provisions by contract ID',
    params: {
      description: 'Parameters for retrieving a contract by ID',
      schema: ContractDomain.validators.ContractDetailsGetRequestSchema
    },
    response: {
      description: 'Contract provisions list',
      schema: z.any()
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved contract provisions',
      onError: 'Failed to retrieve contract provisions'
    }
  })(async ({ sendNotImplementedError }) => {
    return sendNotImplementedError({
      error: 'Not implemented'
    })
  })
)

router.patch(
  '/:id/provisions/:chargeId',
  withValidators({
    method: 'patch',
    path: '/contracts/:id/provisions/:chargeId',
    summary: 'Update contract provision by contract ID and provision ID',
    params: {
      description: 'Parameters for retrieving a contract and provision by IDs',
      schema: z.any()
    },
    response: {
      description: 'Contract provision details',
      schema: z.any()
    },
    loggerMessages: {
      onSuccess: 'Successfully updated contract provision',
      onError: 'Failed to update contract provision'
    }
  })(async ({ sendNotImplementedError }) => {
    return sendNotImplementedError({
      error: 'Not implemented'
    })
  })
)

router.get(
  '/:id/modifiers',
  withValidators({
    method: 'get',
    path: '/contracts/:id/modifiers',
    summary: 'Get contract modifiers by contract ID',
    params: {
      description: 'Parameters for retrieving a contract by ID',
      schema: ContractDomain.validators.ContractDetailsGetRequestSchema
    },
    response: {
      description: 'Contract modifiers list',
      schema: z.any()
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved contract modifiers',
      onError: 'Failed to retrieve contract modifiers'
    }
  })(async ({ sendNotImplementedError }) => {
    return sendNotImplementedError({
      error: 'Not implemented'
    })
  })
)

router.patch(
  '/:id/modifiers/:chargeId',
  withValidators({
    method: 'patch',
    path: '/contracts/:id/modifiers/:chargeId',
    summary: 'Update contract modifier by contract ID and modifier ID',
    params: {
      description: 'Parameters for retrieving a contract and modifier by IDs',
      schema: z.any()
    },
    response: {
      description: 'Contract modifier details',
      schema: z.any()
    },
    loggerMessages: {
      onSuccess: 'Successfully updated contract modifier',
      onError: 'Failed to update contract modifier'
    }
  })(async ({ sendNotImplementedError }) => {
    return sendNotImplementedError({
      error: 'Not implemented'
    })
  })
)

router.put(
  '/:id/upload',
  withValidators({
    method: 'put',
    path: '/contracts/:id/upload',
    summary: 'Upload a contract file',
    response: {
      description: 'Contract upload response',
      schema: ContractDomain.validators.ContractUploadResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully uploaded contract',
      onError: 'Failed to upload contract'
    }
  })(async ({ req, send, locals, userContext }) => {
    const contractId = req.params.id as string

    // Get content-length from headers to know total size
    const contentLength = req.headers['content-length']
    const totalBytes = contentLength ? parseInt(contentLength, 10) : 0

    if (!totalBytes) {
      throw new ValidationError('Content-Length header is required')
    }

    const contentType = req.headers['content-type']

    // Verify content type is multipart/form-data
    if (!contentType?.includes('multipart/form-data')) {
      throw new ValidationError(
        'Invalid content type. Expected multipart/form-data for file upload'
      )
    }

    const result =
      await locals.environment.contractsController.uploadContractFileAndSendToProcessing(
        req,
        contractId,
        totalBytes,
        userContext.requestId,
        userContext.userId
      )

    send(result)
  })
)

// SSE endpoint for real-time upload progress tracking
// Client opens this connection before starting the upload
router.get('/:id/upload/progress', async (req, res) => {
  const contractId = req.params.id

  try {
    // Set SSE headers
    res.setHeader('Content-Type', 'text/event-stream')
    res.setHeader('Cache-Control', 'no-cache')
    res.setHeader('Connection', 'keep-alive')
    res.setHeader('X-Accel-Buffering', 'no') // Disable nginx buffering

    // Send initial connection event
    res.write(`data: ${JSON.stringify({ type: 'connected', contractId })}\n\n`)

    let lastProgress: Awaited<
      ReturnType<typeof res.locals.environment.contractsController.readProgress>
    > = null
    let consecutiveErrors = 0
    const MAX_CONSECUTIVE_ERRORS = 10 // ~3 seconds of failures (300ms * 10)

    // Poll progress file for updates
    const progressInterval = setInterval(async () => {
      try {
        const progress =
          await res.locals.environment.contractsController.readProgress(
            contractId
          )

        // Reset error counter on successful read
        consecutiveErrors = 0

        if (!progress) {
          // Progress file doesn't exist yet or was deleted (upload complete)
          if (lastProgress?.status === 'uploaded') {
            // Upload completed and file was cleaned up
            clearInterval(progressInterval)
            res.end()
          }
          return
        }

        // Only send update if progress changed
        if (JSON.stringify(progress) !== JSON.stringify(lastProgress)) {
          lastProgress = progress

          if (progress.status === 'uploading') {
            res.write(`data: ${JSON.stringify(progress)}\n\n`)
          } else if (progress.status === 'uploaded') {
            // Send final uploaded status
            res.write(
              `data: ${JSON.stringify({
                contractId: progress.contractId,
                size: progress.receivedBytes,
                status: 'uploaded' as const,
                uploadedAt: progress.uploadedAt
              })}\n\n`
            )

            // End connection after final status
            clearInterval(progressInterval)
            res.end()
          } else if (progress.status === 'error') {
            // Send error status
            res.write(
              `data: ${JSON.stringify({
                contractId: progress.contractId,
                status: 'error' as const,
                error: progress.error
              })}\n\n`
            )

            clearInterval(progressInterval)
            res.end()
          }
        }
      } catch (error) {
        consecutiveErrors++

        if (consecutiveErrors >= MAX_CONSECUTIVE_ERRORS) {
          // Too many failures - notify client and stop polling
          res.write(
            `data: ${JSON.stringify({
              contractId,
              status: 'error' as const,
              error: 'Failed to read upload progress after multiple attempts'
            })}\n\n`
          )

          clearInterval(progressInterval)
          res.end()
        }
        // Otherwise continue polling silently for transient errors
      }
    }, 300) // Poll every 300ms

    // Cleanup on client disconnect
    req.on('close', () => {
      clearInterval(progressInterval)
      res.end()
    })
  } catch (error) {
    res.status(500).json({
      error: 'Failed to initialize progress tracking',
      message: getExceptionMessage(error)
    })
  }
})

router.post(
  '/:id/deactivate',
  withValidators({
    method: 'post',
    path: '/contracts/:id/deactivate',
    summary: 'Deactivate a contract',
    params: {
      description: 'Parameters for deactivating a contract',
      schema: z.any()
    },
    response: {
      description: 'Result of deactivation',
      schema: z.any()
    },
    loggerMessages: {
      onSuccess: 'Successfully deactivated contract',
      onError: 'Failed to deactivate contract'
    }
  })(async ({ sendNotImplementedError }) => {
    return sendNotImplementedError({
      error: 'Not implemented'
    })
  })
)

router.delete(
  '/:id',
  withValidators({
    method: 'delete',
    path: '/contracts/:id',
    summary: 'Delete a contract',
    params: {
      description: 'Parameters for deleting a contract',
      schema: z.any()
    },
    response: {
      description: 'Result of deletion',
      schema: z.any()
    },
    loggerMessages: {
      onSuccess: 'Successfully deleted contract',
      onError: 'Failed to delete contract'
    }
  })(async ({ sendNotImplementedError }) => {
    return sendNotImplementedError({
      error: 'Not implemented'
    })
  })
)

router.get(
  '/:id',
  withValidators({
    method: 'get',
    path: '/contracts/:id',
    summary: 'Get contract by ID',
    params: {
      description: 'Parameters for retrieving a contract by ID',
      schema: ContractDomain.validators.ContractDetailsGetRequestSchema
    },
    response: {
      description: 'Contract details',
      schema: ContractDomain.validators.ContractDetailsGetResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved contract details',
      onError: 'Failed to retrieve contract details'
    }
  })(async ({ params, send, sendNotFoundError }) => {
    const truePayContract = truePayFixtures.contracts.byId(params.id)

    if (!truePayContract) {
      sendNotFoundError({
        error: `Contract with ID ${params.id} not found`
      })
      return
    }

    // Map TruePay contract to API format
    const contract = mapContractToApiResponse(truePayContract)

    // Resolve payer name from charges
    const payers = truePayFixtures.payers.list()
    const payerMap = new Map(payers.map(p => [p.payer_id, p.payer_name]))
    const charges = truePayFixtures.charges.list({
      contractId: truePayContract.id
    })
    if (charges.length > 0) {
      const payerName = payerMap.get(charges[0].payer_id)
      if (payerName) {
        contract.payer = payerName
      }
    }

    return send(contract)
  })
)

router.patch(
  '/:id',
  withValidators({
    method: 'patch',
    path: '/contracts/:id',
    summary: 'Update contract by ID',
    params: {
      description: 'Parameters for updating a contract by ID',
      schema: z.object({ id: z.string() })
    },
    body: {
      description: 'Contract update data',
      schema: ContractDomain.validators.ContractPatchRequestSchema
    },
    response: {
      description: 'Updated contract details',
      schema: ContractDomain.validators.ContractPatchResponseSchema,
      parsingStrategy: 'strict'
    },
    loggerMessages: {
      onSuccess: 'Successfully updated contract details',
      onError: 'Failed to update contract details'
    }
  })(async ({ params, body, send, sendNotFoundError }) => {
    const truePayContract = truePayFixtures.contracts.byId(params.id)

    if (!truePayContract) {
      sendNotFoundError({
        error: `Contract with ID ${params.id} not found`
      })
      return
    }

    // Update TruePay contract fields if provided
    // Note: In production, this would be persisted to ES
    if (body.name !== undefined) {
      truePayContract.contract_name = body.name
    }
    // Note: payer is stored at charge level in TruePay, not contract level
    // This is a limitation of the fixture system
    if (body.organizationIds !== undefined) {
      truePayContract.organization_ids = body.organizationIds
    }
    if (body.effectiveDate !== undefined) {
      truePayContract.effective_date_start = body.effectiveDate
    }
    if (body.endDate !== undefined) {
      truePayContract.effective_date_end = body.endDate
    }
    if (body.provider !== undefined && truePayContract.cms) {
      truePayContract.cms.hospital_name = body.provider
    }

    // Return the updated fields as response
    const response: ContractDomain.ContractPatchResponse = {
      name: truePayContract.contract_name,
      payer: body.payer || '', // Payer is at charge level, not contract level
      provider: truePayContract.cms?.hospital_name || '',
      organizationIds: truePayContract.organization_ids || [],
      effectiveDate: truePayContract.effective_date_start,
      endDate: truePayContract.effective_date_end
    }

    return send(response)
  })
)

router.post(
  '/',
  withValidators({
    method: 'post',
    path: '/contracts',
    summary: 'Create a contract',
    body: {
      description: 'Body parameters for creating a contract',
      schema: ContractDomain.validators.ContractCreateRequestSchema
    },
    response: {
      description: 'Contract creation response with upload URL',
      schema: ContractDomain.validators.ContractCreateResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully created contract',
      onError: 'Failed to create contract'
    }
  })(async ({ body, send }) => {
    // Generate a unique contract ID
    const contractId = `contract-${Date.now()}-${Math.random().toString(36).substring(7)}`

    // Create the upload URL for the UI to use
    const uploadUrl = `/contracts/${contractId}/upload`

    // TODO: Persist contract metadata to database
    // For now, just return the response with ID and upload URL

    send({
      id: contractId,
      uploadUrl
    })
  })
)

export { router as contractsRouter }
