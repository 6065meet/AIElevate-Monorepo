import type {
  NotFoundPageButtonBehavior,
  NotFoundPageOptions
} from '@/src/errors/EmbeddedNotFoundError'

export interface LoaderNotFoundCopy {
  title: string
  description: string
  buttonText: string
  documentTitle: string
}

interface GetLoaderNotFoundStateParams {
  copy: LoaderNotFoundCopy
  buttonBehavior: NotFoundPageButtonBehavior
  ignore404ShouldRethrowError?: boolean
}

interface LoaderNotFoundState {
  notFoundPageOptions: NotFoundPageOptions
  loaderProps: {
    ignore404: true
    notFoundPageOptions: NotFoundPageOptions
    ignore404ShouldRethrowError?: boolean
  }
}

export function getLoaderNotFoundState({
  copy,
  buttonBehavior,
  ignore404ShouldRethrowError = false
}: GetLoaderNotFoundStateParams): LoaderNotFoundState {
  const notFoundPageOptions: NotFoundPageOptions = {
    title: copy.title,
    description: copy.description,
    buttonText: copy.buttonText,
    buttonBehavior,
    documentTitle: copy.documentTitle
  }

  return {
    notFoundPageOptions,
    loaderProps: {
      ignore404: true,
      notFoundPageOptions,
      ignore404ShouldRethrowError: ignore404ShouldRethrowError || undefined
    }
  }
}
