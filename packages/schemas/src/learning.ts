import { z } from "zod";

/** Licence category the progress belongs to; "B" covers B and B1. More are added with their content. */
export const LicenceCategorySchema = z.enum(["B"]);
export type LicenceCategory = z.infer<typeof LicenceCategorySchema>;

export const TicketIdSchema = z.coerce.number().int().positive();
export const ChoiceSchema = z.number().int().min(0).max(2);

export const AnswerBodySchema = z.object({ choice: ChoiceSchema });
export const SaveTicketBodySchema = z.object({ saved: z.boolean() });
export const ResetProgressBodySchema = z.object({ category: LicenceCategorySchema });
export const StartQuickTestBodySchema = z.object({ category: LicenceCategorySchema });

/** A road-sign number, or a range of numbers drawn as one sign ("1.4.1–1.4.6"). */
export const SignCodeSchema = z
  .string()
  .regex(/^\d{1,2}(\.\d{1,3}){1,3}(–\d{1,2}(\.\d{1,3}){1,3})?$/);
export const MarkSignBodySchema = z
  .object({ learned: z.boolean().optional(), saved: z.boolean().optional() })
  .refine((b) => b.learned !== undefined || b.saved !== undefined, {
    message: "learned or saved is required",
  });
export const AnswerSignBodySchema = z.object({ chosenCode: SignCodeSchema });
