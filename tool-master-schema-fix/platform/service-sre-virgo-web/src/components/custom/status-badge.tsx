import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";

import { cn } from "@/lib/utils";
import { getStatusLabel, getStatusVariant } from "@/lib/status-utils";

const statusVariants = cva(
  "inline-flex items-center justify-center rounded-full px-3 py-0.5 text-xs font-medium border w-fit whitespace-nowrap",
  {
    variants: {
      variant: {
        active:
          "bg-green-500/10 text-green-700 dark:bg-green-500/20 dark:text-green-400 border-green-500/20",
        warning:
          "bg-amber-500/10 text-amber-700 dark:bg-amber-500/20 dark:text-amber-400 border-amber-500/20",
        error:
          "bg-red-500/10 text-red-700 dark:bg-red-500/20 dark:text-red-400 border-red-500/20",
        inactive:
          "bg-gray-500/10 text-gray-700 dark:bg-gray-500/20 dark:text-gray-400 border-gray-500/20",
        info: "bg-blue-500/10 text-blue-700 dark:bg-blue-500/20 dark:text-blue-400 border-blue-500/20",
      },
    },
    defaultVariants: {
      variant: "inactive",
    },
  }
);

interface StatusBadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof statusVariants> {
  status: string;
}

export function StatusBadge({ status, className, ...props }: StatusBadgeProps) {
  const variant = getStatusVariant(status);
  const label = getStatusLabel(status);

  return (
    <span className={cn(statusVariants({ variant }), className)} {...props}>
      {label}
    </span>
  );
}
