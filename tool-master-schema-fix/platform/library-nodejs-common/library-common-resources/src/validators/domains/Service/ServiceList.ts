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
  extractFilterableFields,
  extractSortableFields
} from '../Common/entities/listParams/filter'
import { createListParamsSearchResultsOutputSchema } from '../Common/entities/listParams/results'

// Single source of truth: the generated claim entity schema. A service line
// belongs to exactly one claim, so its appeal status mirrors that claim's enum
// (created/submitted/approved/denied) — never the encounter-level 'mixed', which
// only exists when multiple claims under one encounter disagree. The API
// normalizer and the front-end (via `.options`) both derive from this so the
// enum can't drift across the index, API, and UI.
export const ServiceAppealStatusSchema =
  Schemas.validators.claim.shape.appeal_status.unwrap()

export const ServiceListItemSchema = z
  .object({
    id: Schemas.validators.claimServices.shape.id,
    claimId: Schemas.validators.claimServices.shape.claim_id.optional(),
    // The parent claim's Elasticsearch document `_id` (distinct from the business
    // `claimId`, which is not guaranteed unique). Resolved from the claims index
    // during mapping and used wherever a stable claim handle is needed — e.g. the
    // single-claim EDI download, mirroring how the claims list keys off `_id`.
    claimDocumentId: z.string().optional(),
    encounterId: Schemas.validators.claimServices.shape.encounter_id.optional(),
    description:
      Schemas.validators.claimServices.shape.procedure.shape.description.unwrap(),
    procedureCode:
      Schemas.validators.claimServices.shape.procedure.shape.value.optional(),
    procedureType:
      Schemas.validators.claimServices.shape.procedure.shape.type.optional(),
    /**
     * Denial codes with counts and (when available) descriptions, aggregated
     * from the service's adjustments — the union of CARC and RARC codes. Backs
     * the rich "Denial Codes" column rendering, mirroring the claims/encounters
     * list. Filtering/search/faceting are backed by the `denial_code_items.code`
     * keyword subfield (denial_code_items is mapped as an ES object).
     */
    denialCodeItems: z.array(DenialCodeItemSchema).optional(),
    // Days Until Due is now() − appeal_deadline, computed on the frontend from
    // appealDeadline (like claims/encounters). Absent → "—", in agreement with
    // the days_until_due_date runtime field used for sort/filter/search.
    daysUntilDue: z.number().int().optional(),
    billedAmount:
      Schemas.validators.claimServices.shape.payment.shape.billed_amount
        .unwrap()
        .nullable()
        .optional(),
    paidAmount: Schemas.validators.claimServices.shape.payment.shape.paid_amount
      .unwrap()
      .nullable()
      .optional(),
    deniedAmount:
      Schemas.validators.claimServices.shape.payment.shape.denied_amount
        .unwrap()
        .nullable()
        .optional(),
    allowedAmount:
      Schemas.validators.claimServices.shape.payment.shape.allowed_amount
        .unwrap()
        .nullable()
        .optional(),
    potentialAmount:
      Schemas.validators.claimServices.shape.payment.shape.potential_amount
        .unwrap()
        .nullable()
        .optional(),
    // The service Appeal Status column reuses the encounter-level appeal-status
    // enum (the canonical source that carries 'mixed').
    appealStatus: ServiceAppealStatusSchema,
    serviceStart:
      Schemas.validators.claimServices.shape.dates.shape.start.optional(),
    serviceEnd:
      Schemas.validators.claimServices.shape.dates.shape.end.optional(),
    // Source system's last-modified timestamp, shown in the "Last Updated" column.
    lastUpdated:
      Schemas.validators.claimServices.shape.source_modified_at.optional(),
    // --- Figma columns with no claim_services source yet (part 4) ---
    // These are scaffolded as forward-compatible stubs: the columns/filters
    // exist and light up once the ingest pipeline copies the source field onto
    // claim_services. The intended source for each is called out in the PR.
    // rendering/billing provider NPI — sourced from the claim/encounter provider.
    providerNpi: z.string().optional(),
    // appeal deadline date — sourced from the associated claim.
    appealDeadline: z.string().datetime({ offset: true }).optional(),
    modifiers: Schemas.validators.claimServices.shape.modifiers.optional(),
    provisions: Schemas.validators.claimServices.shape.provisions.optional(),
    patientId: Schemas.validators.claimServices.shape.patient.shape.id,
    patientName: Schemas.validators.claimServices.shape.patient.shape.firstname,
    payer: Schemas.validators.claimServices.shape.payer,
    // Owning organization. `organizationId` powers org-scoped detail navigation
    // (the disambiguation `orgId`); `organizationName` backs the optional,
    // hidden-by-default "Organization" column. Resolved at mapping time.
    organizationId:
      Schemas.validators.claimServices.shape.organization_id.optional(),
    organizationName: z.string().optional()
  })
  .describe('ServiceListItemSchema')

// Forward-compatible stub for the Figma "Provider NPI" filter — the
// claim_services index does not carry the field yet (part 4). The
// doc.containsKey guard keeps the query valid today (emits nothing) and starts
// returning data the moment the ingest pipeline copies provider.npi onto
// claim_services — no change needed here.
const SERVICE_PROVIDER_NPI_RUNTIME_SCRIPT = `
if (doc.containsKey('provider.npi') && doc['provider.npi'].size() > 0) {
  emit(doc['provider.npi'].value);
}
`.trim()

export const ServiceFieldsMetadata = {
  id: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    // Not part of the Services tab's global search scope — Procedure Code,
    // Description, and Denial Codes only (AI-14820).
    wildcardSearchable: false,
    columnId: 'id'
  },
  claim_id: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    wildcardSearchable: false,
    columnId: 'claimId'
  },
  encounter_id: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    wildcardSearchable: false,
    columnId: 'encounterId'
  },
  'procedure.value': {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'procedureCode'
  },
  'procedure.type': {
    type: 'keyword',
    filterable: true,
    sortable: true,
    wildcardSearchable: false,
    columnId: 'procedureType'
  },
  'payer.name': {
    type: 'keyword',
    filterable: true,
    sortable: true,
    wildcardSearchable: false,
    columnId: 'payer'
  },
  // Flattened "Last, First Middle" patient name, materialized on the index at
  // ingest (claim_services.patient_name_full). Backs the Patient Name column's
  // display/filter/sort — global search excludes it here since the Services tab's
  // scope is Procedure Code, Description, and Denial Codes only (AI-14820).
  patient_name_full: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    wildcardSearchable: false,
    columnId: 'patientName'
  },
  'payment.billed_amount': {
    type: 'float',
    filterable: true,
    sortable: true,
    columnId: 'billedAmount'
  },
  'payment.paid_amount': {
    type: 'float',
    filterable: true,
    sortable: true,
    columnId: 'paidAmount'
  },
  'payment.denied_amount': {
    type: 'float',
    filterable: true,
    sortable: true,
    columnId: 'deniedAmount'
  },
  'payment.allowed_amount': {
    type: 'float',
    filterable: false,
    sortable: true,
    columnId: 'allowedAmount'
  },
  // Computed runtime field backing "Days Until Due": the service end date
  // Runtime field backing "Days Until Due" (now() − appeal_deadline) for
  // sort/filter/search — the same shared script the claims/encounters lists use.
  // Reads the real appeal_deadline only (no stub); empty until the pipeline
  // populates it, so sort/filter agree with the blank column.
  days_until_due_date: {
    type: 'date',
    filterable: true,
    sortable: true,
    columnId: 'daysUntilDue',
    runtimeScript: APPEAL_DEADLINE_DUE_DATE_RUNTIME_SCRIPT
  },
  // Runtime field backing the "Appeal Deadline" column's sort. Emits the raw
  // appeal_deadline date (the same guarded script as Days Until Due), so the sort
  // stays valid even though claim_services doesn't map appeal_deadline yet — the
  // column is empty until the pipeline lands the field, at which point sort/values
  // start agreeing automatically. Claims/Encounters sort the real indexed
  // appeal_deadline directly because those indices map it; services must go
  // through the guarded runtime field to avoid an unmapped-sort shard failure
  // (AI-14346). Not filterable (no filter UI is designed for it), matching the
  // Claims/Encounters appeal-deadline metadata.
  appeal_deadline_sortable: {
    type: 'date',
    filterable: false,
    sortable: true,
    columnId: 'appealDeadline',
    runtimeScript: APPEAL_DEADLINE_DUE_DATE_RUNTIME_SCRIPT
  },
  'payment.potential_amount': {
    type: 'float',
    filterable: true,
    sortable: true,
    columnId: 'potentialAmount'
  },
  'dates.start': {
    type: 'date',
    filterable: true,
    sortable: true,
    columnId: 'serviceStart'
  },
  'dates.end': {
    type: 'date',
    filterable: true,
    sortable: true,
    columnId: 'serviceEnd'
  },
  // The displayed "Description" maps to the procedure description in the index
  // (procedure.description), so the metadata key must be the real ES field path
  // for filtering/search to target it. It's a stored keyword, so it's directly
  // sortable.
  'procedure.description': {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'description'
  },
  // Computed runtime field backing "Appeal Status": normalized status defaulting
  // to 'created' when absent/unrecognized (see the script above), so the column
  // display/filter/sort/search all agree and a "Created" filter also matches
  // services with no recognized status yet. Derived from claim_status until the
  // index carries a dedicated appeal_status field.
  appeal_status_computed: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    // Status is a filter, not a global-search target (AI-14820).
    wildcardSearchable: false,
    columnId: 'appealStatus',
    runtimeScript: CLAIM_STATUS_APPEAL_STATUS_RUNTIME_SCRIPT
  },
  // "Denial Codes" column id and its filter, backed by the `denial_code_items.code`
  // keyword subfield. denial_code_items is mapped as an ES `object` (not `nested`),
  // so `.code` is a flat array the generic builder filters, _any wildcard-searches,
  // and aggregates directly — replacing the former carc/rarc runtime field. The
  // '(unknown)' sentinel is a literal value here. Not sortable.
  'denial_code_items.code': {
    type: 'keyword',
    filterable: true,
    sortable: false,
    columnId: 'denialCodes'
  },
  'patient.id': {
    type: 'keyword',
    filterable: true,
    // Opaque identifier; sorting is meaningless, so keep it non-sortable.
    sortable: false,
    wildcardSearchable: false,
    columnId: 'patientId'
  },
  // Source system's last-modified timestamp; backs the "Last Updated" column.
  source_modified_at: {
    type: 'date',
    filterable: true,
    sortable: true,
    columnId: 'lastUpdated'
  },
  // Forward-compatible filter stub (part 4) — see the runtime script above.
  // Neither filterable nor sortable today. Provider NPI is shown via a batched
  // encounter lookup in the middleware (display only); ES sort/filter can't reach
  // that cross-document value, so the Provider NPI filter is removed on the
  // frontend. The runtime-field scaffold stays so that, once the pipeline
  // denormalizes provider.npi onto claim_services, flipping `filterable` back to
  // true (and re-adding the frontend filter) is all that's needed (AI-14346).
  provider_npi_computed: {
    type: 'keyword',
    filterable: false,
    sortable: false,
    columnId: 'providerNpi',
    runtimeScript: SERVICE_PROVIDER_NPI_RUNTIME_SCRIPT
  }
} as const

export const ServiceFilterFieldsEnumSchema = z.enum(
  extractFilterableFields(ServiceFieldsMetadata)
)

export const ServiceSortFieldsEnumSchema = z.enum(
  extractSortableFields(ServiceFieldsMetadata)
)

const ServiceDistinctFieldValues = extractDistinctableFields(
  ServiceFieldsMetadata
)

const ServiceDistinctFieldsEnumSchema = buildEnumSchema(
  ServiceDistinctFieldValues
)

/**
 * ES field names valid as a Service `distinctFields` value (the distinct-facet
 * request field). Type distinct-facet field arguments with this so a wrong value
 * — e.g. a UI column id like `denialCodes` instead of `denial_code_items.code` —
 * is a compile error instead of a runtime 400.
 */
export type ServiceDistinctField = (typeof ServiceDistinctFieldValues)[number]

export const ServiceGetListParamsSchema =
  createOffsetPaginationListParamsSchema({
    FilterFieldsEnumSchema: ServiceFilterFieldsEnumSchema,
    SortFieldsEnumSchema: ServiceSortFieldsEnumSchema,
    DistinctFieldsEnumSchema: ServiceDistinctFieldsEnumSchema,
    fieldsMetadata: ServiceFieldsMetadata
  })

export const ServiceFieldMapping = createListParamsFieldMapping(
  ServiceFieldsMetadata
)

const ServiceDistinctDataItemSchema = z.record(z.string(), z.unknown())

export const ServiceGetListResponseSchema =
  createListParamsSearchResultsOutputSchema({
    DataItemSchema: ServiceListItemSchema,
    DistinctDataItemSchema: ServiceDistinctDataItemSchema,
    FilterFieldsEnumSchema: ServiceFilterFieldsEnumSchema,
    SortFieldsEnumSchema: ServiceSortFieldsEnumSchema
  })

export const ServiceGetRequestSchema = z.object({
  serviceId: z.string()
})

/**
 * Service-details payload returned when the requested service business id
 * resolves to a single in-scope service. Tagged `matchType: 'unique'` to
 * discriminate from the ambiguous (multiple-organization) case.
 */
export const ServiceGetDetailSchema = ServiceListItemSchema.extend({
  matchType: z.literal('unique'),
  organizationId:
    Schemas.validators.claimServices.shape.organization_id.optional()
}).describe('ServiceGetDetailSchema')

/**
 * Lightweight summary of one service that matched the requested business id,
 * shown on the disambiguation screen. Carries the `organizationId` to drill in
 * via `?orgId=`.
 */
export const ServiceMatchSummarySchema = ServiceListItemSchema.pick({
  id: true,
  claimId: true,
  procedureCode: true,
  procedureType: true,
  description: true,
  payer: true,
  patientId: true,
  patientName: true,
  serviceStart: true,
  serviceEnd: true,
  lastUpdated: true,
  billedAmount: true,
  paidAmount: true,
  deniedAmount: true,
  potentialAmount: true,
  appealStatus: true
})
  .extend({
    organizationId: z.string(),
    organizationName: z.string().optional()
  })
  .describe('ServiceMatchSummarySchema')

/**
 * Service-details response. Either the single matched service
 * (`matchType: 'unique'`) or, when the business id matches services across
 * multiple in-scope organizations, the candidate set to disambiguate
 * (`matchType: 'ambiguous'`). Narrow to one by re-requesting with `orgId`.
 */
export const ServiceGetResponseSchema = z
  .discriminatedUnion('matchType', [
    ServiceGetDetailSchema,
    z.object({
      matchType: z.literal('ambiguous'),
      serviceId: z.string(),
      matches: z.array(ServiceMatchSummarySchema)
    })
  ])
  .describe('ServiceGetResponseSchema')
