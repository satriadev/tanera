import { z } from "zod";

export const payTransactionSchema = z.object({
  transactionId: z.uuid(),
});
