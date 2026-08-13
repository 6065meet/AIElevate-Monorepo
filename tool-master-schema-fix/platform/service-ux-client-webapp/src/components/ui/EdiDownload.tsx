import { useEffect } from 'react'
import type { GeneratedFileItem } from '@/src/entities/types'
import { useDebugLog } from '@/src/hooks/useDebugLog'
import { useToast } from '@/src/hooks/useToast'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { useGetClaimEdiFileQuery } from '@/src/queries/useGetClaimEdiFileQuery'

type EdiDownloadTranslationBase =
  | 'routes.claimFlow.1.downloadEdiFile'
  | 'routes.claimFlow.2.tabs.claims.downloadEdiFile'
  | 'routes.claimFlow.2.tabs.services.downloadEdiFile'

export default function EdiDownload({
  edi,
  setEdiForDownload: setClaimForEdiDownload,
  translationBase = 'routes.claimFlow.1.downloadEdiFile'
}: {
  edi: GeneratedFileItem
  setEdiForDownload: (edi: GeneratedFileItem | null) => void
  translationBase?: EdiDownloadTranslationBase
}) {
  const { t } = useTypedI18n()
  const { toast } = useToast()
  const { error: logError } = useDebugLog()
  const shouldFetchFromEndpoint = Boolean(edi.claimId)

  // Query for EDI file download
  const ediFileQuery = useGetClaimEdiFileQuery(
    { id: edi.claimId || '' },
    shouldFetchFromEndpoint
  )

  // Handle EDI file download when the query succeeds
  useEffect(() => {
    const file = shouldFetchFromEndpoint
      ? ediFileQuery.data
      : (edi.content ?? edi.x12_837)

    // 204 No Content: the claim has no EDI file to download. Inform the user
    // (rather than erroring) and clear the pending download.
    if (edi.claimId && shouldFetchFromEndpoint && file === null) {
      toast({
        title: t(`${translationBase}.empty.title` as const),
        description: t(`${translationBase}.empty.description` as const),
        variant: 'default'
      })
      setClaimForEdiDownload(null)
      return
    }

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
          title: t(`${translationBase}.success.title` as const),
          description: t(`${translationBase}.success.description` as const, {
            filename: link.download
          }),
          variant: 'success'
        })
      } catch (err) {
        toast({
          title: t(`${translationBase}.failure.title` as const),
          description: t(`${translationBase}.failure.description` as const),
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
    edi.content,
    edi.x12_837,
    edi.filename,
    ediFileQuery.data,
    translationBase,
    t,
    toast,
    logError,
    setClaimForEdiDownload
  ])

  // Show fail toast when unable to download EDI file
  useEffect(() => {
    if (edi.claimId && ediFileQuery.error) {
      toast({
        title: t(`${translationBase}.failure.title` as const),
        description: t(`${translationBase}.failure.description` as const),
        variant: 'destructive'
      })
      logError(`Failed to download EDI file: ${ediFileQuery.error}`)
      setClaimForEdiDownload(null)
    }
  }, [
    edi.claimId,
    ediFileQuery.error,
    translationBase,
    t,
    toast,
    logError,
    setClaimForEdiDownload
  ])
  // biome-ignore lint/complexity/noUselessFragments: replacing this with null may work but requires testing
  return <></>
}
