import { z } from 'zod'
import { Schemas } from '../../../schemas'
import { APPEAL_DEADLINE_DUE_DATE_RUNTIME_SCRIPT } from '../Common/entities/appealDeadlineRuntimeScript'
import { CLAIM_STATUS_APPEAL_STATUS_RUNTIME_SCRIPT } from '../Common/entities/appealStatusRuntimeScript'
import { DenialCodeItemSchema } from '../Common/entities/denialCodes'
import {
  createListParamsFieldMapping,
  createOffsetPaginationListParamsSchema
} from '../Common/entities/listParams'
import {
  buildEnumSchema,
  extractDistinctableFields,
  extractSearchableFilterFields,
  extractSortableFields
} from '../Common/entities/listParams/filter'
import { createListParamsSearchResultsOutputSchema } from '../Common/entities/listParams/results'

export const EncounterStatusSchema = z.enum([
  'created',
  'approved',
  'submitted',
  'denied',
  'mixed'
])

// Encounter-level appeal lifecycle status. Single source of truth: the generated
// claim-encounter entity schema's `appeal_status`, which carries the extra
// 'mixed' value (set when claims under one encounter disagree). Deriving here
// keeps the enum from drifting across the index, API, and UI; the Services list
// reuses it for its Appeal Status column.
export const EncounterAppealStatusSchema =
  Schemas.validators.claimEncounters.shape.appeal_status.unwrap()

export const EncounterListItemSchema = z
  .object({
    id: Schemas.validators.claimEncounters.shape.id,
    /**
     * Denial codes with counts and (when available) descriptions. This rich
     * payload is also the source for filtering/distinct queries.
     */
    denialCodeItems: z.array(DenialCodeItemSchema).optional(),
    contractId: Schemas.validators.claimEncounters.shape.contract_id.optional(),
    contractName:
      Schemas.validators.claimEncounters.shape.contract_name.optional(),
    modifiers: Schemas.validators.claimEncounters.shape.modifiers.optional(),
    provisions: Schemas.validators.claimEncounters.shape.provisions.optional(),
    appealDeadline:
      Schemas.validators.claimEncounters.shape.appeal_deadline.optional(),
    payer: Schemas.validators.claimEncounters.shape.payer,
    // Optional: only set when the encounter has a real service date (check-in/
    // checkout). Absent → UI shows "—" rather than a misleading fallback.
    dateOfService: Schemas.validators.claimEncounters.shape.checkin
      .unwrap()
      .optional(),
    potentialAmount:
      Schemas.validators.claimEncounters.shape.service_totals.shape.potential_amount.unwrap(),
    billedAmount:
      Schemas.validators.claimEncounters.shape.service_totals.shape.billed_amount.unwrap(),
    paidAmount:
      Schemas.validators.claimEncounters.shape.service_totals.shape.paid_amount.unwrap(),
    deniedAmount:
      Schemas.validators.claimEncounters.shape.service_totals.shape.denied_amount.unwrap(),
    lastUpdated: Schemas.validators.claimEncounters.shape.updated_at,
    deniedServicesCount: z.number().int().nonnegative(),
    servicesCount: Schemas.validators.claimEncounters.shape.service_count,
    status: EncounterStatusSchema,
    patientId: Schemas.validators.claimEncounters.shape.patient.shape.id,
    patientName: z.string().optional(),
    // Owning organization. `organizationId` powers org-scoped detail navigation
    // (the disambiguation `orgId`); `organizationName` backs the optional,
    // hidden-by-default "Organization" column. Resolved at mapping time from the
    // organizations index (not stored on the claim_encounters document).
    organizationId:
      Schemas.validators.claimEncounters.shape.organization_id.optional(),
    organizationName: z.string().optional()
  })
  .describe('EncounterListItemSchema')

export const EncounterFieldsMetadata = {
  id: {
    type: 'keyword',
    filterable: true,
    // Sorting by encounter ID is meaningless (string-based UUID ordering) and
    // excluded from the UI; keep non-sortable to stay consistent with the grid.
    sortable: false,
    columnId: 'encounterId'
  },
  'denial_code_items.code': {
    type: 'keyword',
    filterable: true,
    sortable: false,
    // denial_code_items is mapped as an ES `object` (not `nested`), so its `code`
    // keyword subfield is a flat array the generic builder can filter, _any
    // wildcard-search, and aggregate directly — no custom nested query needed.
    columnId: 'denialCodes'
  },
  'payer.id': {
    type: 'keyword',
    filterable: true,
    sortable: true,
    // Global search is scoped to Encounter ID, Patient Name, and Denial Codes
    // (AI-14820) — payer stays filterable but opts out of the `_any` wildcard.
    wildcardSearchable: false,
    columnId: 'payerId'
  },
  'payer.name': {
    type: 'keyword',
    filterable: true,
    sortable: true,
    wildcardSearchable: false,
    columnId: 'payerName'
  },
  checkin: {
    type: 'date',
    filterable: true,
    sortable: true,
    columnId: 'dateOfService'
  },
  // Raw appeal deadline date. Shown in the "Appeal Deadline" column; absent rows
  // display "—". Sortable on the real indexed field (no filter UI is designed for
  // it yet, so it stays non-filterable). Mirrors the Claims metadata; same source
  // as the computed appeal_deadline_computed field that backs "Days Until Due".
  appeal_deadline: {
    type: 'date',
    filterable: false,
    sortable: true,
    columnId: 'appealDeadline'
  },
  // Runtime field backing "Days Until Due" (now() − appeal_deadline) for
  // sort/filter/search. Reads the real appeal_deadline only — no stub — so it's
  // empty (and the column blank) until the pipeline populates it.
  appeal_deadline_computed: {
    type: 'date',
    filterable: true,
    sortable: true,
    columnId: 'daysUntilDue',
    runtimeScript: APPEAL_DEADLINE_DUE_DATE_RUNTIME_SCRIPT
  },
  'service_totals.potential_amount': {
    type: 'float',
    filterable: true,
    sortable: true,
    columnId: 'potentialAmount'
  },
  // Billed/Paid/Denied are sortable display columns (hidden by default in the
  // grid). Not filterable yet — no range-filter UI is designed for them; flip
  // `filterable` to true alongside a filter when that lands. They are `searchable`
  // so the global search matches a typed amount against the value shown (like
  // Potential $), without exposing a filter UI or joining `_any` wildcard
  // expansion. (Requires EncounterFilterFieldsEnumSchema below to be built from
  // extractSearchableFilterFields so the backend accepts these search filters.)
  'service_totals.billed_amount': {
    type: 'float',
    filterable: false,
    searchable: true,
    sortable: true,
    columnId: 'billedAmount'
  },
  'service_totals.paid_amount': {
    type: 'float',
    filterable: false,
    searchable: true,
    sortable: true,
    columnId: 'paidAmount'
  },
  'service_totals.denied_amount': {
    type: 'float',
    filterable: false,
    searchable: true,
    sortable: true,
    columnId: 'deniedAmount'
  },
  updated_at: {
    type: 'date',
    filterable: true,
    sortable: true,
    columnId: 'lastUpdated'
  },
  denied_services_count: {
    type: 'float',
    filterable: true,
    sortable: true,
    columnId: 'deniedServicesCount'
  },
  service_count: {
    type: 'float',
    filterable: true,
    sortable: true,
    columnId: 'servicesCount'
  },
  // Computed runtime field backing "Status": the normalized claim_status,
  // defaulting to 'created' when absent/unrecognized (see the script above), so
  // display/filter/sort/search agree and a "Created" filter also matches
  // encounters with no recognized status yet.
  claim_status_computed: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    // Status is a filter, not a global-search target (AI-14820).
    wildcardSearchable: false,
    columnId: 'status',
    runtimeScript: CLAIM_STATUS_APPEAL_STATUS_RUNTIME_SCRIPT
  },
  'patient.id': {
    type: 'keyword',
    filterable: true,
    // Sorting by patient ID is meaningless (string-based opaque identifier); keep
    // non-sortable to stay consistent with the grid where it uses NON_SORTABLE_ID_COLUMN.
    sortable: false,
    // Search targets the human-readable Patient Name, not this opaque ID (AI-14820).
    wildcardSearchable: false,
    columnId: 'patientId'
  },
  // Flattened "Last, First Middle" patient name, materialized on the index at
  // ingest (claim_encounters.patient_name_full). Backs the Patient Name column's
  // display/filter/sort/search — replaces the former patient_name_sortable
  // runtime field now that the value is a stored keyword.
  patient_name_full: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'patientName'
  }
} as const

export const EncounterFieldMapping = createListParamsFieldMapping(
  EncounterFieldsMetadata
)

// Includes the `searchable` Billed/Paid/Denied amount fields (not filterable, but
// targeted by the global typed search) so the backend accepts those filters.
export const EncounterFilterFieldsEnumSchema = z.enum(
  extractSearchableFilterFields(EncounterFieldsMetadata)
)

export const EncounterSortFieldsEnumSchema = z.enum(
  extractSortableFields(EncounterFieldsMetadata)
)

const EncounterDistinctFieldValues = extractDistinctableFields(
  EncounterFieldsMetadata
)

const EncounterDistinctFieldsEnumSchema = buildEnumSchema(
  EncounterDistinctFieldValues
)

/**
 * ES field names valid as an Encounter `distinctFields` value (the distinct-facet
 * request field). Type distinct-facet field arguments with this so a wrong value
 * — e.g. a UI column id like `denialCodes` instead of `denial_code_items.code` —
 * is a compile error instead of a runtime 400.
 */
export type EncounterDistinctField =
  (typeof EncounterDistinctFieldValues)[number]

export const EncounterGetListParamsSchema =
  createOffsetPaginationListParamsSchema({
    FilterFieldsEnumSchema: EncounterFilterFieldsEnumSchema,
    SortFieldsEnumSchema: EncounterSortFieldsEnumSchema,
    DistinctFieldsEnumSchema: EncounterDistinctFieldsEnumSchema,
    fieldsMetadata: EncounterFieldsMetadata
  })

const EncounterDistinctDataItemSchema = z.record(z.string(), z.unknown())

export const EncounterGetListResponseSchema =
  createListParamsSearchResultsOutputSchema({
    DataItemSchema: EncounterListItemSchema,
    DistinctDataItemSchema: EncounterDistinctDataItemSchema,
    FilterFieldsEnumSchema: EncounterFilterFieldsEnumSchema,
    SortFieldsEnumSchema: EncounterSortFieldsEnumSchema
  })

export const EncounterGetRequestSchema = z.object({
  encounterId: z.string()
})

/** @deprecated Alias of the shared {@link DenialCodeItemSchema}; kept for existing imports. */
export const EncounterDenialCodeItemSchema = DenialCodeItemSchema

/**
 * The encounter-details payload returned when the requested encounter id
 * resolves to a single in-scope encounter. Tagged `matchType: 'unique'` so it
 * can be discriminated from the ambiguous (multiple-organization) case.
 */
export const EncounterGetDetailSchema = EncounterListItemSchema.extend({
  matchType: z.literal('unique'),
  organizationId:
    Schemas.validators.claimEncounters.shape.organization_id.optional(),
  claimId: z.string().optional(),
  patientName: z.string().optional(),
  providerNpi: z.string().optional(),
  billedAmount: z.number().optional(),
  allowedAmount: z.number().optional(),
  paidAmount: z.number().optional(),
  deniedAmount: z.number().optional(),
  /** @deprecated Legacy placeholder alias; read `contractId` instead. */
  contractPolicyPlanId: z.string().optional(),
  appealDeadline:
    Schemas.validators.claimEncounters.shape.appeal_deadline.optional()
}).describe('EncounterGetDetailSchema')

/**
 * Lightweight summary of one encounter that matched the requested business id,
 * shown on the disambiguation screen so the user can pick the right
 * organization. Carries the `organizationId` needed to drill in via `?orgId=`.
 */
export const EncounterMatchSummarySchema = EncounterListItemSchema.pick({
  id: true,
  payer: true,
  patientId: true,
  patientName: true,
  dateOfService: true,
  potentialAmount: true,
  billedAmount: true,
  paidAmount: true,
  deniedAmount: true,
  deniedServicesCount: true,
  servicesCount: true,
  lastUpdated: true,
  status: true,
  denialCodeItems: true,
  contractId: true,
  contractName: true,
  modifiers: true,
  provisions: true,
  appealDeadline: true
})
  .extend({
    claimId: z.string().optional(),
    allowedAmount: z.number().optional(),
    organizationId: z.string(),
    organizationName: z.string().optional(),
    providerNpi: z.string().optional()
  })
  .describe('EncounterMatchSummarySchema')

/**
 * Encounter-details response. Either the single matched encounter
 * (`matchType: 'unique'`) or, when the business id matches encounters across
 * multiple in-scope organizations, the set of candidates to disambiguate
 * (`matchType: 'ambiguous'`). Narrow to one by re-requesting with `orgId`.
 */
export const EncounterGetResponseSchema = z
  .discriminatedUnion('matchType', [
    EncounterGetDetailSchema,
    z.object({
      matchType: z.literal('ambiguous'),
      encounterId: z.string(),
      matches: z.array(EncounterMatchSummarySchema)
    })
  ])
  .describe('EncounterGetResponseSchema')
