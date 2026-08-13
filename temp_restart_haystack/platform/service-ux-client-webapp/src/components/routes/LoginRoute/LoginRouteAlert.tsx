import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'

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
      <div
        className="flex flex-col gap-2 bg-[#F5F5F5] text-[#DC2626] p-4 mb-[2.5rem]"
        role="alert"
      >
        {title && (
          <p
            className="font-bold leading-[150%]"
            data-testid={TestSelectors.pages.LoginRouteSelectors.alert.title}
          >
            {title}
          </p>
        )}
        {message && (
          <p
            className="font-medium leading-[150%]"
            data-testid={TestSelectors.pages.LoginRouteSelectors.alert.message}
          >
            {message}
          </p>
        )}
      </div>
      {footer && (
        <div data-testid={TestSelectors.pages.LoginRouteSelectors.alert.footer}>
          {footer}
        </div>
      )}
    </div>
  )
})
