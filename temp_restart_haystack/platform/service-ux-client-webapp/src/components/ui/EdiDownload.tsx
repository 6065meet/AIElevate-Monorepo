import { useEffect } from 'react'
import type { GeneratedFileItem } from '@/src/entities/types'
import { useDebugLog } from '@/src/hooks/useDebugLog'
import { useToast } from '@/src/hooks/useToast'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { useGetClaimEdiFileQuery } from '@/src/queries/useGetClaimEdiFileQuery'

export default function EdiDownload({
  edi,
  setEdiForDownload: setClaimForEdiDownload
}: {
  edi: GeneratedFileItem
  setEdiForDownload: (edi: GeneratedFileItem | null) => void
}) {
  const { t } = useTypedI18n()
  const { toast } = useToast()
  const { error: logError } = useDebugLog()

  // Query for EDI file download
  const ediFileQuery = useGetClaimEdiFileQuery(
    { id: edi.claimId || '' },
    !edi.x12_837
  )

  // Handle EDI file download when the query succeeds
  useEffect(() => {
    const file = edi.x12_837 || ediFileQuery.data

    if (edi.claimId && file) {
      try {
        // Download the File object directly
        const link = document.createElement('a')
        link.href = URL.createObjectURL(new Blob([file]))
        link.download = edi.filename
        document.body.appendChild(link)
        link.click()
        document.body.removeChild(link)
        URL.revokeObjectURL(link.href)

        toast({
          title: t('routes.claimFlow.1.downloadEdiFile.success.title'),
          description: t(
            'routes.claimFlow.1.downloadEdiFile.success.description',
            { filename: link.download }
          ),
          variant: 'success'
        })
      } catch (err) {
        toast({
          title: t('routes.claimFlow.1.downloadEdiFile.failure.title'),
          description: t(
            'routes.claimFlow.1.downloadEdiFile.failure.description'
          ),
          variant: 'destructive'
        })
        logError(
          `Failed to download EDI file: ${err instanceof Error ? err.message : String(err)}`
        )
      }
      setClaimForEdiDownload(null)
    }
  }, [
    edi.claimId,
    edi.x12_837,
    edi.filename,
    ediFileQuery.data,
    t,
    toast,
    logError,
    setClaimForEdiDownload
  ])

  // Show fail toast when unable to download EDI file
  useEffect(() => {
    if (edi.claimId && ediFileQuery.error) {
      toast({
        title: t('routes.claimFlow.1.downloadEdiFile.failure.title'),
        description: t(
          'routes.claimFlow.1.downloadEdiFile.failure.description'
        ),
        variant: 'destructive'
      })
      logError(`Failed to download EDI file: ${ediFileQuery.error}`)
    }
  }, [edi.claimId, ediFileQuery.error, toast, logError])
  // biome-ignore lint/complexity/noUselessFragments: replacing this with null may work but requires testing
  return <></>
}
