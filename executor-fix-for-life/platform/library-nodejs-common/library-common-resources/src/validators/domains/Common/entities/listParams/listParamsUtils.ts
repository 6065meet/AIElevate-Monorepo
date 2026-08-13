import type { CursorPaginationListParams, OffsetPaginationListParams } from '.'
import type { FieldsMetadata } from './types'

/**
 * Extract fieldsMetadata from params with proper type handling.
 * fieldsMetadata is dynamically added by the schema transform and exists
 * at runtime, but TypeScript cannot infer it from the union type.
 */
export function getFieldsMetadata(
  params: OffsetPaginationListParams | CursorPaginationListParams
): FieldsMetadata | undefined {
  // reason for `any`: fieldsMetadata is dynamically added by schema transform and not statically typed in the union
  return (params as any).fieldsMetadata
}
