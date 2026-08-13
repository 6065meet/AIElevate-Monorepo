export type StatusVariant = "active" | "warning" | "error" | "inactive" | "info";

/**
 * Maps internal status codes to customer-facing labels.
 * Codes not in the map are returned unchanged so already-friendly strings
 * (e.g. "Active", "Expired") pass through untouched.
 */
const STATUS_LABELS: Record<string, string> = {
  // Deploy2Dev group statuses
  IN_PROGRESS: "In progress",
  TRIGGERED: "Triggered",
  PARTIAL_FAILURE_ROLLED_BACK: "Rolled back",
  ROLLBACK_FAILED: "Rollback failed",
  ROLLED_BACK: "Rolled back",
  EXPIRED: "Expired",
  FAILED: "Failed",
  PENDING: "Pending",
  // Deploy2Dev per-deployment kinds / statuses
  INITIAL: "Initial",
  ROLLBACK: "Rollback",
};

export function getStatusLabel(status: string): string {
  if (!status) return status;
  const key = status.trim().toUpperCase();
  return STATUS_LABELS[key] ?? status;
}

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

  // Deploy2Dev statuses
  if (normalized === "in_progress") return "warning";
  if (normalized === "triggered") return "active";
  if (normalized === "partial_failure_rolled_back") return "warning";
  if (normalized === "rollback_failed") return "error";
  if (normalized === "rolled_back") return "inactive";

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
