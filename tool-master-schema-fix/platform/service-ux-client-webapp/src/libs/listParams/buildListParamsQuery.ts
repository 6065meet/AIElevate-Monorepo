import {
  type BuildListParamsQueryConfig,
  buildListParamsQuery as buildListParamsQueryBase
} from '@/library-common-resources/validators/domains/Common/entities/listParams'
import { baseConfig } from '@/src/environment/config'

/**
 * App-side wrapper around the shared list-params query builder.
 *
 * It injects `debug=true` whenever the DEBUG runtime toggle is enabled
 * (`DEBUG=true` env var or `localStorage.DEBUG === 'true'`, resolved by
 * {@link baseConfig}). With debug on, non-production backends return
 * `metadata.debug` — including any rows dropped by post-fetch validation
 * (`filteredOut`) and the executed Elasticsearch query — which is the fastest
 * way to diagnose pagination / endless-"Loading..." issues caused by
 * server-side filtering.
 *
 * An explicit `debug` on the passed config always takes precedence, so callers
 * can still force it on or off per request.
 *
 * All grid stores reach this via `BaseDataGridStore.buildListParamsQuery`; the
 * V2 list rest services import it directly. Both go through here, so the toggle
 * applies to every list-params call.
 */
export function buildListParamsQuery<
  TFilterKey extends string = string,
  TSortableField extends string = string
>(
  config: BuildListParamsQueryConfig<TFilterKey, TSortableField>
): URLSearchParams {
  return buildListParamsQueryBase({
    ...config,
    debug: config.debug ?? baseConfig.DEBUG
  })
}
