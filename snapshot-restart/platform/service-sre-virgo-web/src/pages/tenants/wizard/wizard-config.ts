/**
 * Wizard step configuration and metadata.
 * Defines step labels, titles, descriptions for all 9 steps.
 */

export interface WizardStepConfig {
  number: number;
  label: string;
  title: string;
  description: string;
}

export const WIZARD_STEPS: WizardStepConfig[] = [
  {
    number: 1,
    label: "Product",
    title: "Select Product",
    description: "Choose the product for this tenant",
  },
  {
    number: 2,
    label: "Product Type",
    title: "Select Product Type",
    description: "Choose whether this is a regular or lab instance",
  },
  {
    number: 3,
    label: "Tenant Type",
    title: "Select Tenant Type",
    description: "Specify the tenant classification",
  },
  {
    number: 4,
    label: "Environment",
    title: "Select Environment",
    description: "Choose the deployment environment",
  },
  {
    number: 5,
    label: "Enterprise",
    title: "Enterprise & Contact",
    description: "Select the enterprise and primary contact",
  },
  {
    number: 6,
    label: "Platform",
    title: "Platform Details",
    description: "Configure platform name, identifier, and hosting",
  },
  {
    number: 7,
    label: "DNS",
    title: "DNS Configuration",
    description: "Set up the DNS prefix for this tenant",
  },
  {
    number: 8,
    label: "License",
    title: "License Setup",
    description: "Configure license volume and dates",
  },
  {
    number: 9,
    label: "Review",
    title: "Review & Submit",
    description: "Review all details before creating the tenant",
  },
];

export const TOTAL_STEPS = 9;

/**
 * Get configuration for a specific step
 * @param stepNumber - Step number (1-9)
 * @returns Step configuration object
 */
export function getStepConfig(stepNumber: number): WizardStepConfig {
  const config = WIZARD_STEPS.find((step) => step.number === stepNumber);
  if (!config) {
    throw new Error(`Invalid step number: ${stepNumber}`);
  }
  return config;
}
