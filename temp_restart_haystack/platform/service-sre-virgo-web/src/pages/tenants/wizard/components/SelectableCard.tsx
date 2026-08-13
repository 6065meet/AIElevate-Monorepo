import { Check, type LucideIcon } from "lucide-react";
import { Label } from "@/components/ui/label";
import { RadioGroupItem } from "@/components/ui/radio-group";
import { cn } from "@/lib/utils";

interface SelectableCardProps {
  value: string;
  label: string;
  description: string;
  icon: LucideIcon;
  isSelected: boolean;
  disabled?: boolean;
  badge?: string;
}

export function SelectableCard({
  value,
  label,
  description,
  icon: Icon,
  isSelected,
  disabled = false,
  badge,
}: SelectableCardProps) {
  return (
    <Label
      htmlFor={`card-${value}`}
      className={cn(
        "group relative rounded-xl border-2 p-5 transition-all duration-200",
        disabled
          ? "cursor-not-allowed opacity-60 border-border bg-muted/20"
          : isSelected
            ? "border-primary bg-primary/5 cursor-pointer"
            : "border-border hover:border-muted-foreground/40 hover:bg-muted/30 cursor-pointer"
      )}
    >
      <RadioGroupItem
        id={`card-${value}`}
        value={value}
        className="sr-only"
        disabled={disabled}
      />

      {/* Top-right: badge (when disabled) or selection indicator */}
      {badge && disabled ? (
        <div className="absolute top-3 right-3">
          <span className="inline-flex items-center rounded-full border border-muted-foreground/30 bg-muted px-1.5 py-px text-[10px] font-medium text-muted-foreground leading-tight">
            {badge}
          </span>
        </div>
      ) : (
        <div
          className={cn(
            "absolute top-3 right-3 flex items-center justify-center h-5 w-5 rounded-full transition-all duration-200",
            isSelected
              ? "bg-primary text-primary-foreground"
              : "border-2 border-muted-foreground/30"
          )}
        >
          {isSelected && <Check className="h-3 w-3 stroke-[3]" />}
        </div>
      )}

      {/* Icon */}
      <div className="mb-3">
        <Icon
          className={cn(
            "h-8 w-8 transition-colors duration-200",
            isSelected ? "text-primary" : "text-muted-foreground"
          )}
        />
      </div>

      {/* Card content */}
      <div>
        <div className="font-semibold">{label}</div>
        <div className="text-sm text-muted-foreground mt-1">{description}</div>
      </div>
    </Label>
  );
}
