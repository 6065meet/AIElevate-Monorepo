import { CodeBlock, Paragraph } from '@/service-design-system'

interface ErrorDetailsDialogContentProps {
  description: string
  statusHeader: string
  errorDetails: string
}

export function ErrorDetailsDialogContent({
  description,
  statusHeader,
  errorDetails
}: ErrorDetailsDialogContentProps) {
  return (
    <div className="flex flex-col gap-4">
      <Paragraph variant="caption">{description}</Paragraph>

      <CodeBlock header={statusHeader}>{errorDetails}</CodeBlock>
    </div>
  )
}
