import { describe, expect, it } from 'vitest'
import { getLoaderNotFoundState } from './loaderNotFound'

const copy = {
  title: 'Claim not found',
  description: 'The claim you requested could not be found.',
  buttonText: 'Back to claims',
  documentTitle: 'Revenue Recovery - Claim not found'
}

describe('getLoaderNotFoundState', () => {
  it('builds not-found page options and loader props from localized copy', () => {
    const state = getLoaderNotFoundState({
      copy,
      buttonBehavior: 'back'
    })

    expect(state.notFoundPageOptions).toMatchObject({
      title: 'Claim not found',
      description: 'The claim you requested could not be found.',
      buttonText: 'Back to claims',
      buttonBehavior: 'back',
      documentTitle: 'Revenue Recovery - Claim not found'
    })
    expect(state.loaderProps).toMatchObject({
      ignore404: true,
      notFoundPageOptions: {
        title: 'Claim not found',
        description: 'The claim you requested could not be found.',
        buttonText: 'Back to claims',
        buttonBehavior: 'back',
        documentTitle: 'Revenue Recovery - Claim not found'
      }
    })
  })

  it('preserves rethrow behavior when requested', () => {
    const state = getLoaderNotFoundState({
      copy,
      buttonBehavior: 'back',
      ignore404ShouldRethrowError: true
    })

    expect(state.loaderProps.ignore404ShouldRethrowError).toBe(true)
  })
})
