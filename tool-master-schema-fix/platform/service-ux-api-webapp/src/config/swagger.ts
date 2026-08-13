import type { OpenAPIV3 } from 'openapi-types'
import swaggerJSDoc from 'swagger-jsdoc'
import { appConfig } from '.'

// ─── Server Config ────────────────────────────────────────────────────────────

const currentEnv = appConfig.nodeEnv || 'dev'

const envToUrl: Record<string, string> = {
  local: 'http://localhost:3000',
  dev: 'https://app.dev-env.eng.ailevate.com/api',
  test: 'https://app.test-env.eng.ailevate.com/api',
  staging: 'https://app.staging-env.eng.ailevate.com/api'
}

const serverUrl = envToUrl[currentEnv] || 'http://localhost:3000'

// ─── ListParams Route Registry ────────────────────────────────────────────────
//
// Register every GET endpoint that accepts ListParams query parameters here.
// The `addListParamsDefinitions` function reads this registry at spec build time
// and injects the shared parameter refs into each matching Swagger operation.
//
// When migrating a new endpoint to ListParams:
//   1. Add the OpenAPI path (matching the @swagger JSDoc path exactly) as a key.
//   2. Set `cursor: true` if the endpoint's schema uses createCursorPaginationListParamsSchema.
//   3. Set `distinct: true` if the endpoint's schema includes a DistinctFieldsEnumSchema.
//
// NOTE: Entries for paths with no @swagger JSDoc block are silently ignored at
// build time, so it is safe to register a route here before its docs are written.

type ListParamsRouteConfig = {
  /** Whether the endpoint also accepts cursor-based pagination (type=cursor + cursor=...). */
  cursor?: boolean
  /** Whether the endpoint accepts distinctFields for distinct aggregation queries. */
  distinct?: boolean
}

const listParamsRoutes: Record<string, ListParamsRouteConfig> = {
  // ── Organizations ──────────────────────────────────────────────────────────
  '/organizations/all': {},

  // ── Email Digest ───────────────────────────────────────────────────────────
  '/email-digest/schedulers': {},
  '/email-digest/reports': {},

  // ── Claims ─────────────────────────────────────────────────────────────────
  '/claims/list': {}, // debug-oriented, not yet used by frontend
  '/beta/claims': {},

  // ── Claims V2 (beta) ───────────────────────────────────────────────────────
  '/beta/services': {},
  '/beta/claims/{id}/services': {},
  '/beta/encounters': {},
  '/beta/encounters/{encounterId}/claims': {},

  // ── TruePay ────────────────────────────────────────────────────────────────
  '/true-pay/contracts': {},
  '/true-pay/contracts/{contractId}/modifiers': {},
  '/true-pay/contracts/{contractId}/charges': {},
  '/true-pay/contracts/{contractId}/provisions': {},
  '/true-pay/charges': {},
  '/true-pay/payers': {},

  // ── Users ──────────────────────────────────────────────────────────────────
  '/users/list': { cursor: true }
}

// ─── ListParams Parameter Ref Constants ───────────────────────────────────────
// All params are defined in components.parameters below and referenced via $ref
// so that Swagger UI renders them as a single shared definition across endpoints.

const BASE_PARAM_REFS = [
  { $ref: '#/components/parameters/ListParamsPage' },
  { $ref: '#/components/parameters/ListParamsSize' },
  { $ref: '#/components/parameters/ListParamsFilter' },
  { $ref: '#/components/parameters/ListParamsFilterOr' },
  { $ref: '#/components/parameters/ListParamsFilterGroups' },
  { $ref: '#/components/parameters/ListParamsSort' },
  { $ref: '#/components/parameters/ListParamsDebug' }
]

const TYPE_PARAM_REF_OFFSET_ONLY = {
  $ref: '#/components/parameters/ListParamsTypeOffsetOnly'
}
const TYPE_PARAM_REF_OFFSET_OR_CURSOR = {
  $ref: '#/components/parameters/ListParamsTypeOffsetOrCursor'
}
const CURSOR_PARAM_REF = { $ref: '#/components/parameters/ListParamsCursor' }
const DISTINCT_PARAM_REF = {
  $ref: '#/components/parameters/ListParamsDistinctFields'
}

const MANAGED_LIST_PARAM_NAMES = new Set([
  'type',
  'page',
  'size',
  'filter',
  'filteror',
  'filtergroups',
  'sort',
  'debug',
  'cursor',
  'distinctfields'
])

// ─── Swagger Definition ──────────────────────────────────────────────────────

const options: swaggerJSDoc.Options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'UX API Service',
      version: '1.0.0',
      description: 'API Documentation for UX API Service'
    },
    servers: [
      {
        url: serverUrl,
        description: `${currentEnv.toUpperCase()} Environment`
      }
    ],
    components: {
      securitySchemes: {
        apiWebappKey: {
          type: 'apiKey',
          in: 'header',
          name: 'x-api-webapp-key',
          description:
            'Internal API webapp key for protected internal endpoints'
        },
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT'
        },
        cookieAuth: {
          type: 'apiKey',
          in: 'cookie',
          name: 'connect.sid',
          description: 'Session ID for cookie-based authentication'
        }
      },
      parameters: {
        ListParamsTypeOffsetOnly: {
          in: 'query',
          name: 'type',
          required: false,
          schema: {
            type: 'string',
            enum: ['offset'],
            default: 'offset'
          },
          description:
            'Pagination mode. This endpoint supports offset pagination only.'
        },
        ListParamsTypeOffsetOrCursor: {
          in: 'query',
          name: 'type',
          required: false,
          schema: {
            type: 'string',
            enum: ['offset', 'cursor'],
            default: 'offset'
          },
          description:
            'Pagination mode. This endpoint supports both offset and cursor pagination.'
        },
        ListParamsPage: {
          in: 'query',
          name: 'page',
          required: false,
          schema: {
            type: 'integer',
            minimum: 0,
            default: 1
          },
          description: 'Offset page number (used when type=offset).'
        },
        ListParamsSize: {
          in: 'query',
          name: 'size',
          required: false,
          schema: {
            type: 'integer',
            minimum: 1,
            maximum: 1000,
            default: 10
          },
          description: 'Page size for both offset and cursor modes.'
        },
        ListParamsCursor: {
          in: 'query',
          name: 'cursor',
          required: false,
          schema: {
            type: 'string'
          },
          description:
            'Opaque cursor for cursor pagination. Keep filter/sort parameters consistent across requests.'
        },
        ListParamsFilter: {
          in: 'query',
          name: 'filter',
          required: false,
          schema: {
            type: 'array',
            items: {
              type: 'string'
            }
          },
          style: 'form',
          explode: true,
          description:
            'AND filters in format field:operator:value. Indexed notation like filter[0], filter[1] is supported.'
        },
        ListParamsFilterOr: {
          in: 'query',
          name: 'filterOr',
          required: false,
          schema: {
            type: 'array',
            items: {
              type: 'string'
            }
          },
          style: 'form',
          explode: true,
          description:
            'OR filters in format field:operator:value. Indexed notation like filterOr[0], filterOr[1] is supported.'
        },
        ListParamsFilterGroups: {
          in: 'query',
          name: 'filterGroups',
          required: false,
          schema: {
            type: 'array',
            items: {
              type: 'array',
              items: {
                type: 'array',
                items: {
                  type: 'string'
                }
              }
            }
          },
          style: 'form',
          explode: true,
          description:
            'Grouped filters are accepted via indexed bracket notation such as filterGroups[groupIndex][alternativeIndex][filterIndex]=field:operator:value. Groups are AND-ed together, alternatives inside a group are OR-ed together, and filters inside an alternative are AND-ed together.'
        },
        ListParamsSort: {
          in: 'query',
          name: 'sort',
          required: false,
          schema: {
            type: 'array',
            items: {
              type: 'string'
            }
          },
          style: 'form',
          explode: true,
          description:
            'Sort tuples in format field:asc|desc. Indexed notation like sort[0], sort[1] is supported.'
        },
        ListParamsDebug: {
          in: 'query',
          name: 'debug',
          required: false,
          schema: {
            type: 'boolean',
            default: false
          },
          description:
            'When true (non-production), response metadata includes generated Elasticsearch query details.'
        },
        ListParamsDistinctFields: {
          in: 'query',
          name: 'distinctFields',
          required: false,
          schema: {
            type: 'string'
          },
          description:
            'Comma-separated distinct field list, for endpoints that enable distinct mode.'
        }
      },
      schemas: {
        ListParamsPaginationOffset: {
          type: 'object',
          properties: {
            type: { type: 'string', enum: ['offset'] },
            page: { type: 'integer' },
            size: { type: 'integer' },
            total: { type: 'integer' },
            totalPages: { type: 'integer' },
            hasMore: { type: 'boolean' }
          },
          required: ['type', 'page', 'size', 'total', 'totalPages', 'hasMore']
        },
        ListParamsPaginationCursor: {
          type: 'object',
          properties: {
            type: { type: 'string', enum: ['cursor'] },
            size: { type: 'integer' },
            hasMore: { type: 'boolean' },
            cursor: { type: 'string' }
          },
          required: ['type', 'size', 'hasMore']
        },
        ListParamsDebugMetadata: {
          type: 'object',
          properties: {
            filteredOut: {
              type: 'object',
              properties: {
                count: { type: 'integer' },
                items: {
                  type: 'array',
                  items: { type: 'object', additionalProperties: true }
                }
              },
              required: ['count']
            },
            esQuery: {
              type: 'object',
              additionalProperties: true
            }
          }
        },
        ListParamsMetadata: {
          type: 'object',
          properties: {
            pagination: {
              oneOf: [
                { $ref: '#/components/schemas/ListParamsPaginationOffset' },
                { $ref: '#/components/schemas/ListParamsPaginationCursor' }
              ]
            },
            sort: {
              type: 'array',
              items: {
                type: 'array',
                items: { type: 'string' }
              }
            },
            filter: {
              type: 'array',
              items: { type: 'object', additionalProperties: true }
            },
            filterOr: {
              type: 'array',
              items: { type: 'object', additionalProperties: true }
            },
            filterGroups: {
              type: 'array',
              items: {
                type: 'array',
                items: {
                  type: 'array',
                  items: { type: 'object', additionalProperties: true }
                }
              }
            },
            debug: {
              $ref: '#/components/schemas/ListParamsDebugMetadata'
            }
          }
        }
      }
    },
    security: [
      {
        bearerAuth: []
      },
      {
        cookieAuth: []
      }
    ]
  },
  apis: ['src/**/*.ts']
}

// ─── ListParams Spec Post-Processor ──────────────────────────────────────────
//
// Runs after swaggerJSDoc builds the spec. For each registered ListParams route,
// injects the shared parameter $refs into the GET operation so every endpoint
// shows the full ListParams parameter set in Swagger UI without repeating them
// in individual @swagger JSDoc blocks.

type OpenApiParameter = OpenAPIV3.ReferenceObject | OpenAPIV3.ParameterObject

function normalizeParamName(name: string): string {
  return name
    .replace(/\[\]$/, '')
    .replace(/\[\d+\]$/, '')
    .toLowerCase()
}

function isManagedListParam(parameter: OpenApiParameter): boolean {
  if ('$ref' in parameter) {
    return false
  }

  if (parameter.in !== 'query' || typeof parameter.name !== 'string') {
    return false
  }

  return MANAGED_LIST_PARAM_NAMES.has(normalizeParamName(parameter.name))
}

function addListParamsDefinitions(
  spec: OpenAPIV3.Document
): OpenAPIV3.Document {
  if (!spec?.paths) {
    return spec
  }

  for (const [path, config] of Object.entries(listParamsRoutes)) {
    const getOperation = spec.paths?.[path]?.get
    if (!getOperation) {
      // Path is registered but has no @swagger JSDoc block yet — safe to skip.
      continue
    }

    const existingParameters = Array.isArray(getOperation.parameters)
      ? getOperation.parameters
      : []

    const refsForRoute = [
      config.cursor
        ? TYPE_PARAM_REF_OFFSET_OR_CURSOR
        : TYPE_PARAM_REF_OFFSET_ONLY,
      ...BASE_PARAM_REFS
    ]

    if (config.cursor) {
      refsForRoute.push(CURSOR_PARAM_REF)
    }

    if (config.distinct) {
      refsForRoute.push(DISTINCT_PARAM_REF)
    }

    const preservedParameters = existingParameters.filter(
      (parameter): parameter is OpenApiParameter =>
        !isManagedListParam(parameter as OpenApiParameter)
    )

    const existingRefSet = new Set(
      preservedParameters
        .map(parameter => ('$ref' in parameter ? parameter.$ref : undefined))
        .filter((ref: unknown): ref is string => typeof ref === 'string')
    )

    const missingRefs = refsForRoute.filter(
      ref => !existingRefSet.has(ref.$ref)
    )

    getOperation.parameters = [...preservedParameters, ...missingRefs]
  }

  return spec
}

export const swaggerSpec = addListParamsDefinitions(
  swaggerJSDoc(options) as OpenAPIV3.Document
)
