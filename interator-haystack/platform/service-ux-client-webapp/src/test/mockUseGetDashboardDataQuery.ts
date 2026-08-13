vi.mock('@/src/queries/useGetDashboardDataQuery', () => ({
  useGetDashboardDataQuery: vi.fn(() => {
    return {
      data: {
        deniedClaims: 10,
        deniedClaimsFixed: 5,
        deniedClaimsResubmitted: 3
      },
      isLoading: false,
      error: null
    }
  })
}))
