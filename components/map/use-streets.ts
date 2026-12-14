"use client";

import { useEffect, useState } from "react";
import { loadStreets, type StreetShapes } from "@/lib/map/streets";

/** The streets in one area, once they arrive. Null means none are needed yet. */
export function useStreets(areaId: string | null): {
  shapes: StreetShapes | null;
  hasFailed: boolean;
} {
  const [result, setResult] = useState<{
    areaId: string;
    shapes: StreetShapes | null;
  } | null>(null);
  useEffect(() => {
    if (!areaId) return;
    let isGone = false;
    const finish = (shapes: StreetShapes | null) => {
      if (!isGone) setResult({ areaId, shapes });
    };
    loadStreets(areaId).then(finish, () => finish(null));
    return () => {
      isGone = true;
    };
  }, [areaId]);

  const isCurrent = result !== null && result.areaId === areaId;
  return {
    shapes: isCurrent ? result.shapes : null,
    hasFailed: isCurrent && result.shapes === null,
  };
}
