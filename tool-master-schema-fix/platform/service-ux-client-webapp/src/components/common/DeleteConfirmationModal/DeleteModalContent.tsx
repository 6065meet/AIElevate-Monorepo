import type { ReactNode } from 'react'
import { DeleteConfirmationModalSelectors } from '@/library-common-resources/testing/selectors/webapp'
import {
  Alert,
  AlertContent,
  AlertDescription,
  AlertHeader
} from '@/service-design-system'

interface DeleteModalContentProps {
  description?: ReactNode
  warningMessage?: ReactNode
  hasError?: boolean
  errorTitle?: ReactNode
  errorMessage?: ReactNode
  suppressConfirmationInput?: boolean
  warningTestIdKey?: string
  errorAlertTestIdKey?: string
}

/**
 * Centralizes the reusable delete modal body so warning and error states stay visually consistent.
 */
export const DeleteModalContent = ({
  description,
  warningMessage,
  hasError,
  errorTitle,
  errorMessage,
  suppressConfirmationInput,
  warningTestIdKey,
  errorAlertTestIdKey
}: DeleteModalContentProps) => {
  return (
    <>
      {hasError && errorMessage ? (
        <Alert
          variant="error"
          className="mb-4"
          testIdKey={
            errorAlertTestIdKey ||
            DeleteConfirmationModalSelectors.errorAlertKey
          }
        >
          <AlertContent>
            {errorTitle && (
              <AlertHeader
                data-testid={DeleteConfirmationModalSelectors.errorTitle}
              >
                {errorTitle}
              </AlertHeader>
            )}
            <AlertDescription
              data-testid={DeleteConfirmationModalSelectors.errorDescription}
            >
              {errorMessage}
            </AlertDescription>
          </AlertContent>
        </Alert>
      ) : (
        <>
          {warningMessage &&
            (suppressConfirmationInput ? (
              <p className="mb-4">{warningMessage}</p>
            ) : (
              <Alert
                variant="warn"
                className="mb-4"
                testIdKey={warningTestIdKey}
              >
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
