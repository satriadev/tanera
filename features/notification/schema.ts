import { z } from "zod";

export const markNotificationReadSchema = z.object({ notificationId: z.uuid() });

export const updatePreferenceSchema = z.object({
  key: z.enum(["transaction", "chat", "forum", "weather"]),
  enabled: z.boolean(),
});
export type UpdatePreferenceInput = z.infer<typeof updatePreferenceSchema>;
