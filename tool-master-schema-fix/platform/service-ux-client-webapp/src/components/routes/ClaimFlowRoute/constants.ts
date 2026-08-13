import { CommonDomain } from '@/library-common-resources/validators/domains/Common'

/**
 * Sentinel value the ingest pipeline writes for adjustments without a CARC code.
 * This is the raw backend value; the UI maps it to a human-readable label and to
 * the empty-string canonical filter value used by ClaimFlow search. Re-exported
 * from the common library so there is a single source of truth for the literal
 * (the same value the pipeline emits and the denial-codes filter targets).
 */
export const UNKNOWN_DENIAL_CODE = CommonDomain.UNKNOWN_DENIAL_CODE_SENTINEL

/**
 * Canonical filter value for claims with no CARC code assigned.
 * The backend uses the ES `missing` parameter when this empty-string value is
 * submitted as a denialCodes filter, matching claims that have no denial code.
 */
export const UNKNOWN_DENIAL_CODE_FILTER_VALUE = ''

/**
 * Typed i18n key for the human-readable "Unknown" label shown wherever the
 * UNKNOWN_DENIAL_CODE sentinel must be presented to the user (filter chips,
 * picker options, tooltips). Centralised here so every consumer stays in sync.
 */
export const UNKNOWN_DENIAL_CODE_LABEL_KEY =
  'routes.claimFlow.2.filters.denialCodes.unknownDenialCode' as const
