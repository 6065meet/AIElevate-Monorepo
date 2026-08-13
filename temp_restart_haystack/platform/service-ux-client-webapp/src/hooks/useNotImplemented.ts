import { useToast } from '@/src/hooks/useToast'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

type NotImplementedParams = {
  message?: string
  title?: string
  feature: string
}

/**
 * Hook that provides a function to handle not implemented features.
 * Shows a toast warning to the user about features that are not yet implemented.
 */
export function useNotImplemented() {
  const { toast } = useToast()
  const { t } = useTypedI18n()

  const handleNotImplemented = ({
    title,
    feature,
    message
  }: NotImplementedParams) => {
    console.warn('Not implemented feature:', feature)
    const toastTitle = title || t('common.notImplemented.title', { feature })
    const toastDescription =
      message || t('common.notImplemented.description', { feature })

    toast({
      title: toastTitle,
      description: toastDescription,
      variant: 'destructive',
      testIdKey: 'not-implemented'
    })
  }

  return { handleNotImplemented }
}
