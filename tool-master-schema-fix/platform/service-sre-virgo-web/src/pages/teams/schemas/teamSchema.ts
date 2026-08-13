import { z } from "zod";

export const teamSchema = z.object({
  name: z
    .string()
    .min(1, "Name is required")
    .max(255, "Name must be at most 255 characters"),
  description: z
    .string()
    .max(1000, "Description must be at most 1000 characters")
    .nullable()
    .optional(),
  user_memberships: z
    .array(
      z.object({
        user_id: z.string().uuid(),
        is_manager: z.boolean(),
      })
    )
    .optional(),
  role_ids: z.array(z.string().uuid()).optional(),
});

export type TeamFormValues = z.infer<typeof teamSchema>;
