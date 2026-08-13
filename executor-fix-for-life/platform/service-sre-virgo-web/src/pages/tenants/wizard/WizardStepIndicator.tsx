import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { WIZARD_STEPS } from "./wizard-config";
import { AnimatedCheckmark } from "./components/AnimatedCheckmark";

type WizardStepIndicatorProps = {
  currentStep: number;
  completedSteps: Set<number>;
  onStepClick: (step: number) => void;
  highestCompletedStep: number;
};

export function WizardStepIndicator({
  currentStep,
  completedSteps,
  onStepClick,
  highestCompletedStep,
}: WizardStepIndicatorProps) {
  const shouldReduceMotion = useReducedMotion();

  // Calculate progress percentage for line fill
  // Line fills from step 1 to highest completed step
  const progressPercent =
    highestCompletedStep > 0
      ? ((highestCompletedStep - 1) / (WIZARD_STEPS.length - 1)) * 100
      : 0;

  return (
    <nav
      role="navigation"
      aria-label="Wizard progress"
      className="border-b bg-background"
    >
      <div className="mx-auto max-w-6xl px-6 py-6">
        <div className="relative">
          {/* Progressive line fill behind step circles */}
          <div className="absolute top-4 left-[calc(100%/18)] right-[calc(100%/18)] h-0.5 bg-border">
            <motion.div
              className="h-full bg-primary"
              initial={{ width: "0%" }}
              animate={{ width: `${progressPercent}%` }}
              transition={{
                duration: shouldReduceMotion ? 0 : 0.5,
                ease: "easeInOut",
              }}
            />
          </div>

          {/* Step circles */}
          <div
            role="tablist"
            className="flex items-start justify-between relative z-10"
          >
            {WIZARD_STEPS.map((step) => {
              const isCompleted = completedSteps.has(step.number);
              const isCurrent = currentStep === step.number;
              const isClickable = isCompleted;

              const handleClick = () => {
                if (isClickable) {
                  onStepClick(step.number);
                }
              };

              // Determine button element — motion.button for pulse, regular button otherwise
              const ButtonElement =
                isCurrent && !shouldReduceMotion ? motion.button : "button";
              const animationProps =
                isCurrent && !shouldReduceMotion
                  ? {
                      animate: { scale: [1, 1.08, 1] },
                      transition: { duration: 2, repeat: Infinity, ease: "easeInOut" },
                    }
                  : {};

              return (
                <div
                  key={step.number}
                  className="flex flex-col items-center gap-2 flex-shrink-0"
                >
                  {/* Step circle */}
                  <ButtonElement
                    type="button"
                    role="tab"
                    aria-selected={isCurrent}
                    aria-disabled={!isClickable}
                    aria-current={isCurrent ? "step" : undefined}
                    aria-label={
                      isCompleted
                        ? `Step ${step.number}: ${step.label} (completed)`
                        : isCurrent
                          ? `Step ${step.number}: ${step.label} (current)`
                          : `Step ${step.number}: ${step.label}`
                    }
                    onClick={handleClick}
                    disabled={!isClickable}
                    className={`
                      relative flex h-8 w-8 items-center justify-center rounded-full text-sm font-semibold transition-all duration-200
                      ${
                        isCompleted
                          ? "bg-primary text-primary-foreground cursor-pointer hover:bg-primary/90 hover:shadow-md"
                          : isCurrent
                            ? "border-2 border-primary bg-background text-foreground ring-2 ring-primary ring-offset-2 ring-offset-background"
                            : "border border-muted-foreground/30 bg-background text-muted-foreground/50 cursor-default opacity-60"
                      }
                    `}
                    {...(animationProps as any)}
                  >
                    {/* Number-to-checkmark morph */}
                    <AnimatePresence mode="wait">
                      {isCompleted ? (
                        <motion.span
                          key="check"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          transition={{ duration: shouldReduceMotion ? 0 : 0.2 }}
                          className="absolute inset-0 flex items-center justify-center"
                        >
                          <AnimatedCheckmark
                            size={16}
                            reducedMotion={shouldReduceMotion ?? false}
                          />
                        </motion.span>
                      ) : (
                        <motion.span
                          key="number"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          transition={{ duration: shouldReduceMotion ? 0 : 0.2 }}
                          className="absolute inset-0 flex items-center justify-center"
                        >
                          {step.number}
                        </motion.span>
                      )}
                    </AnimatePresence>
                  </ButtonElement>

                  {/* Step label */}
                  <span
                    className={`
                      text-xs font-medium transition-colors duration-200
                      hidden lg:block
                      ${
                        isCompleted || isCurrent
                          ? "text-foreground"
                          : "text-muted-foreground/50"
                      }
                    `}
                  >
                    {step.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </nav>
  );
}
