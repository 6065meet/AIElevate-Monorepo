import { Button } from "@/components/ui/button";
import {
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from "@/components/ui/accordion";

interface ReviewSectionProps {
  value: string;
  title: string;
  onEdit: () => void;
  children: React.ReactNode;
  className?: string;
}

/**
 * Accordion section wrapper for review step.
 * Shows section title, Edit button, and children in a two-column grid.
 */
export function ReviewSection({
  value,
  title,
  onEdit,
  children,
  className,
}: ReviewSectionProps) {
  return (
    <AccordionItem
      value={value}
      className={`border rounded-lg px-4 ${className || ""}`}
    >
      <div className="flex items-center justify-between py-4">
        <AccordionTrigger className="hover:no-underline flex-1 py-0">
          <span className="text-lg font-semibold">{title}</span>
        </AccordionTrigger>
        <Button type="button" variant="ghost" size="sm" onClick={onEdit}>
          Edit
        </Button>
      </div>
      <AccordionContent>
        <dl className="grid grid-cols-2 gap-x-8 gap-y-4">{children}</dl>
      </AccordionContent>
    </AccordionItem>
  );
}
