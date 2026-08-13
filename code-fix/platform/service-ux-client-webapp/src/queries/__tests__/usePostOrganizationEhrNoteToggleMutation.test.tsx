import { renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import type { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import type { TestEnvironment } from '@/src/environment/createTestEnvironment'
import { createTestContext } from '@/src/test/createTestContext'
import { wrapper } from '@/src/test/TestWrapper'
import { usePostOrganizationEhrNoteToggleMutation } from '../usePostOrganizationEhrNoteToggleMutation'

describe('usePostOrganizationEhrNoteToggleMutation', () => {
  const testContext = createTestContext()
  let environment: TestEnvironment

  beforeEach(() => {
    testContext.restoreAll()

    environment = testContext.createEnvironment()

    // Set up default axios mocks for common endpoints
    environment.spies.axiosMockAdapter
      .onGet('/api/organizations')
      .reply(200, [])
    environment.spies.axiosMockAdapter
      .onGet('/api/user/profile')
      .reply(200, { id: 1, name: 'Test User' })
    environment.spies.axiosMockAdapter
      .onAny()
      .reply(404, { error: 'Not mocked' })
  })

  test('should call RestService.postOrganizationEhrNoteToggle and return response', async () => {
    const mockRequest: OrganizationDomain.OrganizationEhrNotesToggleRequest = {
      organizationId: 'org-1',
      enabled: true
    }
    const mockResponse: OrganizationDomain.OrganizationEhrNotesToggleResponse =
      {
        organizationId: 'org-1',
        notesEnabled: true
      }

    const postOrganizationEhrNoteToggleSpy =
      environment.spies.restService.spyFor('postOrganizationEhrNoteToggle')
    postOrganizationEhrNoteToggleSpy.mockResolvedValue(mockResponse)

    const { result } = renderHook(
      () => usePostOrganizationEhrNoteToggleMutation(),
      { wrapper }
    )

    const mutationResult = await result.current.mutateAsync(mockRequest)

    expect(postOrganizationEhrNoteToggleSpy).toHaveBeenCalledWith(mockRequest)
    expect(mutationResult).toEqual(mockResponse)
  })

  test('should throw and log error if RestService.postOrganizationEhrNoteToggle fails', async () => {
    const mockRequest: OrganizationDomain.OrganizationEhrNotesToggleRequest = {
      organizationId: 'org-1',
      enabled: true
    }
    const error = new Error('Network error')

    const postOrganizationEhrNoteToggleSpy =
      environment.spies.restService.spyFor('postOrganizationEhrNoteToggle')
    postOrganizationEhrNoteToggleSpy.mockRejectedValue(error)

    const { result } = renderHook(
      () => usePostOrganizationEhrNoteToggleMutation(),
      { wrapper }
    )

    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {})

    await expect(result.current.mutateAsync(mockRequest)).rejects.toThrow(
      'Network error'
    )

    expect(consoleErrorSpy).toHaveBeenCalledWith(
      'Failed to enable or disable EHR note uploads:',
      error
    )

    consoleErrorSpy.mockRestore()
  })
})
