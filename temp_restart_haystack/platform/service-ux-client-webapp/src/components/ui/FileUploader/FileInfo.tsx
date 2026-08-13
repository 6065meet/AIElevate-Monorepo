import { FileIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from '@/service-design-system'
import { ContextHelp } from '../ContextHelp'
import { StandardIcon } from '../StandardIcon'

interface FileInfoProps {
  fileName: string
  fileSize?: string
  icon?: ReactNode
  onRemove?: () => void
  isRemovable?: boolean
  removeButtonAriaLabel?: string | ((fileName: string) => string)
}

export function FileInfo({
  fileName,
  fileSize,
  icon,
  onRemove,
  isRemovable = true,
  removeButtonAriaLabel = (fileName: string) => `Remove ${fileName}`
}: FileInfoProps) {
  return (
    <div className="flex items-center justify-between rounded-lg border border-[var(--tokens-base-border)] bg-card p-4 shadow-sm">
      <div className="flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-lg">
          {icon ?? (
            <span className="rounded-full w-[40px] h-[40px] flex flex-col items-center justify-center bg-[var(--tokens-chart-green-fill-bottom)] text-[var(--tokens-chart-green-line)]">
              <FileIcon size={24} />
            </span>
          )}
        </div>
        <div className="flex flex-col min-w-0">
          <ContextHelp content={fileName}>
            <span className="font-bold text-base truncate max-w-[300px] block">
              {fileName}
            </span>
          </ContextHelp>
          {fileSize && (
            <span className="text-xs font-medium text-[var(--tokens-nav-text-sub)]">
              {fileSize}
            </span>
          )}
        </div>
      </div>
      {isRemovable && onRemove && (
        <Button
          variant="ghost"
          size="icon"
          onPress={onRemove}
          className="flex rounded-full"
          aria-label={
            typeof removeButtonAriaLabel === 'function'
              ? removeButtonAriaLabel(fileName)
              : removeButtonAriaLabel
          }
          iconBefore={<StandardIcon type="close" size={20} />}
        />
      )}
    </div>
  )
}
