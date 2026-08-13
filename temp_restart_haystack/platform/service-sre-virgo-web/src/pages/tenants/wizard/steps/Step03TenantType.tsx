import { useFormContext, useWatch } from "react-hook-form";
import { useCustom } from "@refinedev/core";
import { Loader2 } from "lucide-react";
import type { TenantWizardFormData } from "../schemas/tenantWizardSchema";
import { RadioGroup } from "@/components/ui/radio-group";
import { SelectableCard } from "../components/SelectableCard";
import { getTenantTypeIcon } from "../constants/iconMappings";

const TENANT_TYPE_DESCRIPTIONS: Record<string, string> = {
  Customer: "External paying customer",
  Partner: "Strategic partner organization",
  Internal: "Ailevate internal use",
};

export function Step03TenantType() {
  const { setValue, control } = useFormContext<TenantWizardFormData>();
  const selected = useWatch({ control, name: "tenant_type" });

  const { query } = useCustom<string[]>({
    url: "/api/v1/tenants/enums/tenant-types",
    method: "get",
  });
  const { data, isLoading } = query;

  const tenantTypes = (data?.data ?? []).map((value: string) => ({
    value,
    label: value,
    description: TENANT_TYPE_DESCRIPTIONS[value] ?? `${value} tenant`,
    icon: getTenantTypeIcon(value),
  }));

  if (isLoading) {
    return (
      <div className="flex justify-center items-center min-h-[200px]">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (tenantTypes.length === 0) {
    return (
      <div className="flex justify-center items-center min-h-[200px]">
        <p className="text-muted-foreground">No tenant types available</p>
      </div>
    );
  }

  return (
    <div className="flex justify-center">
      <RadioGroup
        value={selected}
        onValueChange={(value) =>
          setValue("tenant_type", value as any, {
            shouldDirty: true,
            shouldValidate: true,
          })
        }
        className={`grid gap-6 max-w-2xl mx-auto ${
          tenantTypes.length <= 2
            ? "grid-cols-2 max-w-lg"
            : tenantTypes.length === 3
              ? "grid-cols-3"
              : "grid-cols-2"
        }`}
      >
        {tenantTypes.map((opt) => (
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
