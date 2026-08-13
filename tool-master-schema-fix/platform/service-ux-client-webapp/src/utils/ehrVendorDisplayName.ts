import type { I18nHelpers } from '@/src/libs/i18n/i18nHelpers'

/**
 * Vendor display names are translated via a `common.vendors.<ehr_vendor_id>`
 * key ↔ translation mapping so the UI label is decoupled from the raw vendor
 * `name` stored in the database (e.g. "athena" → "athenahealth",
 * "paragon" → "Paragon Denali"). See AI-14767.
 */
const VENDOR_NAME_TRANSLATION_BASE = 'common.vendors'

/**
 * Resolves the user-facing display name for an EHR vendor.
 *
 * Looks up the translation keyed by the normalized (trimmed + lowercased)
 * `ehr_vendor_id`; vendors without a translation entry fall back to
 * `fallbackName` (typically the raw vendor name served by the backend).
 */
export function getEhrVendorDisplayName(
  tUnsafe: I18nHelpers['tUnsafe'],
  ehrVendorId: string | undefined | null,
  fallbackName: string
): string {
  const normalizedId = ehrVendorId?.trim().toLowerCase()
  if (!normalizedId) {
    return fallbackName
  }

  return tUnsafe(
    `${VENDOR_NAME_TRANSLATION_BASE}.${normalizedId}`,
    fallbackName
  )
}
