import {
  type DashboardArea,
  DashboardAreaEnum
} from './DashboardInterfacesAndEnums'

/* all possible areas */
export const AREAS: Record<string, DashboardArea> = {
  WELCOME: {
    area: DashboardAreaEnum.WELCOME
  },
  OVERVIEW: {
    area: DashboardAreaEnum.OVERVIEW
  },
  PERFORMANCE: {
    area: DashboardAreaEnum.PERFORMANCE
  }
} as const
export const LOCAL_STORAGE_KEY = 'dashboardStore'
export const URL_PARAM_KEY = LOCAL_STORAGE_KEY
