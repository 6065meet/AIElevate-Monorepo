import { useState, useEffect, useCallback, useRef } from "react";
import { useForm, FormProvider, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useNavigate } from "react-router";
import { Loader2 } from "lucide-react";
import {
  tenantWizardSchema,
  tenantWizardDefaultValues,
  type TenantWizardFormData,
} from "./schemas/tenantWizardSchema";
import { TOTAL_STEPS, getStepConfig } from "./wizard-config";
import { getStepFieldNames } from "./schemas/stepSchemas";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { WizardStepIndicator } from "./WizardStepIndicator";
import { StepTransition, type Direction } from "./components/StepTransition";
import { config } from "@/config";
import { useWizardSubmit } from "./hooks/useWizardSubmit";
import { CandidateContext, type CandidateValues } from "./contexts/CandidateContext";

// Import step components
import { Step01Product } from "./steps/Step01Product";
import { Step02ProductType } from "./steps/Step02ProductType";
import { Step03TenantType } from "./steps/Step03TenantType";
import { Step04Environment } from "./steps/Step04Environment";
import { Step05Enterprise } from "./steps/Step05Enterprise";
import { Step06Platform } from "./steps/Step06Platform";
import { Step07Dns } from "./steps/Step07Dns";
import { Step08License } from "./steps/Step08License";
import { Step09Review } from "./steps/Step09Review";

export function WizardContainer() {
  const [currentStep, setCurrentStep] = useState(1);
  const [completedSteps, setCompletedSteps] = useState<Set<number>>(new Set());
  const [showCancelDialog, setShowCancelDialog] = useState(false);
  const [candidates, setCandidates] = useState<CandidateValues | null>(null);
  const [isLoadingCandidates, setIsLoadingCandidates] = useState(false);
  const [direction, setDirection] = useState<Direction>("forward");
  const navigate = useNavigate();

  // Single form instance for the entire wizard
  // CRITICAL: shouldUnregister: false prevents data loss (Pitfall #1)
  const methods = useForm<TenantWizardFormData>({
    resolver: zodResolver(tenantWizardSchema),
    mode: "onBlur",
    shouldUnregister: false,
    defaultValues: tenantWizardDefaultValues,
  });

  // Ref to hold the blocked navigation so we can replay it on "Discard"
  const pendingNavigationRef = useRef<(() => void) | null>(null);
  // Ref to skip interception when we're intentionally navigating after "Discard"
  const allowNavigationRef = useRef(false);

  // Wizard submission hook — pass form methods directly
  // (useFormContext would fail since this runs before FormProvider in JSX)
  // Pass allowNavigationRef to bypass navigation guard on successful submit
  const {
    handleSubmit: handleWizardSubmit,
    isPending,
    fieldErrors,
    nonFieldError,
    setFieldErrors,
    setNonFieldError,
  } = useWizardSubmit(methods, allowNavigationRef);

  const stepConfig = getStepConfig(currentStep);

  // Watch all form values to determine if current step fields are filled
  const watchedValues = useWatch({ control: methods.control });

  // Watch enterprise_id and product for candidate value prefetching
  const enterpriseId = useWatch({ control: methods.control, name: "enterprise_id" });
  const product = useWatch({ control: methods.control, name: "product" });

  // Track previous enterprise_id to detect changes
  const previousEnterpriseIdRef = useRef<string | undefined>(undefined);

  const isCurrentStepFilled = (() => {
    if (currentStep === TOTAL_STEPS) return true; // Review step always enabled
    const fieldNames = getStepFieldNames(currentStep);
    if (fieldNames.length === 0) return true;

    // Check that all required fields have values
    const allFieldsFilled = fieldNames.every((field) => {
      const value = (watchedValues as Record<string, unknown>)[field];
      if (typeof value === "number") return value > 0;
      return !!value;
    });

    // For step 7 (DNS), also check that DNS validation has no errors
    if (currentStep === 7 && allFieldsFilled) {
      return !methods.formState.errors.platform_dns;
    }

    return allFieldsFilled;
  })();

  // Guard: browser close/refresh
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (methods.formState.isDirty) {
        e.preventDefault();
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [methods.formState.isDirty]);

  // Guard: SPA navigation (sidebar links, etc.) via history.pushState interception
  useEffect(() => {
    if (!methods.formState.isDirty) return;

    const originalPushState = history.pushState.bind(history);

    history.pushState = (...args: Parameters<typeof history.pushState>) => {
      if (allowNavigationRef.current) {
        originalPushState(...args);
        return;
      }
      // Block navigation — store it so "Discard" can replay
      pendingNavigationRef.current = () => {
        allowNavigationRef.current = true;
        originalPushState(...args);
        // Dispatch popstate so React Router picks up the URL change
        window.dispatchEvent(new PopStateEvent("popstate"));
        allowNavigationRef.current = false;
      };
      setShowCancelDialog(true);
    };

    return () => {
      history.pushState = originalPushState;
    };
  }, [methods.formState.isDirty]);

  // Prefetch candidate values when enterprise + product are selected
  useEffect(() => {
    const shouldFetch = enterpriseId && product;

    if (!shouldFetch) {
      return;
    }

    // Detect enterprise change
    const enterpriseChanged =
      previousEnterpriseIdRef.current !== undefined &&
      previousEnterpriseIdRef.current !== enterpriseId;

    if (enterpriseChanged) {
      // Clear platform fields when enterprise changes
      methods.setValue("name", "");
      methods.setValue("platform_id", "");
      methods.setValue("platform_dns", "");
      setCandidates(null);
    }

    previousEnterpriseIdRef.current = enterpriseId;

    // Fetch candidates
    const abortController = new AbortController();
    setIsLoadingCandidates(true);

    fetch(
      `${config.API_URL}${config.API_VERSION_URL}/tenants/candidate-values?enterprise_id=${enterpriseId}&product_id=${product}`,
      { signal: abortController.signal }
    )
      .then((response) => {
        if (!response.ok) throw new Error("Failed to fetch candidates");
        return response.json();
      })
      .then((data) => {
        if (!abortController.signal.aborted) {
          setCandidates(data);
          setIsLoadingCandidates(false);
        }
      })
      .catch((error) => {
        if (error.name !== "AbortError") {
          console.error("Failed to fetch candidate values:", error);
          setIsLoadingCandidates(false);
        }
      });

    return () => {
      abortController.abort();
    };
  }, [enterpriseId, product, methods]);

  const handleDiscardAndLeave = useCallback(() => {
    setShowCancelDialog(false);
    methods.reset();
    // Bypass navigation guard — isDirty doesn't clear synchronously after reset()
    allowNavigationRef.current = true;
    if (pendingNavigationRef.current) {
      pendingNavigationRef.current();
      pendingNavigationRef.current = null;
    } else {
      navigate("/tenants");
    }
  }, [navigate, methods]);

  const handleCancel = useCallback(() => {
    if (methods.formState.isDirty) {
      pendingNavigationRef.current = () => navigate("/tenants");
      setShowCancelDialog(true);
    } else {
      navigate("/tenants");
    }
  }, [methods.formState.isDirty, navigate]);

  /**
   * Navigate to a specific step and mark previous steps as completed.
   */
  const advanceToStep = (nextStep: number) => {
    if (nextStep >= 1 && nextStep <= TOTAL_STEPS) {
      // Mark current step as completed
      setCompletedSteps((prev) => new Set(prev).add(currentStep));
      setDirection("forward");
      setCurrentStep(nextStep);
    }
  };

  /**
   * Handle step indicator click.
   * Only allows navigation to completed steps (backward navigation).
   */
  const handleStepClick = (targetStep: number) => {
    // Only allow clicking completed steps (free backward navigation)
    if (completedSteps.has(targetStep)) {
      setDirection(targetStep < currentStep ? "backward" : "forward");
      setCurrentStep(targetStep);
    }
  };

  /**
   * Navigate directly to a specific step without validation.
   * Used for edit links from the review step.
   */
  const goToStep = (step: number) => {
    setCurrentStep(step);
  };

  /**
   * Navigate to a field's step and scroll to it with focus.
   * Used for error navigation from ErrorSummary.
   */
  const navigateToField = (step: number, fieldName: string) => {
    setCurrentStep(step);
    setTimeout(() => {
      const element = document.querySelector(`[name="${fieldName}"]`);
      if (element) {
        element.scrollIntoView({ behavior: "smooth", block: "center" });
        methods.setFocus(fieldName as any, { shouldSelect: true });
      }
    }, 150);
  };

  /**
   * Handle Back button click.
   * Navigates to the previous step without validation.
   */
  const handleBack = () => {
    if (currentStep > 1) {
      setDirection("backward");
      setCurrentStep(currentStep - 1);
    }
  };

  /**
   * Handle Next button click with validation gating.
   * Validates current step fields before advancing.
   */
  const handleNext = async () => {
    if (currentStep === TOTAL_STEPS) {
      // On review step (step 9), call wizard submit
      handleWizardSubmit();
      return;
    }

    const fieldNames = getStepFieldNames(currentStep);
    if (fieldNames.length === 0) {
      // No fields to validate (shouldn't happen, but handle gracefully)
      advanceToStep(currentStep + 1);
      return;
    }

    // Validate current step fields
    // Cast to any to avoid TS complexity with dynamic field names
    const isValid = await methods.trigger(fieldNames as any);
    if (isValid) {
      advanceToStep(currentStep + 1);
    } else {
      // Scroll to first error field
      const errors = methods.formState.errors;
      const firstErrorField = fieldNames.find((f) => errors[f as keyof typeof errors]);
      if (firstErrorField) {
        setTimeout(() => {
          const el = document.querySelector(`[name="${firstErrorField}"]`);
          if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
        }, 50);
      }
    }
    // If invalid, errors display automatically via FormMessage components
  };

  /**
   * Handle Enter key to advance to next step.
   * Excludes textareas and buttons to avoid interference.
   */
  const handleFormKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      const target = e.target as HTMLElement;
      // Allow newlines in textareas
      if (target.tagName === "TEXTAREA") return;
      // Don't interfere with button clicks
      if (target.tagName === "BUTTON") return;
      e.preventDefault();
      handleNext();
    }
  };

  /**
   * Focus first field after animation completes.
   * Prevents jank from keyboard appearing mid-slide.
   */
  const handleAnimationComplete = useCallback(() => {
    const fieldNames = getStepFieldNames(currentStep);
    if (fieldNames.length > 0) {
      methods.setFocus(fieldNames[0] as any);
      // Fallback for card-based steps
      setTimeout(() => {
        const stepContent = document.querySelector(".wizard-step-content");
        const firstFocusable = stepContent?.querySelector<HTMLElement>(
          "[tabindex], button, input"
        );
        if (firstFocusable && document.activeElement !== firstFocusable) {
          firstFocusable.focus();
        }
      }, 50);
    }
  }, [currentStep, methods]);

  // ARIA live region for screen reader announcements
  const liveRegionRef = useRef<HTMLDivElement>(null);

  // Announce step changes
  useEffect(() => {
    if (liveRegionRef.current) {
      const stepName = getStepConfig(currentStep).title;
      liveRegionRef.current.textContent = `Step ${currentStep} of ${TOTAL_STEPS}: ${stepName}`;
    }
  }, [currentStep]);

  // Announce submission status
  useEffect(() => {
    if (liveRegionRef.current && isPending) {
      liveRegionRef.current.textContent = "Creating tenant, please wait...";
    }
  }, [isPending]);

  // Announce validation errors
  useEffect(() => {
    if (liveRegionRef.current && fieldErrors.length > 0) {
      liveRegionRef.current.textContent = `${fieldErrors.length} validation error${fieldErrors.length > 1 ? "s" : ""} found. Check the error summary for details.`;
    }
  }, [fieldErrors]);

  /**
   * Render the current step component.
   */
  const renderCurrentStep = () => {
    switch (currentStep) {
      case 1:
        return <Step01Product />;
      case 2:
        return <Step02ProductType />;
      case 3:
        return <Step03TenantType />;
      case 4:
        return <Step04Environment />;
      case 5:
        return <Step05Enterprise />;
      case 6:
        return <Step06Platform />;
      case 7:
        return <Step07Dns />;
      case 8:
        return <Step08License />;
      case 9:
        return (
          <Step09Review
            onEditSection={goToStep}
            fieldErrors={fieldErrors}
            nonFieldError={nonFieldError}
            onNavigateToField={navigateToField}
            onRetry={handleWizardSubmit}
            onDismissFieldErrors={() => setFieldErrors([])}
            onDismissNonFieldError={() => setNonFieldError(null)}
          />
        );
      default:
        return null;
    }
  };

  return (
    <FormProvider {...methods}>
      {/* ARIA live region for screen reader announcements */}
      <div
        ref={liveRegionRef}
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      />

      <form
        onSubmit={(e) => e.preventDefault()}
        onKeyDown={handleFormKeyDown}
        className="flex flex-col h-full"
      >
        {/* Step indicator */}
        <WizardStepIndicator
          currentStep={currentStep}
          completedSteps={completedSteps}
          onStepClick={handleStepClick}
          highestCompletedStep={
            completedSteps.size === 0 ? 0 : Math.max(...Array.from(completedSteps))
          }
        />

        {/* Step title + description */}
        <div className="px-6 pt-6 pb-4">
          <h1 className="text-2xl font-semibold tracking-tight">{stepConfig.title}</h1>
          <p className="text-muted-foreground mt-1">{stepConfig.description}</p>
        </div>

        {/* Step content area — animated transition wrapper */}
        <StepTransition
          currentStep={currentStep}
          direction={direction}
          onAnimationComplete={handleAnimationComplete}
        >
          <div className="px-6 pb-24">
            <div className="mx-auto max-w-2xl wizard-step-content">
              <CandidateContext.Provider
                value={{ candidates, isLoading: isLoadingCandidates }}
              >
                {renderCurrentStep()}
              </CandidateContext.Provider>
            </div>
          </div>
        </StepTransition>

        {/* Sticky bottom bar with Cancel, Back, and Next */}
        <div className="sticky bottom-0 border-t bg-background px-6 py-4 flex items-center gap-4">
          <Button
            type="button"
            variant="ghost"
            onClick={handleCancel}
            disabled={isPending}
          >
            Cancel
          </Button>
          <div className="flex-1" />
          <Button
            type="button"
            variant="outline"
            onClick={handleBack}
            disabled={currentStep === 1 || isPending}
          >
            Back
          </Button>
          <Button
            type="button"
            onClick={handleNext}
            disabled={!isCurrentStepFilled || isPending}
          >
            {isPending && currentStep === TOTAL_STEPS ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Creating...
              </>
            ) : currentStep === TOTAL_STEPS ? (
              "Create Tenant"
            ) : (
              "Next"
            )}
          </Button>
        </div>
      </form>

      {/* Cancel confirmation dialog */}
      <AlertDialog open={showCancelDialog} onOpenChange={setShowCancelDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>You have unsaved changes</AlertDialogTitle>
            <AlertDialogDescription>
              Discard your changes and leave the wizard?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Stay</AlertDialogCancel>
            <AlertDialogAction onClick={handleDiscardAndLeave}>
              Discard
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </FormProvider>
  );
}
