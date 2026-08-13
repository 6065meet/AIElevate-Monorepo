import { useFormContext, useWatch } from "react-hook-form";
import { useList } from "@refinedev/core";
import { Loader2 } from "lucide-react";
import type { TenantWizardFormData } from "../schemas/tenantWizardSchema";
import { RadioGroup } from "@/components/ui/radio-group";
import { SelectableCard } from "../components/SelectableCard";
import { getProductTypeIcon } from "../constants/iconMappings";

interface TenantProduct {
  id: string;
  name: string;
  type: string;
  description?: string | null;
}

/**
 * Convert product type to form value format.
 * "Regular" -> "regular", "Lab" -> "lab"
 */
function productTypeToValue(type: string): string {
  return type.toLowerCase().replace(/\s+/g, "_");
}

export function Step02ProductType() {
  const { setValue, control } = useFormContext<TenantWizardFormData>();
  const selected = useWatch({ control, name: "product_type" });

  // Fetch products from API
  const listResult = useList<TenantProduct>({
    resource: "tenant_products",
    pagination: {
      mode: "off",
    },
  });

  const data = listResult.query.data;
  const isLoading = listResult.query.isLoading;

  // Extract unique product types (filter out products with no type)
  const productTypes = data?.data
    ? Array.from(
        new Set(data.data.map((p: TenantProduct) => p.type).filter(Boolean))
      ).map((type: string) => ({
        value: productTypeToValue(type),
        label: type,
        description:
          type === "Regular"
            ? "Standard production instance"
            : type === "Lab"
              ? "Regular product associated to an EHR playground"
              : `${type} product type`,
        icon: getProductTypeIcon(type),
      }))
    : [];

  if (isLoading) {
    return (
      <div className="flex justify-center items-center min-h-[200px]">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (productTypes.length === 0) {
    return (
      <div className="flex justify-center items-center min-h-[200px]">
        <p className="text-muted-foreground">No product types available</p>
      </div>
    );
  }

  return (
    <div className="flex justify-center">
      <RadioGroup
        value={selected}
        onValueChange={(value) =>
          setValue("product_type", value as any, {
            shouldDirty: true,
            shouldValidate: true,
          })
        }
        className="grid grid-cols-2 gap-6 max-w-lg mx-auto"
      >
        {productTypes.map((opt) => (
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
