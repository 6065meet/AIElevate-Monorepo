/**
 * Shared column name constants for tests
 * This file centralizes column name constants to ensure type safety and consistency across tests
 */

import type { ClaimSummaryEntity } from '../../entities/ClaimSummaryEntity'
import type { AccountsRowData } from '../../stores/AccountsStore'

// Type-safe column name definitions
type ClaimSummaryColumnName = keyof ClaimSummaryEntity
type AccountsColumnName = keyof AccountsRowData

/**
 * Column name constants for ClaimSummaryEntity tests
 * Use these constants instead of hardcoded strings to ensure type safety
 */
export const CLAIM_SUMMARY_COLUMNS = {
  POTENTIAL_AMOUNT: 'potentialAmount' as const,
  ID: 'id' as const,
  PATIENT_NAME: 'patientName' as const,
  PATIENT_ID: 'patientId' as const,
  PAYER: 'payer' as const,
  LAST_UPDATED: 'lastUpdated' as const,
  CLAIM_STATUS: 'claimStatus' as const,
  ACTIONS: 'actions' as const
} satisfies Record<string, ClaimSummaryColumnName>

/**
 * Column name constants for AccountsRowData tests
 * Use these constants instead of hardcoded strings to ensure type safety
 */
export const ACCOUNTS_COLUMNS = {
  EMAIL: 'email' as const,
  ROLE: 'role' as const,
  LAST_SIGN_IN: 'lastSignIn' as const,
  AUTH_TYPE: 'authType' as const,
  STATUS: 'status' as const,
  ACTIONS: 'actions' as const
} satisfies Record<string, AccountsColumnName>

/**
 * Helper function to get all claim summary column names as an array
 */
export const getAllClaimSummaryColumns = (): ClaimSummaryColumnName[] => {
  return Object.values(CLAIM_SUMMARY_COLUMNS)
}

/**
 * Helper function to get all accounts column names as an array
 */
export const getAllAccountsColumns = (): AccountsColumnName[] => {
  return Object.values(ACCOUNTS_COLUMNS)
}

/**
 * Helper function to get hideable claim summary columns (excludes claimId and actions)
 */
export const getHideableClaimSummaryColumns = (): ClaimSummaryColumnName[] => {
  return Object.values(CLAIM_SUMMARY_COLUMNS).filter(
    col =>
      col !== CLAIM_SUMMARY_COLUMNS.ID && col !== CLAIM_SUMMARY_COLUMNS.ACTIONS
  )
}

/**
 * Helper function to get hideable accounts columns (excludes email and actions)
 */
export const getHideableAccountsColumns = (): AccountsColumnName[] => {
  return Object.values(ACCOUNTS_COLUMNS).filter(
    col => col !== ACCOUNTS_COLUMNS.EMAIL && col !== ACCOUNTS_COLUMNS.ACTIONS
  )
}

export const SORT_ORDERS = {
  ASC: 'asc' as const,
  DESC: 'desc' as const
} satisfies Record<string, 'asc' | 'desc'>
