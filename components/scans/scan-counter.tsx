"use client";

import { useEffect, useRef } from "react";
import { countPath, localDay } from "@/lib/scans/shared";

/**
 * Reports one scan after the page opens in a real browser. Link previews in
 * messaging apps don't run this, so they don't count. A reload the same day in
 * the same tab doesn't count again.
 */
export function ScanCounter({ token }: { token: string }) {
  const isSent = useRef(false);
  useEffect(() => {
    if (isSent.current) return;
    isSent.current = true;
    const day = localDay();
    const key = `sq-scanned:${token}:${day}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      // Private browsing can refuse storage. The server's limit still applies.
    }
    fetch(countPath(token), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ day }),
      keepalive: true,
    }).catch(() => {
      // A missed count isn't worth bothering a neighbor about.
    });
  }, [token]);
  return null;
}
