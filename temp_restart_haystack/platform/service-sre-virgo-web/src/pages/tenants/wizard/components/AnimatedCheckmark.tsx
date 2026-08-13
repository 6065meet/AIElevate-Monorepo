import { motion } from "motion/react";

interface AnimatedCheckmarkProps {
  size?: number;
  reducedMotion?: boolean;
}

/**
 * SVG checkmark with path draw-in animation via motion pathLength.
 * Used in completed wizard step circles.
 */
export function AnimatedCheckmark({
  size = 16,
  reducedMotion = false,
}: AnimatedCheckmarkProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <motion.path
        d="M5 13l4 4L19 7"
        stroke="currentColor"
        strokeWidth={3}
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: reducedMotion ? 1 : 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: reducedMotion ? 0 : 0.4, ease: "easeInOut" }}
      />
    </svg>
  );
}
