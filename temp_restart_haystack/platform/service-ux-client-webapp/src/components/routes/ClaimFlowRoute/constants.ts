/**
 * Sentinel value emitted by the API/KPI service for claims without a CARC code.
 * This is the raw backend value; the UI maps it to a human-readable label and
 * to the empty-string canonical filter value used by ClaimFlow search.
 */
export const UNKNOWN_DENIAL_CODE = '(unknown)'

/**
 * Canonical filter value for claims with no CARC code assigned.
 * The backend uses the ES `missing` parameter when this empty-string value is
 * submitted as a denialCodes filter, matching claims that have no denial code.
 */
export const UNKNOWN_DENIAL_CODE_FILTER_VALUE = ''
