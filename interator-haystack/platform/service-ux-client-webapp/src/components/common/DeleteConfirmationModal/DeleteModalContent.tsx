import type { ReactNode } from 'react'
import { Alert } from '@/service-design-system/components/current/alerts/Alert'

interface DeleteModalContentProps {
  description: ReactNode
  warningMessage?: ReactNode
  hasError?: boolean
  errorMessage?: ReactNode
}
export const DeleteModalContent = ({
  description,
  warningMessage,
  hasError,
  errorMessage
}: DeleteModalContentProps) => {
  return (
    <>
      {hasError && errorMessage ? (
        <Alert variant="error" className="mb-4">
          {errorMessage}
        </Alert>
      ) : (
        <>
          {warningMessage && (
            <Alert variant="warn" className="mb-4">
              {warningMessage}
            </Alert>
          )}
          {description && (
            <Alert variant="default" className="mb-4">
              {description}
            </Alert>
          )}
        </>
      )}
    </>
  )
}
