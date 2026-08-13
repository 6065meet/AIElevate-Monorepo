export type StatusVariant = "active" | "warning" | "error" | "inactive";

/**
 * Maps status strings to semantic color variants
 */
export function getStatusVariant(status: string): StatusVariant {
  const normalized = status.toLowerCase().trim();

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
