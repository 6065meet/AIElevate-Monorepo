import { AnimatePresence, motion, MotionConfig, useReducedMotion } from "motion/react";

type Direction = "forward" | "backward";

interface StepTransitionProps {
  currentStep: number;
  direction: Direction;
  children: React.ReactNode;
  onAnimationComplete?: () => void;
}

/**
 * Direction-aware step variants for horizontal slide transitions.
 * - Forward: new step enters from right, current exits left
 * - Backward: new step enters from left, current exits right
 * Both transitions maintain full opacity (no fade).
 */
const stepVariants = {
  enter: (direction: Direction) => ({
    x: direction === "forward" ? "100%" : "-100%",
    opacity: 1,
  }),
  center: {
    x: 0,
    opacity: 1,
  },
  exit: (direction: Direction) => ({
    x: direction === "forward" ? "-100%" : "100%",
    opacity: 1,
  }),
};

/**
 * Spring transition config for iOS-style smooth feel.
 * Tuned for ~350-450ms duration with minimal overshoot.
 */
const springTransition = {
  type: "spring" as const,
  stiffness: 300,
  damping: 30,
  mass: 0.8,
};

/**
 * StepTransition wraps wizard step content with horizontal slide animations.
 *
 * Features:
 * - Direction-aware slide transitions (forward/backward)
 * - Spring physics for smooth, natural feel
 * - Respects prefers-reduced-motion OS setting
 * - AnimatePresence mode="popLayout" enables simultaneous exit/enter animations
 * - onAnimationComplete callback for focus management after slide
 *
 * Usage:
 * ```tsx
 * <StepTransition
 *   currentStep={currentStep}
 *   direction={direction}
 *   onAnimationComplete={handleAnimationComplete}
 * >
 *   {stepContent}
 * </StepTransition>
 * ```
 */
export function StepTransition({
  currentStep,
  direction,
  children,
  onAnimationComplete,
}: StepTransitionProps) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <MotionConfig reducedMotion={shouldReduceMotion ? "always" : "never"}>
      <div className="flex-1 overflow-hidden relative">
        <AnimatePresence mode="popLayout" custom={direction}>
          <motion.div
            key={currentStep}
            custom={direction}
            variants={stepVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={shouldReduceMotion ? { duration: 0 } : springTransition}
            onAnimationComplete={onAnimationComplete}
            className="absolute inset-0 overflow-y-auto"
          >
            {children}
          </motion.div>
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}

export type { Direction, StepTransitionProps };
