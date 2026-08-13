import type { CursorPaginationListParams, OffsetPaginationListParams } from '.'
import type { FieldsMetadata } from './types'

/**
 * Extract fieldsMetadata from params with proper type handling.
 */
export function getFieldsMetadata(
  params: OffsetPaginationListParams | CursorPaginationListParams
): FieldsMetadata | undefined {
  return params.fieldsMetadata
}
