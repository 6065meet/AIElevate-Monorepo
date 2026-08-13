import { z } from "zod";

export const btgRequestSchema = z.object({
  reason: z
    .string()
    .min(1, "Reason is required")
    .min(10, "Reason must be at least 10 characters"),
  priority: z.enum(["Low", "Medium", "High", "Critical"], {
    required_error: "Priority is required",
  }),
  duration_minutes: z.number({
    required_error: "Duration is required",
  }),
  kubectl_commands: z
    .array(z.string())
    .min(1, "At least one kubectl command is required"),
  services: z.array(z.string()).min(1, "At least one service is required"),
  on_behalf_of_user_id: z.string().optional(),
});

export type BtgRequestFormValues = z.infer<typeof btgRequestSchema>;
