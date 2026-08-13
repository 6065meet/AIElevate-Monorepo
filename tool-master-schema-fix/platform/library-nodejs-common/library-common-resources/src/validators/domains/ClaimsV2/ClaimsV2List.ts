import { z } from 'zod'
import { Schemas } from '../../../schemas'
import { FlexibleDateSchema } from '../../utils/dates'
import {
  ClaimGetRequestSchema,
  ClaimGetResponseSchema
} from '../Claim/ClaimGet'
import { APPEAL_DEADLINE_DUE_DATE_RUNTIME_SCRIPT } from '../Common/entities/appealDeadlineRuntimeScript'
import { DenialCodeItemSchema } from '../Common/entities/denialCodes'
import {
  createListParamsFieldMapping,
  createOffsetPaginationListParamsSchema
} from '../Common/entities/listParams'
import {
  buildEnumSchema,
  extractDistinctableFields,
  extractFilterableFields,
  extractSortableFields
} from '../Common/entities/listParams/filter'
import { createListParamsSearchResultsOutputSchema } from '../Common/entities/listParams/results'

// Single source of truth: the generated claim entity schema. The API normalizer
// and the front-end (via `.options`) both derive from this schema, so the
// appeal-status enum can't drift across the index, API, and UI.
export const ClaimsV2AppealStatusSchema =
  Schemas.validators.claim.shape.appeal_status.unwrap()

export const ClaimsV2PresetTagSchema = z.enum([
  'not_started',
  'in_progress',
  'submitted',
  'needs_review',
  'pending_records',
  'medical_necessity',
  'coding_error',
  'authorization_issue',
  'urgent'
])

/**
 * Claims V2 list-item response schema.
 *
 * **⚠️ Technical debt — does NOT derive from the base claim schema.**
 *
 * This schema was created as a hand-rolled skeleton in the initial Claims V2
 * commit (e1852f182) and grew organically with camelCase, flattened nested
 * objects, and API-only fields (e.g. `claimId`, `organizationName`). It
 * duplicates the base shape instead of deriving from
 * {@link ../Claim/entities.ts!ClaimBaseSchema} via `.pick()` / `.extend()` /
 * `.transform()`.
 *
 * The `ClaimsV2AppealStatusSchema` field was already refactored (44ac6a8f7) to
 * derive from `Schemas.validators.claim.shape.appeal_status.unwrap()`. The
 * date fields (`appealDeadline`, `lastUpdated`, `sourceModifiedAt`) now use
 * {@link FlexibleDateSchema} directly as defense-in-depth.
 *
 * **TODO:** Refactor to derive from the base claim schema with a transform
 * layer for camelCase conversion and flattening, so the list item can't drift
 * from the source of truth when the generated schema changes.
 */
export const ClaimsV2ListItemSchema = z
  .object({
    id: z.string(),
    claimId: z.string(),
    /**
     * Denial codes with counts and (when available) descriptions. The flat
     * `denialCodes` name remains a filterable/distinct *query* field (see
     * ClaimsV2FieldsMetadata) but is not part of the payload.
     */
    denialCodeItems: z.array(DenialCodeItemSchema).optional(),
    encounter: z
      .object({
        id: z.string()
      })
      .optional(),
    payer: z.object({
      id: z.string(),
      name: z.string()
    }),
    contractId: z.string().optional(),
    contractName: z.string().optional(),
    modifiers: Schemas.validators.claim.shape.modifiers.optional(),
    provisions: Schemas.validators.claim.shape.provisions.optional(),
    // Optional: only set when the claim has a real service date (encounter
    // check-in/checkout). Absent → UI shows "—" rather than a misleading fallback.
    dateOfService: z.string().optional(),
    appealDeadline: FlexibleDateSchema.optional(),
    potentialAmount: z.number(),
    appealStatus: ClaimsV2AppealStatusSchema,
    deniedServicesCount: z.number().int().nonnegative(),
    servicesCount: z.number().int().nonnegative(),
    // Our last-touched timestamp (updated_at). Kept for internal use (e.g. file
    // upload dates); not the value shown in the "Last Updated" column.
    lastUpdated: FlexibleDateSchema,
    // Source system's last-modified timestamp. This IS the value shown in the
    // "Last Updated" column, and what its filter/sort/search target. Optional —
    // not every claim carries it.
    sourceModifiedAt: FlexibleDateSchema.optional(),
    patient: z.object({
      id: z.string(),
      name: z.string()
    }),
    // Owning organization. `organizationId` powers org-scoped detail navigation
    // (the disambiguation `orgId`); `organizationName` backs the optional,
    // hidden-by-default "Organization" column. Resolved at mapping time.
    organizationId: z.string().optional(),
    organizationName: z.string().optional()
  })
  .describe('ClaimsV2ListItemSchema')

// Painless source for the computed appeal status backing the "Appeal Status"
// column (display/filter/sort/search). Normalizes the real `appeal_status` to the
// ClaimsV2AppealStatusSchema enum; anything absent or unrecognized resolves to
// 'created', so filtering by "Created" returns claims that are created OR don't
// carry an appeal status yet (the pipeline doesn't populate appeal_status until a
// real appeal workflow exists — see claim.json). NOTE: this intentionally derives
// from `appeal_status`, NOT the internal workflow `status` field, which is a
// different concept. Keep in sync with ClaimsV2Service._normalizeAppealStatus.
const CLAIMS_V2_APPEAL_STATUS_RUNTIME_SCRIPT = `
String s = doc['appeal_status'].size() > 0 ? doc['appeal_status'].value.trim().toLowerCase() : '';
if (s == 'approved' || s == 'submitted' || s == 'denied') { emit(s); }
else { emit('created'); }
`.trim()

export const ClaimsV2FieldsMetadata = {
  id: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'id'
  },
  'denial_code_items.code': {
    type: 'keyword',
    filterable: true,
    sortable: false,
    // denial_code_items is mapped as an ES `object` (not `nested`), so its `code`
    // keyword subfield is a flat array the generic builder can filter, _any
    // wildcard-search, and aggregate directly — no custom nested query needed.
    // The '(unknown)' sentinel is a literal value here, so it filters/facets like
    // any other code. Display reads the full {code,count,description} from _source.
    columnId: 'denialCodes'
  },
  'payer.id': {
    type: 'keyword',
    filterable: true,
    sortable: true,
    // Global search is scoped to Claim ID, Patient Name, and Denial Codes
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
  'encounter.id': {
    type: 'keyword',
    filterable: true,
    // Encounter IDs live on a keyword field in ES, so the claims grid can sort
    // by the hidden Encounter ID column without any special-case query logic.
    sortable: true,
    // Not part of the Claims tab's global search scope (AI-14820).
    wildcardSearchable: false,
    columnId: 'encounterId'
  },
  'encounter.checkin': {
    type: 'date',
    filterable: true,
    sortable: true,
    columnId: 'dateOfService'
  },
  // Raw appeal deadline date. Shown in the "Appeal Deadline" column; absent rows
  // display "—". Same source as the computed appeal_deadline_computed field that
  // backs "Days Until Due" — both read the real appeal_deadline, no stub.
  appeal_deadline: {
    type: 'date',
    filterable: true,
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
  // Computed runtime field backing "Appeal Status": the normalized appeal_status,
  // defaulting to 'created' when absent/unrecognized (see the script above). Backs
  // the column's display/filter/sort/search so they all agree, and lets a "Created"
  // filter also match claims with no appeal status yet. Replaces the previous
  // mis-mapping of this column to the internal workflow `status` field.
  appeal_status_computed: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    // Status is a filter, not a global-search target (AI-14820).
    wildcardSearchable: false,
    columnId: 'appealStatus',
    runtimeScript: CLAIMS_V2_APPEAL_STATUS_RUNTIME_SCRIPT
  },
  denied_services_count: {
    type: 'float',
    filterable: true,
    sortable: true,
    columnId: 'deniedServicesCount'
  },
  services_count: {
    type: 'float',
    filterable: true,
    sortable: true,
    columnId: 'servicesCount'
  },
  source_modified_at: {
    type: 'date',
    filterable: true,
    sortable: true
  },
  'patient.id': {
    type: 'keyword',
    filterable: true,
    sortable: true,
    // Search targets the human-readable Patient Name, not this opaque ID (AI-14820).
    wildcardSearchable: false,
    columnId: 'patientId'
  },
  // Flattened "Last, First Middle" patient name, materialized on the index at
  // ingest (claim.patient_name_full). Backs the Patient Name column's
  // display/filter/sort/search — replaces the former patient_name_sortable
  // runtime field now that the value is a stored keyword.
  patient_name_full: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'patientName'
  },
  // Virtual field — not a real ES field path. The backend strips this from the
  // generic filter pipeline and replaces it with a nested
  // services.recommendation.confidence_score >= HIGH_CONFIDENCE_SCORE_THRESHOLD
  // range query (see ClaimsV2Service._stripHighConfidenceFromListParams).
  // Must stay in sync with KpiWelcomeService.HIGH_CONFIDENCE_SCORE_THRESHOLD.
  high_confidence: {
    type: 'keyword',
    filterable: true,
    sortable: false,
    // Not part of the Claims tab's global search scope (AI-14820).
    wildcardSearchable: false,
    columnId: 'highConfidence'
  }
} as const

export const ClaimsV2FieldMapping = createListParamsFieldMapping(
  ClaimsV2FieldsMetadata
)

export const ClaimsV2FilterFieldsEnumSchema = z.enum(
  extractFilterableFields(ClaimsV2FieldsMetadata)
)

const ClaimsV2AdditionalSortFieldAliases = [
  // UI column IDs
  'id',
  'payerId',
  'payerName',
  'encounterId',
  'dateOfService',
  'appealDeadline',
  'daysUntilDue',
  'potentialAmount',
  'deniedServicesCount',
  'servicesCount',
  'sourceModifiedAt',
  'patientId',
  'patientName',
  'appealStatus',
  // Mapped ES sort fields
  'date_of_service',
  'appeal_deadline',
  'potential_amount',
  'denied_services_count',
  'services_count',
  'patient.name',
  'services.id'
] as const

const ClaimsV2SortFieldValues = Array.from(
  new Set([
    ...extractSortableFields(ClaimsV2FieldsMetadata),
    ...ClaimsV2AdditionalSortFieldAliases
  ])
)

const ClaimsV2SortFieldsEnumSchemaInternal = buildEnumSchema(
  ClaimsV2SortFieldValues
)

if (!ClaimsV2SortFieldsEnumSchemaInternal) {
  throw new Error('ClaimsV2SortFieldsEnumSchema could not be created')
}

export const ClaimsV2SortFieldsEnumSchema = ClaimsV2SortFieldsEnumSchemaInternal

const ClaimsV2DistinctFieldValues = extractDistinctableFields(
  ClaimsV2FieldsMetadata
)

const ClaimsV2DistinctFieldsEnumSchemaInternal = buildEnumSchema(
  ClaimsV2DistinctFieldValues
)

if (!ClaimsV2DistinctFieldsEnumSchemaInternal) {
  throw new Error('ClaimsV2DistinctFieldsEnumSchema could not be created')
}

export const ClaimsV2DistinctFieldsEnumSchema =
  ClaimsV2DistinctFieldsEnumSchemaInternal

/**
 * ES field names valid as a ClaimsV2 `distinctFields` value (the distinct-facet
 * request field). Type distinct-facet field arguments with this so a wrong value
 * — e.g. a UI column id like `denialCodes` instead of `denial_code_items.code` —
 * is a compile error instead of a runtime 400. Distinctable fields are a subset
 * of the filterable fields, so the same value is also valid for `advancedFilters`.
 */
export type ClaimsV2DistinctField = z.infer<
  typeof ClaimsV2DistinctFieldsEnumSchema
>

// Distinct queries can echo the distinct field back in response metadata.sort.
// Keep response validation broad enough for those metadata values while request
// validation remains governed by ClaimsV2SortFieldsEnumSchema above.
const ClaimsV2ResponseSortFieldValues = Array.from(
  new Set([...ClaimsV2SortFieldValues, ...ClaimsV2DistinctFieldValues])
)

const ClaimsV2ResponseSortFieldsEnumSchemaInternal = buildEnumSchema(
  ClaimsV2ResponseSortFieldValues
)

if (!ClaimsV2ResponseSortFieldsEnumSchemaInternal) {
  throw new Error('ClaimsV2ResponseSortFieldsEnumSchema could not be created')
}

const ClaimsV2ResponseSortFieldsEnumSchema =
  ClaimsV2ResponseSortFieldsEnumSchemaInternal

export const ClaimsV2GetListParamsSchema =
  createOffsetPaginationListParamsSchema({
    FilterFieldsEnumSchema: ClaimsV2FilterFieldsEnumSchema,
    SortFieldsEnumSchema: ClaimsV2SortFieldsEnumSchema,
    DistinctFieldsEnumSchema: ClaimsV2DistinctFieldsEnumSchema,
    fieldsMetadata: ClaimsV2FieldsMetadata
  })

const ClaimsV2DistinctDataItemSchema = z.record(z.string(), z.unknown())

export const ClaimsV2GetListResponseSchema =
  createListParamsSearchResultsOutputSchema({
    DataItemSchema: ClaimsV2ListItemSchema,
    DistinctDataItemSchema: ClaimsV2DistinctDataItemSchema,
    FilterFieldsEnumSchema: ClaimsV2FilterFieldsEnumSchema,
    SortFieldsEnumSchema: ClaimsV2ResponseSortFieldsEnumSchema
  })

export const ClaimsV2GetRequestSchema = ClaimGetRequestSchema
export const ClaimsV2GetResponseSchema = ClaimGetResponseSchema
