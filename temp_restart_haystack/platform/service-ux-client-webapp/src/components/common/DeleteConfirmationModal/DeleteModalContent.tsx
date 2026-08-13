import type { ReactNode } from 'react'
import { Alert } from '@/service-design-system/components/current/alerts/Alert'

interface DeleteModalContentProps {
  description: ReactNode
  warningMessage?: ReactNode
  hasError?: boolean
  errorTitle?: ReactNode
  errorMessage?: ReactNode
  suppressConfirmationInput?: boolean
}
export const DeleteModalContent = ({
  description,
  warningMessage,
  hasError,
  errorTitle,
  errorMessage,
  suppressConfirmationInput
}: DeleteModalContentProps) => {
  return (
    <>
      {hasError && errorMessage ? (
        <Alert variant="error" className="mb-4">
          {errorTitle && <strong>{errorTitle}: </strong>}
          {errorMessage}
        </Alert>
      ) : (
        <>
          {warningMessage &&
            (suppressConfirmationInput ? (
              <p className="mb-4">{warningMessage}</p>
            ) : (
              <Alert variant="warn" className="mb-4">
                {warningMessage}
              </Alert>
            ))}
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
