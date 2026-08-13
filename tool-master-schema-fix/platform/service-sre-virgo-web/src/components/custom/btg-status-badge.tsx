import { cva } from "class-variance-authority";
import { useReducedMotion } from "motion/react";
import * as React from "react";

import { cn } from "@/lib/utils";
import { getBtgStateVariant } from "@/lib/status-utils";

const btgBadgeVariants = cva(
  "inline-flex items-center justify-center rounded-full px-3 py-0.5 text-xs font-medium border w-fit whitespace-nowrap",
  {
    variants: {
      variant: {
        active:
          "bg-green-500/10 text-green-700 dark:bg-green-500/20 dark:text-green-400 border-green-500/30",
        warning:
          "bg-amber-500/10 text-amber-700 dark:bg-amber-500/20 dark:text-amber-400 border-amber-500/30",
        error:
          "bg-red-500/10 text-red-700 dark:bg-red-500/20 dark:text-red-400 border-red-500/30",
        inactive:
          "bg-gray-500/10 text-gray-700 dark:bg-gray-500/20 dark:text-gray-400 border-gray-500/30",
      },
    },
    defaultVariants: { variant: "inactive" },
  }
);

interface BtgStatusBadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  btgState: string;
}

export function BtgStatusBadge({ btgState, className, ...props }: BtgStatusBadgeProps) {
  const shouldReduceMotion = useReducedMotion();
  const variant = getBtgStateVariant(btgState);

  // Determine pulse class based on variant and motion preference
  const pulseClass = shouldReduceMotion
    ? ""
    : variant === "active"
      ? "animate-btg-pulse-green"
      : variant === "warning"
        ? "animate-btg-pulse-amber"
        : "";

  // Format display text: "BTG Active", "BTG Pending", "BTG Auto expired", etc.
  const displayState =
    btgState.charAt(0).toUpperCase() +
    btgState.slice(1).toLowerCase().replace(/_/g, " ");

  return (
    <span
      role="status"
      aria-label={`Break-the-glass status: ${displayState}`}
      className={cn(btgBadgeVariants({ variant }), pulseClass, className)}
      {...props}
    >
      BTG {displayState}
    </span>
  );
}
