import {
  DatabaseIcon,
  type LucideIcon,
  SettingsIcon,
  UserIcon,
  WrenchIcon,
  ZapIcon
} from 'lucide-react'
import { ensureValue } from '@/library-common-resources/utils/guards'
import type { OnboardingDomain } from '@/library-common-resources/validators/domains/Onboarding'
import type { OnboardingStep } from '@/src/entities/OnboardingStepEnum'

/**
 * Extended step status type that can handle both base onboarding steps and client-specific steps
 */
export type ExtendedOnboardingStepStatus =
  | OnboardingDomain.OnboardingStepStatus
  | { step: OnboardingStep; completed: boolean }

/**
 * Encapsulate onboarding step data and logic.
 * It allows having a single source of truth for onboarding step operations and display.
 */
export class OnboardingStepStatusEntity {
  private data: ExtendedOnboardingStepStatus

  constructor(data: ExtendedOnboardingStepStatus) {
    this.data = data
  }

  get isCompleted(): boolean {
    return this.data.completed
  }
  get step(): OnboardingStep {
    return ensureValue<OnboardingStep>(this.data.step)
  }

  get icon(): LucideIcon {
    const step = ensureValue<OnboardingStep>(this.data.step)
    switch (step) {
      case 'magiclink':
        return WrenchIcon
      case 'security_settings':
        return SettingsIcon
      case 'create_organization':
        return UserIcon
      case 'invite_users':
        return ZapIcon
      case 'datastore_connection':
        return DatabaseIcon
      default: {
        const _exhaustiveCheck: never = step
        return WrenchIcon // fallback
      }
    }
  }

  /**
   * Static
   */

  static createEntity(data: ExtendedOnboardingStepStatus) {
    return new OnboardingStepStatusEntity(data)
  }
}
