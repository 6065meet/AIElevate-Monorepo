import type { ButtonProps, StandardRangeId } from '@/service-design-system'
import type { DashboardWidgetStore } from './DashboardStore'

// Dashboard route definitions
export enum DashboardRouteEnum {
  HOME
}

export enum DashboardAreaEnum {
  WELCOME,
  OVERVIEW,
  PERFORMANCE
}

// Dashboard structure interfaces
export interface DashboardArea {
  area: DashboardAreaEnum
  widgets?: DashboardWidgetStore[]
}

export interface DashboardWidgetConfig {
  widget: DashboardWidgetStore
  area: DashboardAreaEnum
  displayOrder: number
  visible: boolean
  routes?: DashboardRouteEnum[] // undefined means widget is available for all routes
  printOnly?: boolean // true means widget only appears in print view, not on dashboard
  dashboardOnly?: boolean // true means widget only appears on dashboard, not in print view
}

export interface DashboardLocalState {
  dateRange: {
    start: string
    end: string
  }
  standardDateRangeId: StandardRangeId | null
}

// Action and interaction types
export type DashboardAction = {
  key: string
  label: string
  iconBeforeType?: React.ElementType
  iconAfterType?: React.ElementType
  href?: string
  isExternal?: boolean
  variant: ButtonProps['variant']
  subVariant: ButtonProps['subVariant']
  testidKey: string
  onClick?: () => void
}

// Data breakdown types
export type DashboardBreakdownItem = {
  key: string
  label: string
  value: number
  unit: string
  valueFormatted: string
}

export type DashboardGroupedBreakdown = {
  items: Array<DashboardBreakdownItem>
  groupLabel?: string
  groupValue?: number
  groupUnit?: string
  groupFormattedValue?: string
}

export type DashboardButtonAction =
  | 'add_an_ehr_connection'
  | 'go_to_claim'
  | 'view_claims'
  | 'view_services'
