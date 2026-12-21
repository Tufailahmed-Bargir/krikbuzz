import { z } from "zod";
export const credentials = z.strictObject({
  email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
  password: z.string().min(8, "Use at least 8 characters").max(128),
});
export const signup = credentials.extend({
  name: z.string().trim().min(1, "Enter your display name").max(48),
});
