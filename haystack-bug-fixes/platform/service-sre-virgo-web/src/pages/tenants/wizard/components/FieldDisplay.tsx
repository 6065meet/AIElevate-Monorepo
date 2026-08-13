interface FieldDisplayProps {
  label: string;
  value: string | number | undefined;
  badge?: string;
}

/**
 * Simple label-value pair display component.
 * Optionally shows a badge (e.g., "auto-computed") next to the value.
 */
export function FieldDisplay({ label, value, badge }: FieldDisplayProps) {
  const displayValue = value || "—";
  const isEmpty = !value;

  return (
    <div className="space-y-1">
      <dt className="text-sm font-medium text-muted-foreground">{label}</dt>
      <dd className="text-sm flex items-center gap-2">
        <span className={isEmpty ? "text-muted-foreground" : ""}>{displayValue}</span>
        {badge && (
          <span className="text-xs text-muted-foreground bg-muted px-1.5 py-0.5 rounded">
            {badge}
          </span>
        )}
      </dd>
    </div>
  );
}
