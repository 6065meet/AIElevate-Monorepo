/**
 * Per-vendor connection requirements now live in the shared library so the front-end and the
 * service API use the exact same lookup (keyed by `ehr_vendor_id`). This module re-exports the
 * shared helper to keep existing import paths stable.
 *
 * @see library-common-resources/src/validators/domains/EHRVendor/requirements.ts
 */
export type { RequiredConnectionType } from '@/library-common-resources/validators/domains/EHRVendor'
export {
  EHR_VENDOR_REQUIRED_CONNECTION_TYPES,
  EHR_VENDORS_UNSUPPORTED_FOR_AI_NOTE_WORKFLOWS,
  getRequiredConnectionTypes,
  vendorRequiresApiConnection,
  vendorRequiresDatabase,
  vendorRequiresFileShare,
  vendorSupportsAiNoteWorkflows
} from '@/library-common-resources/validators/domains/EHRVendor'
