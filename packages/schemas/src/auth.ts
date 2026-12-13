import { z } from "zod";
import { RegistrationProfileSchema } from "./registration.ts";

/** Georgian numbers only (+995 and nine digits), whatever the UI language. */
export const PhoneSchema = z.string().regex(/^\+995\d{9}$/);

/** The rule shown on the sign-up screen: 8+ characters with a letter and a number. 4096 is the identity provider's cap. */
export const MIN_PASSWORD_LENGTH = 8;
export const PasswordSchema = z
  .string()
  .min(MIN_PASSWORD_LENGTH)
  .max(4096)
  .regex(/[A-Za-z]/)
  .regex(/[0-9]/);

export const CODE_LENGTH = 6;
export const CodeSchema = z.string().regex(new RegExp(`^\\d{${CODE_LENGTH}}$`));
export const CodePurposeSchema = z.enum(["signup", "reset"]);
export type CodePurpose = z.infer<typeof CodePurposeSchema>;

/**
 * Students log in with phone + password. The identity provider only knows email + password, so the phone is turned into
 * an address that can never receive mail (ADR-0003). App and API must derive it the same way, hence it lives here.
 */
export const loginEmailFor = (phone: string): string =>
  `${PhoneSchema.parse(phone).slice(1)}@phone.drivenet.invalid`;

export const SendCodeBodySchema = z.object({ phone: PhoneSchema, purpose: CodePurposeSchema });
export const VerifyCodeBodySchema = SendCodeBodySchema.extend({ code: CodeSchema });
export const RegisterBodySchema = RegistrationProfileSchema.extend({
  ticket: z.string().min(1).max(256),
  password: PasswordSchema,
});
export const ResetPasswordBodySchema = z.object({
  ticket: z.string().min(1).max(256),
  password: PasswordSchema,
});
