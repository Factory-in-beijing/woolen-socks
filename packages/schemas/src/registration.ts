import { z } from "zod";

/**
 * What a student gives on the last registration step. The app's form and the API validate with this one schema.
 * The email is required (reminders, receipts) but not verified: the phone number is what proves identity.
 */
export const RegistrationProfileSchema = z.object({
  fullName: z.string().trim().min(1),
  email: z.string().trim().toLowerCase().pipe(z.email()),
});
export type RegistrationProfile = z.infer<typeof RegistrationProfileSchema>;
