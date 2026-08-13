import { CheckCircle2Icon, FileTextIcon } from 'lucide-react'
import { Progress } from '@/src/components/ui/progress'
import { cn } from '@/src/libs/utils'

export interface FileUploadItem {
  /** The name of the file being uploaded */
  fileName: string
  /** Upload progress as a decimal (0-1) */
  progress: number
}

export interface FileUploadProgressProps {
  /** Array of files being uploaded with their individual progress */
  files: FileUploadItem[]
  /** Accessible label for the progress bar */
  progressLabel?: string
  /** Additional className for the container */
  className?: string
}

/**
 * A reusable component that displays file upload progress for multiple files.
 * Shows all files with checkmark indicators and a single progress bar for total progress.
 */
export const FileUploadProgress = ({
  files,
  progressLabel,
  className
}: FileUploadProgressProps) => {
  // Calculate total progress as average of all files (0-1)
  const totalProgress =
    files.length > 0
      ? files.reduce((sum, file) => sum + file.progress, 0) / files.length
      : 0

  // Convert to percentage for display (0-100)
  const totalProgressPercent = totalProgress * 100

  return (
    <div className={cn('flex flex-col gap-4', className)}>
      {/* List all files with icons and checkmarks */}
      <div className="flex flex-col gap-3">
        {files.map((file, index) => (
          <div
            key={`${file.fileName}-${index}`}
            className="flex items-center gap-3"
          >
            <div className="rounded-full bg-[var(--tokens-chart-green-fill-bottom)] w-6 h-6 flex flex-col items-center justify-center">
              <FileTextIcon
                size={16}
                className="text-[var(--tokens-chart-green-line)]"
              />
            </div>
            <span className="text-[var(--tokens-nav-text-sub)] flex-1 leading-[150%]">
              {file.fileName}
            </span>
            <span
              className={cn(
                'text-[var(--tokens-button-primary-light-primary-disabled-icon)]',
                { 'text-[var(--tokens-success-base)]': file.progress >= 1 }
              )}
            >
              <CheckCircle2Icon size={20} />
            </span>
          </div>
        ))}
      </div>

      {/* Single progress bar for total progress */}
      <Progress
        value={totalProgressPercent}
        aria-label={progressLabel}
        barClassName="bg-[var(--tokens-base-bg)] border border-border"
        fillClassName="bg-[var(--tokens-chart-green-line)]"
      />
    </div>
  )
}
