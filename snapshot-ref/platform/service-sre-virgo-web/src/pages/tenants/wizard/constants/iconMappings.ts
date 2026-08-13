import {
  DollarSign,
  Bot,
  Box,
  FlaskConical,
  Building2,
  Handshake,
  Shield,
  Rocket,
  Code,
  TestTube,
  GitBranch,
  Package,
  type LucideIcon,
} from "lucide-react";

/**
 * Icon mapping for product names.
 * Maps product name values from the API to their corresponding Lucide icons.
 */
export const PRODUCT_NAME_ICONS: Record<string, LucideIcon> = {
  "Revenue Recovery": DollarSign,
  "Agent Builder": Bot,
};

/**
 * Icon mapping for product types.
 * Maps product type values from the API to their corresponding Lucide icons.
 */
export const PRODUCT_TYPE_ICONS: Record<string, LucideIcon> = {
  Regular: Box,
  Lab: FlaskConical,
};

/**
 * Icon mapping for tenant types.
 * Maps tenant type enum values to their corresponding Lucide icons.
 */
export const TENANT_TYPE_ICONS: Record<string, LucideIcon> = {
  Customer: Building2,
  Partner: Handshake,
  Internal: Shield,
};

/**
 * Icon mapping for environment types.
 * Maps environment enum values to their corresponding Lucide icons.
 */
export const ENVIRONMENT_ICONS: Record<string, LucideIcon> = {
  Production: Rocket,
  Development: Code,
  Testing: TestTube,
  Staging: GitBranch,
};

/**
 * Fallback icon for unmapped values.
 */
export const FALLBACK_ICON = Package;

/**
 * Get icon for a product name with fallback.
 */
export function getProductNameIcon(name: string): LucideIcon {
  return PRODUCT_NAME_ICONS[name] || FALLBACK_ICON;
}

/**
 * Get icon for a product type with fallback.
 */
export function getProductTypeIcon(type: string): LucideIcon {
  return PRODUCT_TYPE_ICONS[type] || FALLBACK_ICON;
}

/**
 * Get icon for a tenant type with fallback.
 */
export function getTenantTypeIcon(type: string): LucideIcon {
  return TENANT_TYPE_ICONS[type] || FALLBACK_ICON;
}

/**
 * Get icon for an environment with fallback.
 */
export function getEnvironmentIcon(env: string): LucideIcon {
  return ENVIRONMENT_ICONS[env] || FALLBACK_ICON;
}
