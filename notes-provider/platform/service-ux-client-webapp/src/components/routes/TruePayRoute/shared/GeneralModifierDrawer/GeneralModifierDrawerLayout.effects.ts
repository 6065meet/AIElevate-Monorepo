import { useEffect } from 'react'
import type { NewContractModifierEntity } from '@/src/entities/NewContractModifierEntity'

/**
 * Effect to reset the modifier entity when component mounts
 */
export function useResetEntityOnMount(
  modifierEntity: NewContractModifierEntity
): void {
  useEffect(() => {
    modifierEntity.reset()
  }, [modifierEntity])
}

/**
 * Effect to mark component as unmounted for cleanup
 */
export function useComponentMountedRef(
  isMountedRef: React.MutableRefObject<boolean>
): void {
  useEffect(() => {
    return () => {
      isMountedRef.current = false
    }
  }, [isMountedRef])
}

/**
 * Effect to update entity's payerId when contract details load
 * Handles race condition where contract details might load after entity initialization
 */
export function useSyncPayerId(
  payerId: string,
  modifierEntity: NewContractModifierEntity
): void {
  useEffect(() => {
    if (payerId && modifierEntity.payerId !== payerId) {
      modifierEntity.setPayerId(payerId)
    }
  }, [payerId, modifierEntity])
}
