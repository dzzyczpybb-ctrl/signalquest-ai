import { z } from "zod";
import type { ScanSource } from "@/components/workspace/workspace-context";
import { todayIso } from "@/lib/format";
import { SAMPLE_PATH, contactSchema, type FlyerLink } from "@/lib/scans/shared";

/**
 * Scan codes in a demo. Nothing reaches a server: the code opens a made-up
 * sample page, and every scan is one the visitor added by pressing a button.
 */

const savedSchema = z.record(
  z.string(),
  z.object({
    contact: contactSchema,
    days: z.array(z.object({ day: z.iso.date(), scans: z.number().int().positive() })),
  }),
);
type Saved = z.infer<typeof savedSchema>;

export const demoScanKey = (slug: string) => `signalquest-demo-scans:${slug}`;

export function createDemoScans(
  slug: string,
  storage: Storage | null,
  origin: string,
): ScanSource & { clear(): void } {
  const key = demoScanKey(slug);
  let saved: Saved = {};
  try {
    const parsed = savedSchema.safeParse(JSON.parse(storage?.getItem(key) ?? "{}"));
    if (parsed.success) saved = parsed.data;
  } catch {
    // Unreadable data starts over.
  }

  function write(next: Saved) {
    saved = next;
    try {
      storage?.setItem(key, JSON.stringify(next));
    } catch {
      // Kept for this visit only.
    }
  }

  const linkFor = (id: string): FlyerLink | null =>
    saved[id] ? { url: `${origin}${SAMPLE_PATH}`, ...saved[id] } : null;

  return {
    isSimulated: true,
    async load(id, create) {
      if (!saved[id] && create) write({ ...saved, [id]: { contact: "", days: [] } });
      return linkFor(id);
    },
    async saveContact(id, contact) {
      const text = contactSchema.safeParse(contact);
      if (!text.success) return false;
      write({ ...saved, [id]: { days: saved[id]?.days ?? [], contact: text.data } });
      return true;
    },
    async simulate(id) {
      const entry = saved[id] ?? { contact: "", days: [] };
      const today = todayIso();
      const has = entry.days.some(({ day }) => day === today);
      const days = has
        ? entry.days.map((d) => (d.day === today ? { ...d, scans: d.scans + 1 } : d))
        : [...entry.days, { day: today, scans: 1 }];
      write({ ...saved, [id]: { ...entry, days } });
      return linkFor(id);
    },
    clear() {
      saved = {};
      try {
        storage?.removeItem(key);
      } catch {
        // Nothing to clear.
      }
    },
  };
}
