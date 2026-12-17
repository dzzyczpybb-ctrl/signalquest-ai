"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { flyerLink, saveFlyerContact } from "@/lib/dal/scans";
import { getUser } from "@/lib/dal/session";
import {
  createBusiness,
  deleteBusiness,
  loadWorkspace,
  saveChange,
  saveSharing,
} from "@/lib/dal/workspace";
import { isWithinLimit } from "@/lib/security/rate-limit";
import { deleteUser, passwordIsCorrect } from "@/lib/supabase/admin";
import { contactSchema, type FlyerLink } from "@/lib/scans/shared";
import { changeSchema, type ChangeOutcome } from "@/lib/workspace/changes";
import type { Workspace } from "@/lib/workspace/types";

// Anyone can call these directly, so each one checks its input here and checks
// who is asking in lib/dal.

/**
 * Far more than anyone types, so only a script reaches it. The error shows as
 * "couldn't reach the server", which keeps unsaved changes for another try.
 */
async function checkSaveLimit() {
  const user = await getUser();
  if (user && !(await isWithinLimit("save-change", user.id)))
    throw new Error("Too many changes");
}

export async function applyChange(input: unknown): Promise<ChangeOutcome> {
  const action = changeSchema.safeParse(input);
  if (action.success) {
    await checkSaveLimit();
    return saveChange(action.data);
  }

  const workspace = await loadWorkspace();
  if (!workspace) return { status: "signedOut" };
  return {
    status: "rejected",
    message: "We couldn't save that, because something in it wasn't valid.",
    workspace,
  };
}

/** The latest stored data, for a page that has been open a while. */
export async function latestWorkspace(): Promise<Workspace | null> {
  return loadWorkspace();
}

/** A test's scan code and counts. `create` makes one for a live test. */
export async function loadFlyer(
  experimentId: unknown,
  create: unknown,
): Promise<FlyerLink | null> {
  const id = z.uuid().safeParse(experimentId);
  if (!id.success || typeof create !== "boolean") return null;
  if (create) await checkSaveLimit();
  return flyerLink(id.data, create);
}

export async function setFlyerContact(
  experimentId: unknown,
  contact: unknown,
): Promise<boolean> {
  const id = z.uuid().safeParse(experimentId);
  const text = contactSchema.safeParse(contact);
  if (!id.success || !text.success) return false;
  await checkSaveLimit();
  return saveFlyerContact(id.data, text.data);
}

export interface WelcomeState {
  isDone?: boolean;
  errors?: { name?: string; serviceType?: string };
  message?: string;
  name?: string;
  serviceType?: string;
}

const welcomeSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Enter your business name.")
    .max(80, "Use 80 characters or fewer."),
  serviceType: z.string().trim().max(80, "Use 80 characters or fewer."),
});

export async function startBusiness(
  _: WelcomeState,
  form: FormData,
): Promise<WelcomeState> {
  if (!(await getUser())) redirect("/login");
  const typed = {
    name: String(form.get("name") ?? ""),
    serviceType: String(form.get("serviceType") ?? ""),
  };
  const parsed = welcomeSchema.safeParse(typed);
  if (!parsed.success) {
    const { fieldErrors } = z.flattenError(parsed.error);
    return {
      ...typed,
      errors: {
        name: fieldErrors.name?.[0],
        serviceType: fieldErrors.serviceType?.[0],
      },
    };
  }
  await checkSaveLimit();
  if (!(await createBusiness(parsed.data.name, parsed.data.serviceType)))
    return { ...typed, message: "We couldn't save that. Try again." };
  return { isDone: true };
}

export async function setSharing(shares: unknown): Promise<boolean> {
  const parsed = z.boolean().safeParse(shares);
  if (!parsed.success) return false;
  await checkSaveLimit();
  return saveSharing(parsed.data);
}

export async function deleteBusinessData(): Promise<boolean> {
  await checkSaveLimit();
  return deleteBusiness();
}

export interface DeleteAccountState {
  error?: string;
  isDone?: boolean;
}

export async function deleteAccount(
  _: DeleteAccountState,
  form: FormData,
): Promise<DeleteAccountState> {
  const user = await getUser();
  if (!user) return { error: "You've been signed out. Sign in and try again." };

  const password = form.get("password");
  if (typeof password !== "string" || !password)
    return { error: "Enter your password." };
  if (!(await isWithinLimit("confirm-password", user.id)))
    return { error: "Too many tries. Wait 15 minutes, then try again." };
  if (!(await passwordIsCorrect(user.email, password)))
    return { error: "That password isn't right." };

  const { error } = await deleteUser(user.id);
  if (error) {
    console.error(`Accounts: deletion failed (${error.code ?? "unknown"})`);
    return { error: "We couldn't delete your account. Try again." };
  }
  // The browser now leaves through /auth/sign-out. Clearing the session here
  // would send them to the sign-in page before they see that it worked.
  return { isDone: true };
}
