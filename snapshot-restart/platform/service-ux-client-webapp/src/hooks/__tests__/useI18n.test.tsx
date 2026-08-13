import { render, screen } from '@testing-library/react'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { TestWrapper } from '@/src/test/TestWrapper'

function TestTranslation() {
  const i18n = useTypedI18n()

  return <div>{i18n.t('routes.root.title')}</div>
}

function TestTranslationWithInterpolation() {
  const i18n = useTypedI18n()

  return (
    <div>
      {i18n.t('routes.onboarding.stepNumberDisplay', {
        number: 1
      })}
    </div>
  )
}

describe('useTypedI18n', () => {
  it('should display a translated text', () => {
    render(
      <TestWrapper>
        <TestTranslation />
      </TestWrapper>
    )

    expect(screen.getByText('Dashboard')).toBeInTheDocument()
  })

  it('should display a translated text with interpolations', () => {
    render(
      <TestWrapper>
        <TestTranslationWithInterpolation />
      </TestWrapper>
    )

    expect(screen.getByText('Step 1')).toBeInTheDocument()
  })
})
