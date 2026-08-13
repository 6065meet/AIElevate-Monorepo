import { useFormContext } from "react-hook-form";
import type { TenantWizardFormData } from "../schemas/tenantWizardSchema";
import { toKebabCase } from "../utils/text-transforms";

/**
 * Auto-generates platform_id from platform name on blur.
 *
 * Rules (locked decisions):
 * - Triggers on platform name field blur (not live typing)
 * - Only auto-generates if platform_id field is EMPTY
 * - Does NOT override backend candidate values pre-filled by /candidate-values endpoint
 * - Once user manually edits platform_id, auto-generation permanently detaches
 * - Kebab-case transformation with 50-char max
 */
export function usePlatformIdAutoGen() {
  const { watch, setValue, formState } = useFormContext<TenantWizardFormData>();

  const handlePlatformNameBlur = () => {
    const platformName = watch("name"); // "name" is the platform name field
    const platformId = watch("platform_id");
    const isPlatformIdDirty = formState.dirtyFields.platform_id;

    // Only auto-generate if:
    // 1. Platform name has a value
    // 2. Platform ID is empty (backend candidates not pre-filled)
    // 3. User hasn't manually edited platform_id (not dirty)
    if (platformName && !platformId && !isPlatformIdDirty) {
      const generated = toKebabCase(platformName);
      if (generated) {
        setValue("platform_id", generated, {
          shouldValidate: true,
          shouldDirty: false, // Don't mark as dirty so auto-gen can trigger again
        });
      }
    }
  };

  return { handlePlatformNameBlur };
}
