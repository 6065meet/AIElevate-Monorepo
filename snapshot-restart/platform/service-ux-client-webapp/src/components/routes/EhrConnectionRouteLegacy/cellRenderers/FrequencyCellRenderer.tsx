import type { ICellRendererParams } from 'ag-grid-community'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import type { EhrConnectionRowDataLegacy } from '@/src/stores/EhrConnectionStoreLegacy'

/**
 * Props for the frequency cell renderer factory
 */
interface CreateFrequencyCellRendererProps {
  t: UseTypedI18n['t']
}

/**
 * Cell renderer factory for the frequency column
 */
export const createFrequencyCellRenderer = ({
  t
}: CreateFrequencyCellRendererProps) => {
  return (params: ICellRendererParams<EhrConnectionRowDataLegacy>) => {
    const org = params.data
    // Use a wrapper that calls the type-safe translation but accepts string
    // This is safe because getFormattedFrequency only uses known translation keys
    const translator = (key: string): string => {
      try {
        // The key format is validated in OrganizationEntity.getFormattedFrequency
        // It will only be 'common.labels.{frequency}' or 'common.labels.notConfigured'
        return t(key as 'common.labels.notConfigured')
      } catch {
        return key
      }
    }
    return (
      org?.getFormattedFrequency(translator) || t('common.labels.notConfigured')
    )
  }
}
