import { QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import ContextStores from '@/src/contexts/ContextStores'
import { createTestContext } from '@/src/test/createTestContext'
import MagicLinkEmailInputForm from './MagicLinkEmailInputForm'

describe('MagicLinkEmailInputForm', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
  })

  it('shows a dedicated message when the first user must match the admin email', async () => {
    const stores = testContext.createStores()
    const postMagicLinkEmailSpy =
      stores.rootStore.environment.spies.restService.spyFor(
        'postMagicLinkEmail'
      )

    postMagicLinkEmailSpy.mockResolvedValue({
      success: false,
      message: 'first_user_admin_email_mismatch'
    })

    render(
      <ContextStores.Provider value={stores.rootStore}>
        <QueryClientProvider client={stores.rootStore.environment.queryClient}>
          <MagicLinkEmailInputForm onBack={() => {}} />
        </QueryClientProvider>
      </ContextStores.Provider>
    )

    fireEvent.change(screen.getByLabelText('Email'), {
      target: { value: 'user@example.com' }
    })

    fireEvent.click(screen.getByRole('button', { name: 'Continue with Email' }))

    await waitFor(() => {
      expect(postMagicLinkEmailSpy).toHaveBeenCalledWith({
        email: 'user@example.com'
      })
    })

    expect(
      await screen.findByText(
        "Please use the user's admin email address defined during onboarding configuration to connect to the product."
      )
    ).toBeInTheDocument()
  })
})
