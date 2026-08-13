import type { ClaimDomain } from '@/library-common-resources/validators/domains/Claim'

/**
 * Encapsulates claim filter options response data and logic.
 * It allows having a single source of truth for filter options operations and display.
 */
export class ClaimFilterOptionsEntity {
  private data: ClaimDomain.ClaimFilterOptionsResponse

  constructor(data: ClaimDomain.ClaimFilterOptionsResponse) {
    this.data = data
  }

  /**
   * Gets the field that was searched for filter options
   */
  get field(): ClaimDomain.ClaimFilterFieldEnum {
    return this.data.field
  }

  /**
   * Gets the array of filter options returned from the search
   */
  get options(): string[] {
    return this.data.options
  }

  /**
   * Gets the number of available options
   */
  get optionsCount(): number {
    return this.data.options.length
  }

  /**
   * Checks if there are any options available
   */
  get hasOptions(): boolean {
    return this.data.options.length > 0
  }

  /**
   * Gets options as a formatted list for display purposes
   */
  get displayOptions(): Array<{ label: string; value: string }> {
    return this.data.options.map(option => ({
      label: option,
      value: option
    }))
  }

  /**
   * Static factory method to create entity instances
   */
  static createEntity(
    data: ClaimDomain.ClaimFilterOptionsResponse
  ): ClaimFilterOptionsEntity {
    return new ClaimFilterOptionsEntity(data)
  }
}
