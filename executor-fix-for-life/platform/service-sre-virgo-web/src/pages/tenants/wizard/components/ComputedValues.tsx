import { Info } from "lucide-react";
import {
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from "@/components/ui/accordion";
import { FieldDisplay } from "./FieldDisplay";

interface ComputedValuesProps {
  aksSizing?: string;
  vmSizing?: string;
  storageSizing?: string;
  isLoading?: boolean;
}

/**
 * Computed Configuration section showing auto-computed SKU values.
 * Read-only — no Edit button.
 */
export function ComputedValues({
  aksSizing,
  vmSizing,
  storageSizing,
  isLoading = false,
}: ComputedValuesProps) {
  const getDisplayValue = (value?: string) => {
    if (isLoading) return "Computing...";
    if (!value) return "Not available";
    return value;
  };

  return (
    <AccordionItem value="computed" className="border rounded-lg px-4 bg-muted/30">
      <AccordionTrigger className="hover:no-underline">
        <div className="flex items-center gap-2">
          <span className="text-lg font-semibold">Computed Configuration</span>
          <Info className="size-4 text-muted-foreground" />
        </div>
      </AccordionTrigger>
      <AccordionContent>
        <p className="text-sm text-muted-foreground mb-4">
          Auto-computed based on your selections
        </p>
        <dl className="grid grid-cols-2 gap-x-8 gap-y-4">
          <FieldDisplay
            label="AKS Sizing"
            value={getDisplayValue(aksSizing)}
            badge="auto-computed"
          />
          <FieldDisplay
            label="VM Sizing"
            value={getDisplayValue(vmSizing)}
            badge="auto-computed"
          />
          <FieldDisplay
            label="Storage Sizing"
            value={getDisplayValue(storageSizing)}
            badge="auto-computed"
          />
        </dl>
      </AccordionContent>
    </AccordionItem>
  );
}
