/**
 * Services data management utility
 */

import servicesData from "../services.json" with { type: "json" };

export class ServicesManager {
  /**
   * Get all available services
   */
  static getServices(): string[] {
    return servicesData;
  }

  /**
   * Check if a service exists
   */
  static isValidService(service: string): boolean {
    return servicesData.includes(service);
  }

  /**
   * Get services formatted for Slack dropdown options
   */
  static getServicesForSlack(): Array<{ text: string; value: string }> {
    return servicesData.map((service) => ({
      text: service,
      value: service,
    }));
  }
}
