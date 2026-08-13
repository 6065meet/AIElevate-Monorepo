import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'
import {
  Alert,
  AlertContent,
  AlertDescription,
  AlertHeader
} from '@/service-design-system'

export interface LoginRouteAlertProps {
  title?: React.ReactNode
  message?: React.ReactNode
  footer?: React.ReactNode
}

/**
 * Reusable alert panel for the login route, with optional title,
 * message, and footer actions.
 */
export default observer(function LoginRouteAlert({
  title,
  message,
  footer
}: LoginRouteAlertProps) {
  return (
    <div data-testid={TestSelectors.pages.LoginRouteSelectors.alert.container}>
      <Alert variant="error" className="mb-[2.5rem]">
        <AlertContent>
          {title && (
            <AlertHeader
              className="leading-[150%]"
              data-testid={TestSelectors.pages.LoginRouteSelectors.alert.title}
            >
              {title}
            </AlertHeader>
          )}
          {message && (
            <AlertDescription
              className="font-medium leading-[150%]"
              data-testid={
                TestSelectors.pages.LoginRouteSelectors.alert.message
              }
            >
              {message}
            </AlertDescription>
          )}
        </AlertContent>
      </Alert>
      {footer && (
        <div data-testid={TestSelectors.pages.LoginRouteSelectors.alert.footer}>
          {footer}
        </div>
      )}
    </div>
  )
})
