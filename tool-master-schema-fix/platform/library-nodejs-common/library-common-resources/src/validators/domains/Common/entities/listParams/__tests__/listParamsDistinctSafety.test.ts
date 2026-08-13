import { describe, expect, it } from 'vitest'
import type { z } from 'zod'
import {
  ClaimFieldsMetadata,
  ClaimGetListParamsSchema,
  ClaimGetListResponseSchema
} from '../../../../Claim/ClaimList'
import {
  ClaimsV2FieldsMetadata,
  ClaimsV2GetListParamsSchema,
  ClaimsV2GetListResponseSchema
} from '../../../../ClaimsV2/ClaimsV2List'
import {
  ContractModifierFieldsMetadata,
  ContractModifiersGetListParamsSchema,
  ContractModifiersGetResponseSchema
} from '../../../../Contract/ContractModifiersGet'
import {
  ContractProvisionFieldsMetadata,
  ContractProvisionsGetListParamsSchema,
  ContractProvisionsGetResponseSchema
} from '../../../../Contract/ContractProvisionsGet'
import {
  ContractStandardChargeFieldsMetadata,
  ContractStandardChargesGetListParamsSchema,
  ContractStandardChargesGetResponseSchema
} from '../../../../Contract/ContractStandardChargesGet'
import {
  ContractFieldsMetadata,
  ContractsGetListParamsSchema,
  ContractsGetResponseSchema
} from '../../../../Contract/ContractsGet'
import {
  PayerFieldsMetadata,
  PayersGetListParamsSchema,
  PayersGetResponseSchema
} from '../../../../Contract/PayersGet'
import {
  EmailDigestReportsFieldsMetadata,
  EmailDigestReportsGetListParamsSchema,
  EmailDigestReportsGetResponseSchema
} from '../../../../EmailDigest/EmailDigestReportsGet'
import {
  EmailDigestSchedulersFieldsMetadata,
  EmailDigestSchedulersGetListParamsSchema,
  EmailDigestSchedulersGetResponseSchema
} from '../../../../EmailDigest/EmailDigestSchedulersGet'
import {
  EncounterFieldsMetadata,
  EncounterGetListParamsSchema,
  EncounterGetListResponseSchema
} from '../../../../Encounter/EncounterList'
import {
  OrganizationFieldsMetadata,
  OrganizationsGetListParamsSchema,
  OrganizationsGetListResponseSchema
} from '../../../../Organization/OrganizationList'
import {
  ServiceFieldsMetadata,
  ServiceGetListParamsSchema,
  ServiceGetListResponseSchema
} from '../../../../Service/ServiceList'
import {
  UserFieldsMetadata,
  UserGetListParamsResponseSchema,
  UserGetOffsetParamsSchema
} from '../../../../User/UserGet'
import { extractDistinctableFields } from '../filter'
import type { FieldsMetadata } from '../types'

/**
 * Generic safety net for the ListParams "distinct" contract.
 *
 * Several endpoints (contracts, standard charges, …) rely on requesting
 * `distinctFields` and receiving a populated, schema-valid `distinctData` array
 * back. That contract is easy to break silently in three independent ways, each
 * of which was hit at least once:
 *
 *   1. The list-params schema doesn't accept `distinctFields` (built without a
 *      `DistinctFieldsEnumSchema`), so the query param is stripped and the
 *      distinct aggregation never runs.
 *   2. The response schema's `metadata.sort` rejects the distinct field (distinct
 *      responses report the distinct field in `sort`, which may not be otherwise
 *      sortable).
 *   3. The response schema's `distinctData` rejects an array-typed field, because
 *      a distinct term is a single (scalar) element.
 *
 * These tests assert those invariants generically across every ListParams
 * endpoint, so current and future endpoints keep behaving as expected.
 */
interface ListParamsEndpoint {
  name: string
  listParamsSchema: z.ZodTypeAny
  responseSchema: z.ZodTypeAny
  fieldsMetadata: FieldsMetadata
  /** Endpoints the app relies on for distinct-based filters — these MUST wire distinct. */
  mustSupportDistinct?: boolean
}

const ENDPOINTS: ListParamsEndpoint[] = [
  {
    name: 'contracts',
    listParamsSchema: ContractsGetListParamsSchema,
    responseSchema: ContractsGetResponseSchema,
    fieldsMetadata: ContractFieldsMetadata,
    mustSupportDistinct: true
  },
  {
    name: 'contractStandardCharges',
    listParamsSchema: ContractStandardChargesGetListParamsSchema,
    responseSchema: ContractStandardChargesGetResponseSchema,
    fieldsMetadata: ContractStandardChargeFieldsMetadata,
    mustSupportDistinct: true
  },
  {
    name: 'contractModifiers',
    listParamsSchema: ContractModifiersGetListParamsSchema,
    responseSchema: ContractModifiersGetResponseSchema,
    fieldsMetadata: ContractModifierFieldsMetadata
  },
  {
    name: 'contractProvisions',
    listParamsSchema: ContractProvisionsGetListParamsSchema,
    responseSchema: ContractProvisionsGetResponseSchema,
    fieldsMetadata: ContractProvisionFieldsMetadata
  },
  {
    name: 'payers',
    listParamsSchema: PayersGetListParamsSchema,
    responseSchema: PayersGetResponseSchema,
    fieldsMetadata: PayerFieldsMetadata
  },
  {
    name: 'organizations',
    listParamsSchema: OrganizationsGetListParamsSchema,
    responseSchema: OrganizationsGetListResponseSchema,
    fieldsMetadata: OrganizationFieldsMetadata
  },
  {
    name: 'claimsV2',
    listParamsSchema: ClaimsV2GetListParamsSchema,
    responseSchema: ClaimsV2GetListResponseSchema,
    fieldsMetadata: ClaimsV2FieldsMetadata
  },
  {
    name: 'claims',
    listParamsSchema: ClaimGetListParamsSchema,
    responseSchema: ClaimGetListResponseSchema,
    fieldsMetadata: ClaimFieldsMetadata
  },
  {
    name: 'users',
    listParamsSchema: UserGetOffsetParamsSchema,
    responseSchema: UserGetListParamsResponseSchema,
    fieldsMetadata: UserFieldsMetadata
  },
  {
    name: 'encounters',
    listParamsSchema: EncounterGetListParamsSchema,
    responseSchema: EncounterGetListResponseSchema,
    fieldsMetadata: EncounterFieldsMetadata
  },
  {
    name: 'services',
    listParamsSchema: ServiceGetListParamsSchema,
    responseSchema: ServiceGetListResponseSchema,
    fieldsMetadata: ServiceFieldsMetadata
  },
  {
    name: 'emailDigestReports',
    listParamsSchema: EmailDigestReportsGetListParamsSchema,
    responseSchema: EmailDigestReportsGetResponseSchema,
    fieldsMetadata: EmailDigestReportsFieldsMetadata
  },
  {
    name: 'emailDigestSchedulers',
    listParamsSchema: EmailDigestSchedulersGetListParamsSchema,
    responseSchema: EmailDigestSchedulersGetResponseSchema,
    fieldsMetadata: EmailDigestSchedulersFieldsMetadata
  }
]

const PAGINATION = {
  type: 'offset',
  page: 1,
  size: 1,
  total: 1,
  totalPages: 1,
  hasMore: false
}

/**
 * Builds a response that mirrors what a distinct aggregation produces: an empty
 * `data` array, `distinctData` rows holding a single scalar term per field, and
 * `metadata.sort` reporting the distinct field.
 */
function buildDistinctResponse(field: string) {
  return {
    data: [],
    distinctData: [{ [field]: 'sample-distinct-term' }],
    metadata: {
      pagination: PAGINATION,
      sort: [[field, 'asc']],
      filter: [],
      filterOr: [],
      filterGroups: []
    }
  }
}

/** Returns the parsed `distinctFields`, or undefined if the schema dropped them. */
function parseDistinctFields(
  schema: z.ZodTypeAny,
  field: string
): string[] | undefined {
  const result = schema.safeParse({
    type: 'offset',
    page: '1',
    size: '100',
    distinctFields: field
  })
  return result.success
    ? (result.data as { distinctFields?: string[] }).distinctFields
    : undefined
}

describe('ListParams distinct safety (all endpoints)', () => {
  describe.each(ENDPOINTS)('$name', endpoint => {
    const distinctFields = extractDistinctableFields(endpoint.fieldsMetadata)

    it('exposes at least one distinctable field', () => {
      expect(distinctFields.length).toBeGreaterThan(0)
    })

    const sampleField = distinctFields[0]
    const supportsDistinct =
      sampleField !== undefined &&
      parseDistinctFields(endpoint.listParamsSchema, sampleField) !== undefined

    it('round-trips distinctFields and returns a schema-valid distinct response (when distinct is wired)', () => {
      if (!supportsDistinct) {
        // Endpoint intentionally does not expose distinct; nothing to assert.
        return
      }

      for (const field of distinctFields) {
        // 1) The list-params schema must accept and retain the requested field.
        expect(parseDistinctFields(endpoint.listParamsSchema, field)).toContain(
          field
        )

        // 2) The response schema must accept the distinct response shape:
        //    a scalar term (even for array fields) and the distinct field
        //    reported in metadata.sort.
        const result = endpoint.responseSchema.safeParse(
          buildDistinctResponse(field)
        )
        if (!result.success) {
          throw new Error(
            `${endpoint.name} rejected a valid distinct response for "${field}": ${JSON.stringify(
              result.error.issues[0]
            )}`
          )
        }
        expect(result.success).toBe(true)
      }
    })

    if (endpoint.mustSupportDistinct) {
      it('must wire distinct support (app relies on it for filters)', () => {
        expect(supportsDistinct).toBe(true)
      })
    }
  })
})

describe('contracts distinct regression (AI-13979)', () => {
  it('list params accepts the distinct fields used by the contract filters', () => {
    for (const field of ['payer_name', 'organization_names', 'contract_name']) {
      expect(parseDistinctFields(ContractsGetListParamsSchema, field)).toEqual([
        field
      ])
    }
  })

  it('rejects a distinct field that is not a valid contract field', () => {
    expect(
      parseDistinctFields(ContractsGetListParamsSchema, 'not_a_real_field')
    ).toBeUndefined()
  })

  it('accepts a payer_name distinct response (non-sortable field reported in sort)', () => {
    expect(
      ContractsGetResponseSchema.safeParse(buildDistinctResponse('payer_name'))
        .success
    ).toBe(true)
  })

  it('accepts an organization_names distinct response carrying a scalar term (array field)', () => {
    const result = ContractsGetResponseSchema.safeParse({
      data: [],
      distinctData: [
        { organization_names: 'Dev Organization' },
        { organization_names: 'E2E Test Organization' }
      ],
      metadata: {
        pagination: PAGINATION,
        sort: [['organization_names', 'asc']],
        filter: [],
        filterOr: [],
        filterGroups: []
      }
    })
    expect(result.success).toBe(true)
  })
})
