export type StatusVariant = "active" | "warning" | "error" | "inactive" | "info";

/**
 * Maps status strings to semantic color variants
 */
export function getStatusVariant(status: string): StatusVariant {
  const normalized = status.toLowerCase().trim();

  // BTG request statuses
  if (normalized === "pending") return "warning";
  if (normalized === "approved") return "info";
  if (normalized === "declined") return "error";
  if (normalized === "closed" || normalized === "auto_expired") return "inactive";

  // Active / Good states -> green
  if (normalized === "active" || normalized === "good") {
    return "active";
  }

  // Warning / Trial / Requested / Under Construction / Under Maintenance -> amber
  if (
    normalized === "warning" ||
    normalized === "trial" ||
    normalized === "requested" ||
    normalized === "under construction" ||
    normalized === "under maintenance"
  ) {
    return "warning";
  }

  // Error / Suspended / Expired / Deleted / Failed -> red
  if (
    normalized === "error" ||
    normalized === "suspended" ||
    normalized === "expired" ||
    normalized === "deleted" ||
    normalized === "failed"
  ) {
    return "error";
  }

  // Inactive / Disabled -> gray
  if (normalized === "inactive" || normalized === "disabled") {
    return "inactive";
  }

  // Default fallback
  return "inactive";
}

export type BtgStateVariant = "active" | "warning" | "error" | "inactive";

/**
 * Maps BTG request states to semantic badge variants
 */
export function getBtgStateVariant(state: string): BtgStateVariant {
  const s = state.toUpperCase().trim();
  if (s === "ACTIVE") return "active";
  if (s === "PENDING" || s === "APPROVED") return "warning";
  if (s === "DECLINED" || s === "FAILED") return "error";
  if (s === "CLOSED" || s === "EXPIRED" || s === "AUTO_EXPIRED") return "inactive";
  return "inactive";
}
