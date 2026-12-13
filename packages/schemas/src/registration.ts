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

/** "Edit profile": name and email, one or both. The phone number is the login and is not edited here. */
export const UpdateProfileBodySchema = RegistrationProfileSchema.partial().refine(
  (b) => b.fullName !== undefined || b.email !== undefined,
  { message: "fullName or email is required" },
);
export type UpdateProfileBody = z.infer<typeof UpdateProfileBodySchema>;
