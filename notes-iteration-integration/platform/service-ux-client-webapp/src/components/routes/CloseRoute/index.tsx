import { AlertTriangle, BadgeCheck } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { useState } from 'react'
import { CloseRouteSelectors } from '@/library-common-resources/testing/selectors/webapp'
import {
  AnimatedMorphingGradients,
  Button,
  Dialog
} from '@/service-design-system'
import { ensureCloseWindowType } from '@/src/components/routes/CloseRoute/types'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

export default observer(function LoginRoute() {
  const { t } = useTypedI18n()
  const [error] = useState(() =>
    ensureCloseWindowType(
      new URLSearchParams(window.location.search).get('error')
    )
  )
  const [errorSubcode] = useState(() =>
    ensureCloseWindowType(
      new URLSearchParams(window.location.search).get('error_subcode')
    )
  )

  const handleClose = () => {
    window.close()
  }

  return (
    <div className="w-screen h-screen">
      <AnimatedMorphingGradients applyTextStyles={false}>
        <Dialog
          className="w-[440px] text-sm p-10 border-none"
          isOpen={true}
          isDismissable={false}
          closeButton={false}
          modal={false}
        >
          <div className="flex flex-col -mt-4">
            {error ? (
              <div className="flex items-center justify-center gap-2 text-center">
                <AlertTriangle
                  data-testid={CloseRouteSelectors.errorIcon}
                  className="w-6 h-6 text-red-500"
                />
                <div className="font-medium text-lg">
                  {t(
                    `routes.config.microsoft.configureLogin.grantAccess.closeWindow.${error}`
                  )}
                </div>
                {errorSubcode && (
                  <div>
                    (
                    {t(
                      `routes.config.microsoft.configureLogin.grantAccess.closeWindow.${errorSubcode}`
                    )}
                    )
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center justify-center gap-2 text-center">
                <BadgeCheck
                  data-testid={CloseRouteSelectors.successIcon}
                  className="w-7 h-7 text-green-500"
                />
                <div className="font-bold text-lg">
                  {t(
                    'routes.config.microsoft.configureLogin.grantAccess.closeWindow.success'
                  )}
                </div>
              </div>
            )}

            <div className="pt-6 text-center">
              {t(
                'routes.config.microsoft.configureLogin.grantAccess.closeWindow.description'
              )}
            </div>

            <div className="flex justify-center mt-6">
              <Button variant="ghost" onClick={handleClose}>
                {t(
                  'routes.config.microsoft.configureLogin.grantAccess.closeWindow.button'
                )}
              </Button>
            </div>
          </div>
        </Dialog>
      </AnimatedMorphingGradients>
    </div>
  )
})
