/**
 * Convert arbitrary text to kebab-case.
 * Based on backend: service-sre-virgo-api/app/utils/text_transforms.py
 * with additional frontend-specific handling (hyphen collapsing, truncation).
 *
 * - Removes non-alphanumeric characters except spaces, hyphens, underscores
 * - Replaces spaces and underscores with hyphens
 * - Converts to lowercase
 * - Collapses consecutive hyphens (frontend addition)
 * - Strips leading/trailing hyphens
 * - Truncates to maxLength (default 50, frontend addition)
 */
export function toKebabCase(text: string, maxLength = 50): string {
  // Remove non-alphanumeric characters except spaces, hyphens, underscores
  const cleaned = text.replace(/[^a-zA-Z0-9\s\-_]+/g, "");
  // Replace spaces and underscores with hyphens
  const withHyphens = cleaned.replace(/[\s_]+/g, "-");
  // Convert to lowercase
  const lowercase = withHyphens.toLowerCase();
  // Collapse consecutive hyphens
  const collapsed = lowercase.replace(/-{2,}/g, "-");
  // Strip leading/trailing hyphens
  const trimmed = collapsed.replace(/^-+|-+$/g, "");
  // Truncate to max length, ensuring we don't cut mid-hyphen
  if (trimmed.length <= maxLength) return trimmed;
  const truncated = trimmed.slice(0, maxLength);
  // Remove trailing hyphen if truncation created one
  return truncated.replace(/-+$/, "");
}
