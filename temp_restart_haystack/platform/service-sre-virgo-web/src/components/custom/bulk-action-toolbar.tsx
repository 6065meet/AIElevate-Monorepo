import { DownloadIcon, TrashIcon, XIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface BulkActionToolbarProps {
  selectedCount: number;
  onDelete?: () => void;
  onExport?: () => void;
  onClearSelection: () => void;
  /** Custom action buttons rendered before the clear button */
  children?: React.ReactNode;
}

export function BulkActionToolbar({
  selectedCount,
  onDelete,
  onExport,
  onClearSelection,
  children,
}: BulkActionToolbarProps) {
  if (selectedCount === 0) {
    return null;
  }

  return (
    <div
      className={cn(
        "flex items-center justify-between gap-4 rounded-md border bg-muted/50 px-4 py-2 transition-all",
        "animate-in fade-in-0 slide-in-from-bottom-2 duration-200"
      )}
    >
      <div className="flex items-center gap-2">
        <span className="text-sm font-medium">
          {selectedCount} row{selectedCount === 1 ? "" : "s"} selected
        </span>
      </div>
      <div className="flex items-center gap-2">
        {onExport && (
          <Button
            variant="outline"
            size="sm"
            onClick={onExport}
            className="h-8"
            aria-label="Export selected rows"
          >
            <DownloadIcon className="mr-2 h-4 w-4" />
            Export
          </Button>
        )}
        {onDelete && (
          <Button
            variant="destructive"
            size="sm"
            onClick={onDelete}
            className="h-8"
            aria-label="Delete selected rows"
          >
            <TrashIcon className="mr-2 h-4 w-4" />
            Delete
          </Button>
        )}
        {children}
        <Button
          variant="ghost"
          size="sm"
          onClick={onClearSelection}
          className="h-8"
          aria-label="Clear selection"
        >
          <XIcon className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
