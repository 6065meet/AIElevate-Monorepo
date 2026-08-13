import type { z } from 'zod'
import { Schemas } from '../../../../schemas'

/**
 * Sentinel value emitted by the API for service adjustments that carry no
 * CARC code (the primary adjustment reason). Mirrors the backend ES
 * `missing`/empty-string filter target used by the ClaimFlow v2 denial-codes
 * picker. RARC codes may still be present alongside this sentinel when the
 * payer provided remark codes but omitted the primary adjustment reason.
 *
 * Canonical definition: both the middleware and the frontend should import
 * this from the common library rather than redefining it locally.
 */
export const UNKNOWN_DENIAL_CODE_SENTINEL = '(unknown)'

/**
 * A denial code aggregated across a claim's service adjustments: the bare
 * CARC/RARC code, how many adjustments referenced it, and a human-readable
 * description when one is available. The canonical shape for denial codes in
 * list/detail API responses.
 *
 * Derived from the JSON-backed generated schema (`claim.denial_code_items`)
 * rather than hand-redeclared, so the item shape has a single source of truth:
 * the index schema the ingest pipeline writes against. The three claim-family
 * indexes (claim, claim_services, claim_encounters) define this identically.
 */
export const DenialCodeItemSchema =
  Schemas.validators.claim.shape.denial_code_items
    .unwrap()
    .element.describe('DenialCodeItemSchema')

export type DenialCodeItem = z.infer<typeof DenialCodeItemSchema>
