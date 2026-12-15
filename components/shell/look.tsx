"use client";

import { Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";
import { LOOK_KEY, type Look } from "@/lib/look";

const listeners = new Set<() => void>();

const readLook = (): Look =>
  document.documentElement.dataset.look === "dark" ? "dark" : "light";

function setLook(look: Look) {
  document.documentElement.dataset.look = look;
  try {
    localStorage.setItem(LOOK_KEY, look);
  } catch {
    // It still changes for this visit.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** The look on screen now. The saved page is light until the browser takes over. */
export const useLook = (): Look =>
  useSyncExternalStore(subscribe, readLook, () => "light");

export function LookSwitch() {
  const look = useLook();
  const next = look === "dark" ? "light" : "dark";
  const Icon = look === "dark" ? Sun : Moon;
  return (
    <button
      type="button"
      aria-label={`Switch to ${next} mode`}
      onClick={() => setLook(next)}
      className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-button border border-line bg-surface transition duration-150 hover:border-muted/70 motion-safe:active:scale-95"
    >
      <Icon
        key={look}
        aria-hidden
        className="size-5 motion-safe:animate-turn-in"
      />
    </button>
  );
}
