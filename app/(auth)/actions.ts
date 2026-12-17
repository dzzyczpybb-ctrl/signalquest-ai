"use server";

import { redirect } from "next/navigation";
import {
  emailSchema,
  fieldErrors,
  newPasswordSchema,
  type AuthFormState,
} from "@/lib/account/credentials";
import { getUser } from "@/lib/dal/session";
import { isWithinLimit, visitorAddress } from "@/lib/security/rate-limit";
import { siteUrl } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";

/** A missing or unexpected value becomes blank, which the checks turn down. */
function text(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
}

/** Logs the kind of problem only, never an email address or password. */
function logProblem(action: string, code: string | undefined) {
  console.error(`Accounts: ${action} failed (${code ?? "unknown"})`);
}

const TRY_LATER = "Something went wrong on our side. Try again in a few minutes.";
const TOO_MANY = "Too many tries. Wait a few minutes, then try again.";

export async function signUp(
  _: AuthFormState,
  form: FormData,
): Promise<AuthFormState> {
  const email = emailSchema.safeParse(text(form, "email"));
  const password = newPasswordSchema.safeParse(text(form, "password"));
  const typed = { email: text(form, "email") };
  if (!email.success || !password.success)
    return { ...typed, errors: fieldErrors({ email, password }) };
  if (!(await isWithinLimit("sign-up", await visitorAddress())))
    return { ...typed, message: TOO_MANY };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: email.data,
    password: password.data,
    options: { emailRedirectTo: `${siteUrl}/auth/callback` },
  });
  if (error) {
    logProblem("sign-up", error.code);
    switch (error.code) {
      case "weak_password":
        return {
          ...typed,
          errors: { password: "That password is too easy to guess. Try another." },
        };
      case "over_email_send_rate_limit":
      case "over_request_rate_limit":
        return { ...typed, message: TOO_MANY };
      case "email_address_not_authorized":
      case "email_address_invalid":
        return {
          ...typed,
          message: "We can't send email to that address yet. Try another one.",
        };
      case "signup_disabled":
        return {
          ...typed,
          message:
            "New accounts aren't open yet. Ask the person who gave you the access code.",
        };
      case "user_already_exists":
      case "email_exists":
        // Same answer as a new account, so nobody can look up who has one.
        break;
      default:
        return { ...typed, message: TRY_LATER };
    }
  }
  if (data.session) redirect("/app");
  return { ...typed, isDone: true };
}

export async function signIn(
  _: AuthFormState,
  form: FormData,
): Promise<AuthFormState> {
  const typed = { email: text(form, "email") };
  const email = emailSchema.safeParse(typed.email);
  const password = text(form, "password");
  if (!email.success || !password)
    return {
      ...typed,
      errors: {
        ...fieldErrors({ email }),
        password: password ? undefined : "Enter your password.",
      },
    };
  if (
    !(await isWithinLimit("sign-in", await visitorAddress())) ||
    !(await isWithinLimit("sign-in-account", email.data))
  )
    return { ...typed, message: TOO_MANY };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: email.data,
    password,
  });
  if (error) {
    switch (error.code) {
      case "invalid_credentials":
        return { ...typed, message: "That email and password don't match." };
      // Only shown when the password was right, so it reveals nothing new.
      case "email_not_confirmed":
        return {
          ...typed,
          message: "Confirm your email first. Open the link we sent you.",
        };
      case "over_request_rate_limit":
        return { ...typed, message: TOO_MANY };
      default:
        logProblem("sign-in", error.code);
        return { ...typed, message: TRY_LATER };
    }
  }
  redirect("/app");
}

export async function requestReset(
  _: AuthFormState,
  form: FormData,
): Promise<AuthFormState> {
  const typed = { email: text(form, "email") };
  const email = emailSchema.safeParse(typed.email);
  if (!email.success) return { ...typed, errors: fieldErrors({ email }) };
  // Both limits apply whether or not the address has an account.
  if (
    !(await isWithinLimit("reset-email", await visitorAddress())) ||
    !(await isWithinLimit("reset-email-account", email.data))
  )
    return { ...typed, message: TOO_MANY };

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email.data, {
    redirectTo: `${siteUrl}/auth/callback?next=reset`,
  });
  // An error can only happen for an address with an account, so the answer is
  // the same either way.
  if (error) logProblem("password reset email", error.code);
  return { ...typed, isDone: true };
}

export async function changePassword(
  _: AuthFormState,
  form: FormData,
): Promise<AuthFormState> {
  const password = newPasswordSchema.safeParse(text(form, "password"));
  if (!password.success) return { errors: fieldErrors({ password }) };

  // A borrowed, signed-in device isn't enough. They need the emailed link.
  const user = await getUser();
  if (!user?.isRecovering)
    return { message: "That reset link has expired. Ask for a new one." };
  if (!(await isWithinLimit("change-password", user.id)))
    return { message: TOO_MANY };

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: password.data });
  if (error) {
    switch (error.code) {
      case "same_password":
        return {
          errors: { password: "Choose a password you haven't used here before." },
        };
      case "weak_password":
        return {
          errors: { password: "That password is too easy to guess. Try another." },
        };
      default:
        logProblem("password change", error.code);
        return { message: TRY_LATER };
    }
  }
  // Anyone signed in with the old password is signed out.
  await supabase.auth.signOut({ scope: "others" });
  redirect("/app");
}
