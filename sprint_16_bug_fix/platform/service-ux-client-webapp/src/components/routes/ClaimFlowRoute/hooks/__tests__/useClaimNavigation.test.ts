import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ClaimSummaryEntity } from '@/src/entities/ClaimSummaryEntity'
import { useClaimNavigation } from '../useClaimNavigation'

function createMockStore(pageSize = 5, currentPage = 1) {
  return {
    pageSize,
    currentPage,
    handleNextOrBackClick: vi.fn()
  }
}

describe('useClaimNavigation', () => {
  let claimFlowStore: any
  let claimsData: any
  let onViewDetails: any
  let claims: ClaimSummaryEntity[]

  beforeEach(() => {
    claimFlowStore = createMockStore(3, 1)
    claims = [
      { id: '1' } as ClaimSummaryEntity,
      { id: '2' } as ClaimSummaryEntity,
      { id: '3' } as ClaimSummaryEntity
    ]
    claimsData = { totalCount: 3 }
    onViewDetails = vi.fn()
  })

  it('should return false for canCycleClaim if no claims', () => {
    const { result } = renderHook(() =>
      useClaimNavigation({ claimFlowStore, claimsData, onViewDetails })
    )
    expect(
      result.current.canCycleClaim({
        claims: [],
        selectedClaim: claims[0],
        direction: 1
      })
    ).toBe(false)
  })

  it('should return false for canCycleClaim if selectedClaim is null', () => {
    const { result } = renderHook(() =>
      useClaimNavigation({ claimFlowStore, claimsData, onViewDetails })
    )
    expect(
      result.current.canCycleClaim({
        claims,
        selectedClaim: null,
        direction: 1
      })
    ).toBe(false)
  })

  it('should return false for canCycleClaim if selectedClaim not in claims', () => {
    const { result } = renderHook(() =>
      useClaimNavigation({ claimFlowStore, claimsData, onViewDetails })
    )
    expect(
      result.current.canCycleClaim({
        claims,
        selectedClaim: { id: 'notfound' } as ClaimSummaryEntity,
        direction: 1
      })
    ).toBe(false)
  })

  it('should return true for canCycleClaim if multiple claims', () => {
    const { result } = renderHook(() =>
      useClaimNavigation({ claimFlowStore, claimsData, onViewDetails })
    )
    expect(
      result.current.canCycleClaim({
        claims,
        selectedClaim: claims[0],
        direction: 1
      })
    ).toBe(true)
  })

  it('should call onViewDetails with next claim', () => {
    const { result } = renderHook(() =>
      useClaimNavigation({ claimFlowStore, claimsData, onViewDetails })
    )
    act(() => {
      result.current.handleCycleClaim({
        claims,
        selectedClaim: claims[0],
        direction: 1
      })
    })
    expect(onViewDetails).toHaveBeenCalledWith(claims[1])
  })

  it('should call onViewDetails with previous claim', () => {
    const { result } = renderHook(() =>
      useClaimNavigation({ claimFlowStore, claimsData, onViewDetails })
    )
    act(() => {
      result.current.handleCycleClaim({
        claims,
        selectedClaim: claims[1],
        direction: -1
      })
    })
    expect(onViewDetails).toHaveBeenCalledWith(claims[0])
  })

  it('should wrap to first claim if next from last', () => {
    const { result } = renderHook(() =>
      useClaimNavigation({ claimFlowStore, claimsData, onViewDetails })
    )
    act(() => {
      result.current.handleCycleClaim({
        claims,
        selectedClaim: claims[2],
        direction: 1
      })
    })
    expect(claimFlowStore.handleNextOrBackClick).not.toHaveBeenCalled()
    expect(onViewDetails).toHaveBeenCalledWith(claims[0])
  })

  it('should wrap to last claim if prev from first', () => {
    const { result } = renderHook(() =>
      useClaimNavigation({ claimFlowStore, claimsData, onViewDetails })
    )
    act(() => {
      result.current.handleCycleClaim({
        claims,
        selectedClaim: claims[0],
        direction: -1
      })
    })
    expect(claimFlowStore.handleNextOrBackClick).not.toHaveBeenCalled()
    expect(onViewDetails).toHaveBeenCalledWith(claims[2])
  })

  it('should go to next page if next from last and multiple pages', () => {
    claimFlowStore = createMockStore(2, 1)
    claimsData = { totalCount: 4 }
    claims = [
      { id: '1' } as ClaimSummaryEntity,
      { id: '2' } as ClaimSummaryEntity
    ]
    const { result } = renderHook(() =>
      useClaimNavigation({ claimFlowStore, claimsData, onViewDetails })
    )
    act(() => {
      result.current.handleCycleClaim({
        claims,
        selectedClaim: claims[1],
        direction: 1
      })
    })
    expect(claimFlowStore.handleNextOrBackClick).toHaveBeenCalledWith(
      2,
      claimsData
    )
  })

  it('should go to previous page if prev from first and multiple pages', () => {
    claimFlowStore = createMockStore(2, 2)
    claimsData = { totalCount: 4 }
    claims = [
      { id: '3' } as ClaimSummaryEntity,
      { id: '4' } as ClaimSummaryEntity
    ]
    const { result } = renderHook(() =>
      useClaimNavigation({ claimFlowStore, claimsData, onViewDetails })
    )
    act(() => {
      result.current.handleCycleClaim({
        claims,
        selectedClaim: claims[0],
        direction: -1
      })
    })
    expect(claimFlowStore.handleNextOrBackClick).toHaveBeenCalledWith(
      1,
      claimsData
    )
  })
})
