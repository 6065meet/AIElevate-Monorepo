import { FileIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { ClaimFlowRouteSelectors } from '@/library-common-resources/testing/selectors/webapp'
import { Button } from '@/service-design-system'
import type { ClaimEntity } from '@/src/entities/ClaimEntity'
import type { FileItem, GeneratedFileItem } from '@/src/entities/types'
import { isInternalFileItem } from '@/src/entities/types'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import EdiDownload from '../../ui/EdiDownload'
import { StandardIcon } from '../../ui/StandardIcon'

interface ClaimDetailsFilesProps {
  claimEntity: ClaimEntity
}

export default function ClaimDetailsFiles({
  claimEntity
}: ClaimDetailsFilesProps) {
  const { t } = useTypedI18n()
  const scrollContainerRef = useRef<HTMLDivElement>(null)

  const [ediForDownload, setEdiForDownload] =
    useState<GeneratedFileItem | null>(null)

  // Reset scroll position when cycling claims
  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current?.scrollTo({ top: 0 })
    }
  }, [claimEntity.id])

  const files: FileItem[] = claimEntity.filesArray

  const getFileTypeDescription = (fileType: string) => {
    switch (fileType) {
      case 'EDI':
        return t('routes.claimFlow.1.claim.files.types.EDI')
      case 'ERA':
        return t('routes.claimFlow.1.claim.files.types.ERA')
      case 'PDF':
        return t('routes.claimFlow.1.claim.files.types.PDF')
      case 'XML':
        return t('routes.claimFlow.1.claim.files.types.XML')
      case 'CSV':
        return t('routes.claimFlow.1.claim.files.types.CSV')
      default:
        return t('common.labels.unknown')
    }
  }

  const handleDownloadFile = (file: FileItem | GeneratedFileItem) => {
    if (isInternalFileItem(file)) {
      setEdiForDownload(file)
      return
    }

    const fileBody = file.content

    if (fileBody) {
      const link = document.createElement('a')
      link.href = URL.createObjectURL(new Blob([fileBody]))
      link.download = file.filename
      link.target = '_blank'
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(link.href)
      return
    }

    if (!file.url) {
      return
    }

    const link = document.createElement('a')
    link.href = file.url
    link.download = file.filename
    link.target = '_blank'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  const ediDownload = ediForDownload ? (
    <EdiDownload edi={ediForDownload} setEdiForDownload={setEdiForDownload} />
  ) : null

  const fileListRow = (file: FileItem, index: number, onClick: () => void) => (
    <div
      key={`${file.filename}-${index}`}
      className="border border-gray-200 dark:border-gray-600 rounded-lg p-4 hover:shadow-md dark:hover:border-gray-500 transition"
      data-testid={ClaimFlowRouteSelectors.fileListItem}
      data-testid-key={`${file.type}-${index}`}
    >
      <div className="flex items-start justify-between">
        <div className="flex items-start space-x-3 flex-1">
          <div
            className="flex-shrink-0 text-secondary"
            data-testid={ClaimFlowRouteSelectors.fileIcon}
            data-testid-key={`${file.type}-${index}`}
          >
            <FileIcon size={24} />
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center space-x-2 mb-1">
              <h4
                className="text-sm font-semibold truncate"
                data-testid={ClaimFlowRouteSelectors.fileName}
                data-testid-key={`${file.type}-${index}`}
              >
                {file.filename}
              </h4>
              <span
                className="inline-flex items-center px-2 py-1 rounded-full text-xs font-bold bg-secondary/20 text-secondary"
                data-testid={ClaimFlowRouteSelectors.fileTypeBadge}
                data-testid-key={file.type}
              >
                {file.type}
              </span>
            </div>

            <p
              className="text-sm opacity-80 mb-2"
              data-testid={ClaimFlowRouteSelectors.fileDescription}
              data-testid-key={`${file.type}-${index}`}
            >
              {getFileTypeDescription(file.type)}
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2 ml-4">
          <div
            data-testid={ClaimFlowRouteSelectors.fileDownloadButton}
            data-testid-key={`${file.type}-${index}`}
          >
            <Button
              variant="outline"
              size="sm"
              onClick={onClick}
              iconBefore={<StandardIcon type="download" />}
            >
              {t('common.labels.download')}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )

  if (files.length === 0) {
    return (
      <div className="h-full overflow-y-auto p-6 pt-3" ref={scrollContainerRef}>
        <div
          className="flex flex-col items-center justify-center h-64 text-center"
          data-testid={ClaimFlowRouteSelectors.filesEmptyState}
          data-testid-key="empty"
        >
          <FileIcon size={48} className="text-gray-400 mb-4" />
          <h3 className="text-lg font-semibold text-token-base-text-50 mb-2">
            {t('routes.claimFlow.1.claim.files.noFiles.title')}
          </h3>
          <p className="text-token-base-text-50">
            {t('routes.claimFlow.1.claim.files.noFiles.description')}
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="h-full overflow-y-auto px-6" ref={scrollContainerRef}>
      <div className="space-y-4">
        <div className="grid gap-4">
          {files.map((file: FileItem, index: number) =>
            fileListRow(file, index, () => handleDownloadFile(file))
          )}
          {ediDownload}
        </div>
      </div>
    </div>
  )
}
