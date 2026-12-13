import { z } from "zod";

export const MIN_PASSWORD = 10;

/** Long is what makes a password strong, so there are no symbol rules. */
export const newPasswordSchema = z
  .string()
  .min(MIN_PASSWORD, `Use at least ${MIN_PASSWORD} characters.`)
  // The password service ignores anything past 72 bytes.
  .refine(
    (password) => new TextEncoder().encode(password).length <= 72,
    "Use 72 characters or fewer.",
  );

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, "Enter a valid email address.")
  .pipe(z.email("Enter a valid email address."));

export interface AuthFormState {
  errors?: { email?: string; password?: string };
  /** A problem with the whole form. */
  message?: string;
  /** Kept so the owner doesn't have to type it again. */
  email?: string;
  isDone?: boolean;
}

/** The first problem with each field, or undefined if there are none. */
export function fieldErrors(fields: {
  email?: z.ZodSafeParseResult<string>;
  password?: z.ZodSafeParseResult<string>;
}): AuthFormState["errors"] {
  const email = fields.email?.error?.issues[0].message;
  const password = fields.password?.error?.issues[0].message;
  return email || password ? { email, password } : undefined;
}
