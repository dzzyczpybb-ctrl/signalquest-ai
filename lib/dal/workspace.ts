import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { ChangeOutcome } from "@/lib/workspace/changes";
import { workspaceReducer, type WorkspaceAction } from "@/lib/workspace/reducer";
import { comparisonIsStale } from "@/lib/workspace/selectors";
import type { Workspace } from "@/lib/workspace/types";
import {
  fromBusiness,
  fromCandidates,
  fromComparison,
  fromNeighborhood,
  fromPlan,
  fromResult,
  fromShift,
  fromStreet,
  toWorkspace,
} from "./rows";
import { getUser } from "./session";

type Client = Awaited<ReturnType<typeof createClient>>;

const OUT_OF_DATE =
  "That change wasn't saved, because something here had already changed. This is your latest saved version.";
const DUPLICATE_AREA = "You already have an area with that name.";

/** Logs only the kind of problem. Details could contain what the owner typed. */
function logProblem(action: string, code: string | undefined) {
  console.error(`Database: ${action} failed (${code ?? "unknown"})`);
}

async function readWorkspace(
  supabase: Client,
  userId: string,
): Promise<Workspace | null> {
  const { data, error } = await supabase
    .from("businesses")
    .select(
      "*, street_marks, neighborhoods(*), recommendations(*), experiments(*, experiment_shifts(*), experiment_results(*))",
    )
    // Row level security already limits this. Asking twice costs nothing.
    .eq("owner_id", userId)
    .order("created_at", { referencedTable: "recommendations", ascending: false })
    .limit(1, { referencedTable: "recommendations" })
    .maybeSingle();
  if (error) {
    logProblem("loading a workspace", error.code);
    throw new Error("The workspace didn't load");
  }
  return data && toWorkspace(data);
}

/** The signed-in owner's data. Null before they have added their business. */
export async function loadWorkspace(): Promise<Workspace | null> {
  const user = await getUser();
  if (!user) return null;
  return readWorkspace(await createClient(), user.id);
}

/** Writes the part of `next` that the action changed. */
function write(supabase: Client, next: Workspace, action: WorkspaceAction) {
  const businessId = next.business.id;
  const experiment = (id: string) =>
    next.experiments.find((item) => item.id === id)!;

  switch (action.type) {
    case "saveBusiness":
      return supabase
        .from("businesses")
        .update(fromBusiness(next.business))
        .eq("id", businessId);
    case "setCandidates":
      return supabase
        .from("businesses")
        .update(fromCandidates(next.candidates))
        .eq("id", businessId);
    case "saveNeighborhood":
      return supabase
        .from("neighborhoods")
        .upsert(fromNeighborhood(businessId, action.neighborhood));
    case "compare":
      return supabase
        .from("recommendations")
        .insert(fromComparison(businessId, next.comparison!));
    case "savePlan":
    case "planTest":
      return supabase
        .from("experiments")
        .insert(fromPlan(businessId, experiment(action.experimentId)));
    case "startExperiment":
    case "cancelExperiment": {
      const { status, startDate, endDate } = experiment(action.id);
      return supabase
        .from("experiments")
        .update({ status, start_date: startDate, end_date: endDate })
        .eq("id", action.id);
    }
    case "saveShift":
      return supabase
        .from("experiment_shifts")
        .upsert(fromShift(businessId, action.id, action.shift));
    case "removeShift":
      return supabase
        .from("experiment_shifts")
        .delete()
        .eq("id", action.shiftId)
        .eq("experiment_id", action.id);
    case "saveDraftResult":
      return supabase.from("experiment_results").upsert({
        experiment_id: action.id,
        business_id: businessId,
        status: "draft",
        ...fromResult(action.result),
      });
    case "markStreets":
      return action.date === null
        ? supabase
            .from("covered_streets")
            .delete()
            .eq("business_id", businessId)
            .in("street_id", action.ids)
        : supabase.from("covered_streets").upsert(
            next.streets
              .filter(({ id }) => action.ids.includes(id))
              .map((street) => fromStreet(businessId, street)),
          );
    case "completeExperiment":
      return supabase.rpc("complete_experiment", {
        p_experiment_id: action.id,
        p_end_date: action.endDate,
        p_result: fromResult(action.result),
      });
  }
}

/**
 * Applies one change to what is stored, using the same rules as the screens.
 * Rankings and forecasts are worked out here, from stored data, so a browser
 * can't send its own numbers.
 */
export async function saveChange(
  action: WorkspaceAction,
): Promise<ChangeOutcome> {
  const user = await getUser();
  if (!user) return { status: "signedOut" };
  const supabase = await createClient();
  const current = await readWorkspace(supabase, user.id);
  if (!current) return { status: "signedOut" };

  const reject = (message: string, workspace = current): ChangeOutcome => ({
    status: "rejected",
    message,
    workspace,
  });

  const next = workspaceReducer(current, action);
  const isOutOfDate =
    next === current ||
    (action.type === "saveBusiness" &&
      action.business.id !== current.business.id) ||
    (action.type === "savePlan" && comparisonIsStale(current));
  if (isOutOfDate) return reject(OUT_OF_DATE);

  const { error } = await write(supabase, next, action);
  if (!error) return { status: "saved" };

  logProblem(action.type, error.code);
  // No code means the database couldn't be reached, so it's worth trying again.
  if (!error.code) throw new Error("The change didn't reach the database");
  const isDuplicateArea =
    action.type === "saveNeighborhood" && error.code === "23505";
  return reject(
    isDuplicateArea ? DUPLICATE_AREA : OUT_OF_DATE,
    (await readWorkspace(supabase, user.id)) ?? current,
  );
}

export async function createBusiness(
  name: string,
  serviceType: string,
): Promise<boolean> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("businesses")
    .insert({ name, service_type: serviceType });
  // 23505: they already have one, for example from another tab.
  if (!error || error.code === "23505") return true;
  logProblem("creating a business", error.code);
  return false;
}

/** Removes the business and everything in it, but keeps the sign-in. */
export async function deleteBusiness(): Promise<boolean> {
  const user = await getUser();
  if (!user) return false;
  const supabase = await createClient();
  const { error } = await supabase
    .from("businesses")
    .delete()
    .eq("owner_id", user.id);
  if (error) logProblem("deleting a business", error.code);
  return !error;
}

/** Whether the owner agreed to share anonymized results. Off unless they said yes. */
export async function loadSharing(): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("sharing_consent")
    .select("shares_anonymized_results")
    .maybeSingle();
  if (error) logProblem("loading the sharing choice", error.code);
  return data?.shares_anonymized_results ?? false;
}

export async function saveSharing(shares: boolean): Promise<boolean> {
  const user = await getUser();
  if (!user) return false;
  const supabase = await createClient();
  const { data: business } = await supabase
    .from("businesses")
    .select("id")
    .eq("owner_id", user.id)
    .maybeSingle();
  if (!business) return false;
  const { error } = await supabase.from("sharing_consent").upsert({
    business_id: business.id,
    shares_anonymized_results: shares,
    updated_at: new Date().toISOString(),
  });
  if (error) logProblem("saving the sharing choice", error.code);
  return !error;
}
