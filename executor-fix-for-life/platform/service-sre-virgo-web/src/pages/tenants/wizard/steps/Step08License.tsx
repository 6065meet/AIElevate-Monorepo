import { useFormContext, useWatch } from "react-hook-form";
import type { TenantWizardFormData } from "../schemas/tenantWizardSchema";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CalendarIcon } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

/**
 * Helper to convert Date to ISO date string (YYYY-MM-DD) in local timezone.
 */
function dateToISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function Step08License() {
  const { control } = useFormContext<TenantWizardFormData>();

  // Watch start date to prevent selecting earlier end dates
  const startDate = useWatch({ control, name: "license_start_date" });

  return (
    <div className="space-y-6">
      {/* License Volume */}
      <FormField
        control={control}
        name="license_volume"
        render={({ field }) => (
          <FormItem>
            <FormLabel>License Volume</FormLabel>
            <FormControl>
              <Input
                {...field}
                type="number"
                min="1"
                placeholder="Enter license volume"
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      {/* License Start Date */}
      <FormField
        control={control}
        name="license_start_date"
        render={({ field }) => (
          <FormItem>
            <FormLabel>License Start Date</FormLabel>
            <Popover>
              <PopoverTrigger asChild>
                <FormControl>
                  <Button
                    variant="outline"
                    className={cn(
                      "w-full justify-start text-left font-normal",
                      !field.value && "text-muted-foreground"
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {field.value
                      ? format(new Date(field.value), "PPP")
                      : "Pick a start date"}
                  </Button>
                </FormControl>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={field.value ? new Date(field.value) : undefined}
                  onSelect={(date) => {
                    if (date) {
                      field.onChange(dateToISO(date));
                    }
                  }}
                  initialFocus
                />
              </PopoverContent>
            </Popover>
            <FormMessage />
          </FormItem>
        )}
      />

      {/* License End Date */}
      <FormField
        control={control}
        name="license_end_date"
        render={({ field }) => (
          <FormItem>
            <FormLabel>License End Date</FormLabel>
            <Popover>
              <PopoverTrigger asChild>
                <FormControl>
                  <Button
                    variant="outline"
                    className={cn(
                      "w-full justify-start text-left font-normal",
                      !field.value && "text-muted-foreground"
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {field.value
                      ? format(new Date(field.value), "PPP")
                      : "Pick an end date"}
                  </Button>
                </FormControl>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={field.value ? new Date(field.value) : undefined}
                  onSelect={(date) => {
                    if (date) {
                      field.onChange(dateToISO(date));
                    }
                  }}
                  disabled={(date) => (startDate ? date < new Date(startDate) : false)}
                  initialFocus
                />
              </PopoverContent>
            </Popover>
            <FormMessage />
          </FormItem>
        )}
      />
    </div>
  );
}
