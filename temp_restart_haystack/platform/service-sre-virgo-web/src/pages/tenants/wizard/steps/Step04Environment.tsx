import { useEffect, useMemo } from "react";
import { useFormContext, useWatch } from "react-hook-form";
import { useCustom } from "@refinedev/core";
import { Loader2 } from "lucide-react";
import type { TenantWizardFormData } from "../schemas/tenantWizardSchema";
import { RadioGroup } from "@/components/ui/radio-group";
import { SelectableCard } from "../components/SelectableCard";
import { getEnvironmentIcon } from "../constants/iconMappings";

const ENVIRONMENT_DESCRIPTIONS: Record<string, string> = {
  Production: "Live customer-facing environment",
  Development: "Active development and integration",
  Testing: "QA and automated testing",
  Staging: "Pre-production validation",
};

// Environments allowed per tenant type. Testing and Staging are never shown.
const ALLOWED_ENVIRONMENTS: Record<string, string[]> = {
  Customer: ["Production"],
  Partner: ["Production"],
  Internal: ["Production", "Development"],
};

export function Step04Environment() {
  const { setValue, control } = useFormContext<TenantWizardFormData>();
  const selected = useWatch({ control, name: "environment" });
  const tenantType = useWatch({ control, name: "tenant_type" });

  const { query } = useCustom<string[]>({
    url: "/api/v1/tenants/enums/environments",
    method: "get",
  });
  const { data, isLoading } = query;

  const allowedForType = useMemo(
    () => ALLOWED_ENVIRONMENTS[tenantType] ?? ["Production"],
    [tenantType]
  );

  const environments = (data?.data ?? [])
    .filter((value: string) => allowedForType.includes(value))
    .map((value: string) => ({
      value,
      label: value,
      description: ENVIRONMENT_DESCRIPTIONS[value] ?? `${value} environment`,
      icon: getEnvironmentIcon(value),
    }));

  // Clear the selection if the previously chosen environment is no longer valid
  useEffect(() => {
    if (selected && !allowedForType.includes(selected)) {
      setValue("environment", "" as any, { shouldDirty: true, shouldValidate: false });
    }
  }, [tenantType, selected, allowedForType, setValue]);

  if (isLoading) {
    return (
      <div className="flex justify-center items-center min-h-[200px]">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (environments.length === 0) {
    return (
      <div className="flex justify-center items-center min-h-[200px]">
        <p className="text-muted-foreground">No environments available</p>
      </div>
    );
  }

  return (
    <div className="flex justify-center">
      <RadioGroup
        value={selected}
        onValueChange={(value) =>
          setValue("environment", value as any, {
            shouldDirty: true,
            shouldValidate: true,
          })
        }
        className={`grid gap-6 mx-auto ${
          environments.length <= 2
            ? "grid-cols-2 max-w-lg"
            : environments.length <= 4
              ? "grid-cols-2 max-w-lg"
              : "grid-cols-3 max-w-2xl"
        }`}
      >
        {environments.map((opt) => (
          <SelectableCard
            key={opt.value}
            value={opt.value}
            label={opt.label}
            description={opt.description}
            icon={opt.icon}
            isSelected={selected === opt.value}
          />
        ))}
      </RadioGroup>
    </div>
  );
}
