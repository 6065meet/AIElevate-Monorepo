import { useFormContext, useWatch } from "react-hook-form";
import { useList } from "@refinedev/core";
import { Loader2 } from "lucide-react";
import type { TenantWizardFormData } from "../schemas/tenantWizardSchema";
import { RadioGroup } from "@/components/ui/radio-group";
import { SelectableCard } from "../components/SelectableCard";
import { getProductNameIcon } from "../constants/iconMappings";

interface TenantProduct {
  id: string;
  name: string;
  type: string;
  description?: string | null;
}

/**
 * Convert product name to form value format.
 * "Revenue Recovery" -> "revenue_recovery"
 */
function productNameToValue(name: string): string {
  return name.toLowerCase().replace(/\s+/g, "_");
}

export function Step01Product() {
  const { setValue, control } = useFormContext<TenantWizardFormData>();
  const selected = useWatch({ control, name: "product" });

  // Fetch products from API
  const listResult = useList<TenantProduct>({
    resource: "tenant_products",
    pagination: {
      mode: "off",
    },
  });

  const data = listResult.query.data;
  const isLoading = listResult.query.isLoading;

  // Extract unique product names
  const products = data?.data
    ? Array.from(new Set(data.data.map((p: TenantProduct) => p.name))).map(
        (name: string) => {
          const product = data.data.find((p: TenantProduct) => p.name === name);
          const isAgentBuilder = name === "Agent Builder";
          return {
            value: productNameToValue(name),
            label: name,
            description: product?.description || `${name} platform`,
            icon: getProductNameIcon(name),
            disabled: isAgentBuilder,
            badge: isAgentBuilder ? "Coming soon" : undefined,
          };
        }
      )
    : [];

  if (isLoading) {
    return (
      <div className="flex justify-center items-center min-h-[200px]">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (products.length === 0) {
    return (
      <div className="flex justify-center items-center min-h-[200px]">
        <p className="text-muted-foreground">No products available</p>
      </div>
    );
  }

  return (
    <div className="flex justify-center">
      <RadioGroup
        value={selected}
        onValueChange={(value) =>
          setValue("product", value as any, {
            shouldDirty: true,
            shouldValidate: true,
          })
        }
        className="grid grid-cols-2 gap-6 max-w-lg mx-auto"
      >
        {products.map((opt) => (
          <SelectableCard
            key={opt.value}
            value={opt.value}
            label={opt.label}
            description={opt.description}
            icon={opt.icon}
            isSelected={selected === opt.value}
            disabled={opt.disabled}
            badge={opt.badge}
          />
        ))}
      </RadioGroup>
    </div>
  );
}
