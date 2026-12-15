import {
  rankCandidates,
  type BusinessEconomics,
  type RankedCandidate,
} from "@/lib/engine";
import { activeExperiment } from "./selectors";
import type {
  Business,
  Experiment,
  ExperimentResult,
  LabCandidate,
  Neighborhood,
  Shift,
  Workspace,
} from "./types";

export type WorkspaceAction =
  | { type: "saveBusiness"; business: Business }
  | { type: "saveNeighborhood"; neighborhood: Neighborhood }
  | { type: "setCandidates"; candidates: LabCandidate[] }
  | { type: "compare"; at: string }
  | {
      type: "savePlan";
      candidateId: string;
      experimentId: string;
      promoCode: string;
      at: string;
    }
  /** Plans one test set up step by step, checked on its own. */
  | {
      type: "planTest";
      candidate: LabCandidate;
      ideaId: string;
      experimentId: string;
      promoCode: string;
      at: string;
    }
  | { type: "startExperiment"; id: string; date: string }
  | { type: "cancelExperiment"; id: string; date: string }
  | { type: "saveShift"; id: string; shift: Shift }
  | { type: "removeShift"; id: string; shiftId: string }
  | { type: "saveDraftResult"; id: string; result: ExperimentResult }
  /**
   * Marks streets as covered on a day, or clears them when `date` is null. A
   * street covered twice keeps the later day.
   */
  | { type: "markStreets"; ids: string[]; date: string | null }
  | {
      type: "completeExperiment";
      id: string;
      result: ExperimentResult;
      endDate: string;
    };

/** Replaces the item with the same id, or adds it. */
function upsert<T extends { id: string }>(items: T[], item: T): T[] {
  return items.some(({ id }) => id === item.id)
    ? items.map((existing) => (existing.id === item.id ? item : existing))
    : [...items, item];
}

/** Applies `change` only if the experiment is in one of the allowed statuses. */
function changeExperiment(
  state: Workspace,
  id: string,
  allowed: Experiment["status"][],
  change: (experiment: Experiment) => Partial<Experiment>,
): Workspace {
  const target = state.experiments.find((experiment) => experiment.id === id);
  if (!target || !allowed.includes(target.status)) return state;
  return {
    ...state,
    experiments: upsert(state.experiments, { ...target, ...change(target) }),
  };
}

/** Adds a planned experiment with its forecast frozen. */
function addPlan(
  state: Workspace,
  plan: {
    planned: LabCandidate;
    ranked: RankedCandidate;
    economics: BusinessEconomics;
    ruleVersion: string;
    experimentId: string;
    promoCode: string;
    at: string;
    idea?: string;
  },
): Workspace {
  const { planned, ranked } = plan;
  const experiment: Experiment = {
    id: plan.experimentId,
    channel: planned.channel,
    neighborhoodId: planned.neighborhoodId,
    neighborhoodName:
      state.neighborhoods.find(({ id }) => id === planned.neighborhoodId)
        ?.name ?? "Unknown area",
    status: "planned",
    createdAt: plan.at,
    startDate: null,
    endDate: null,
    promoCode: plan.promoCode,
    forecast: {
      ruleVersion: plan.ruleVersion,
      economics: plan.economics,
      // Ranked candidates always have both costs.
      marketingSpendCents: planned.marketingSpendCents!,
      extraCostsCents: planned.extraCostsCents!,
      plannedExposure: planned.plannedExposure,
      evaluation: ranked.evaluation,
      ...(plan.idea && { idea: plan.idea }),
    },
    shifts: [],
    result: null,
  };
  return { ...state, experiments: [...state.experiments, experiment] };
}

/**
 * Every change a workspace allows. A change that breaks a rule (a second active
 * experiment, editing finished results) leaves the workspace as it was.
 */
export function workspaceReducer(
  state: Workspace,
  action: WorkspaceAction,
): Workspace {
  switch (action.type) {
    case "saveBusiness":
      return { ...state, business: action.business };

    case "saveNeighborhood": {
      const { id, mapZoneId } = action.neighborhood;
      const isZoneTaken =
        mapZoneId !== null &&
        state.neighborhoods.some(
          (area) => area.mapZoneId === mapZoneId && area.id !== id,
        );
      if (isZoneTaken) return state;
      return {
        ...state,
        neighborhoods: upsert(state.neighborhoods, action.neighborhood),
      };
    }

    case "setCandidates":
      return { ...state, candidates: action.candidates };

    case "compare": {
      const { economics, limits } = state.business;
      const { candidates } = state;
      return {
        ...state,
        comparison: {
          createdAt: action.at,
          economics,
          limits,
          candidates,
          result: rankCandidates({ economics, limits, candidates }),
        },
      };
    }

    case "savePlan": {
      const { comparison } = state;
      const ranked = comparison?.result.ranked.find(
        ({ candidate }) => candidate.id === action.candidateId,
      );
      const planned = comparison?.candidates.find(
        ({ id }) => id === action.candidateId,
      );
      if (!comparison || !ranked || !planned || activeExperiment(state))
        return state;
      return addPlan(state, {
        planned,
        ranked,
        economics: comparison.economics,
        ruleVersion: comparison.result.ruleVersion,
        experimentId: action.experimentId,
        promoCode: action.promoCode,
        at: action.at,
      });
    }

    case "planTest": {
      const { economics, limits } = state.business;
      const planned = action.candidate;
      const result = rankCandidates({ economics, limits, candidates: [planned] });
      const [ranked] = result.ranked;
      const hasArea = state.neighborhoods.some(
        ({ id }) => id === planned.neighborhoodId,
      );
      if (!ranked || !hasArea || activeExperiment(state)) return state;
      return addPlan(state, {
        planned,
        ranked,
        economics,
        ruleVersion: result.ruleVersion,
        experimentId: action.experimentId,
        promoCode: action.promoCode,
        at: action.at,
        idea: action.ideaId,
      });
    }

    case "startExperiment":
      return changeExperiment(state, action.id, ["planned"], () => ({
        status: "running",
        startDate: action.date,
      }));

    case "cancelExperiment":
      return changeExperiment(
        state,
        action.id,
        ["planned", "running"],
        ({ startDate }) => ({
          status: "cancelled",
          endDate: startDate ? action.date : null,
        }),
      );

    case "saveShift":
      return changeExperiment(state, action.id, ["running"], ({ shifts }) => ({
        shifts: upsert(shifts, action.shift),
      }));

    case "removeShift":
      return changeExperiment(state, action.id, ["running"], ({ shifts }) => ({
        shifts: shifts.filter(({ id }) => id !== action.shiftId),
      }));

    case "saveDraftResult":
      return changeExperiment(state, action.id, ["running"], () => ({
        result: { ...action.result, status: "draft" },
      }));

    case "markStreets": {
      const { ids, date } = action;
      if (ids.length === 0) return state;
      const days = new Map(
        state.streets.map((street) => [street.id, street.date]),
      );
      for (const id of ids) {
        const before = days.get(id);
        if (!date) days.delete(id);
        else if (!before || before < date) days.set(id, date);
      }
      return {
        ...state,
        streets: Array.from(days, ([id, date]) => ({ id, date })),
      };
    }

    case "completeExperiment": {
      const { startDate } =
        state.experiments.find(({ id }) => id === action.id) ?? {};
      if (!startDate || action.endDate < startDate) return state;
      return changeExperiment(state, action.id, ["running"], () => ({
        status: "completed",
        endDate: action.endDate,
        result: { ...action.result, status: "final" },
      }));
    }
  }
}
