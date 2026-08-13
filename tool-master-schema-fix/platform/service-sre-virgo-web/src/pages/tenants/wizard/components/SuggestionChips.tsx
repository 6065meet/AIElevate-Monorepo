import { Badge } from "@/components/ui/badge";

interface SuggestionChipsProps {
  suggestions: string[];
  label?: string;
  onSelect: (value: string) => void;
}

export function SuggestionChips({
  suggestions,
  label = "Suggested based on enterprise name",
  onSelect,
}: SuggestionChipsProps) {
  if (suggestions.length === 0) {
    return null;
  }

  return (
    <div className="space-y-2">
      <p className="text-xs text-muted-foreground">{label}</p>
      <div className="flex flex-wrap gap-2">
        {suggestions.map((suggestion) => (
          <Badge
            key={suggestion}
            variant="outline"
            role="button"
            tabIndex={0}
            className="cursor-pointer hover:bg-accent transition-colors"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onSelect(suggestion)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelect(suggestion);
              }
            }}
          >
            {suggestion}
          </Badge>
        ))}
      </div>
    </div>
  );
}
