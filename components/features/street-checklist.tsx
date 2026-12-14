"use client";

import { useState } from "react";
import { CheckboxField, SelectField, TextField } from "@/components/ui/fields";
import { formatDate, plural } from "@/lib/format";
import type { StreetShapes } from "@/lib/map/streets";

type Filter = "all" | "left" | "covered";

/** Every street in an area as tick boxes. Does the same job as tapping the map. */
export function StreetChecklist({
  shapes,
  dates,
  earlier,
  onToggle,
}: {
  shapes: StreetShapes;
  /** When each ticked street was covered. */
  dates: ReadonlyMap<string, string>;
  /** Streets covered before, when the ticks are only for a new shift. */
  earlier?: ReadonlyMap<string, string>;
  onToggle: (streetId: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const covered = earlier ?? dates;
  const shown = shapes.features.filter(
    ({ properties: { id, name } }) =>
      (filter === "all" || covered.has(id) === (filter === "covered")) &&
      name.toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <div className="space-y-3">
      <TextField
        label="Find a street"
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      <SelectField
        label="Show"
        value={filter}
        onChange={(event) => setFilter(event.target.value as Filter)}
      >
        <option value="all">All streets</option>
        <option value="left">Not covered yet</option>
        <option value="covered">Covered</option>
      </SelectField>
      <p role="status" className="text-sm text-muted">
        {plural(shown.length, "street")}
      </p>
      {shown.length > 0 && (
        <ul className="max-h-80 divide-y divide-line overflow-y-auto rounded-button border border-line">
          {shown.map(({ properties: { id, name } }) => {
            const date = dates.get(id);
            const day = date ?? earlier?.get(id);
            return (
              <li
                key={id}
                className="flex items-center justify-between gap-2 px-3"
              >
                <CheckboxField
                  label={name}
                  checked={date !== undefined}
                  onChange={() => onToggle(id)}
                />
                {day && (
                  <span className="shrink-0 text-sm text-muted">
                    {earlier && !date && "Last "}
                    {formatDate(day)}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
