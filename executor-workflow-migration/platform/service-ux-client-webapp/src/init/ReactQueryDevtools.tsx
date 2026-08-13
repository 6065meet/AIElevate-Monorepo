import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import type { Environment } from '../environment/createEnvironment'

export interface IReactQueryDevtoolsWrapperProps {
  environment: Environment
}

export default function ReactQueryDevtoolsWrapper(
  props: IReactQueryDevtoolsWrapperProps
) {
  const { environment } = props

  if (environment.config.PROD || !environment.config.TANSTACK_QUERY_DEV_TOOLS) {
    return null
  }

  return (
    <ReactQueryDevtools initialIsOpen={false} buttonPosition={'bottom-right'} />
  )
}
