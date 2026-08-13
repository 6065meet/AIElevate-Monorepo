import { z } from "zod";

export const declineSchema = z.object({
  reason: z.string().optional(),
});

export type DeclineFormValues = z.infer<typeof declineSchema>;
