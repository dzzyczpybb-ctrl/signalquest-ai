"use client";

import { Pencil, Plus, Search } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Badge, Card, EmptyState, SectionTitle } from "@/components/ui/display";
import { NumberField, TextAreaField, TextField } from "@/components/ui/fields";
import { PageHeader } from "@/components/workspace/page-header";
import { useWorkspace } from "@/components/workspace/workspace-context";
import { plural } from "@/lib/format";
import { newId } from "@/lib/id";
import { knownTotal } from "@/lib/workspace/selectors";
import type { Neighborhood, Workspace } from "@/lib/workspace/types";
import { CoverageMap } from "./coverage-map";

function pastTests(state: Workspace, neighborhoodId: string): string {
  const tests = state.experiments.filter(
    (experiment) =>
      experiment.status === "completed" &&
      experiment.neighborhoodId === neighborhoodId,
  );
  if (tests.length === 0) return "No tests yet";
  const { total, missing } = knownTotal(
    tests.map(({ result }) => result?.payingCustomers ?? null),
  );
  if (total === null)
    return `${plural(tests.length, "test")}, new customers unknown`;
  return `${plural(tests.length, "test")}, ${plural(total, "new customer")}${
    missing > 0 ? " (some results unknown)" : ""
  }`;
}

function NeighborhoodForm({
  initial,
  otherNames,
  onSave,
  onCancel,
}: {
  initial: Neighborhood;
  otherNames: string[];
  onSave: (neighborhood: Neighborhood) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState(initial);
  const [error, setError] = useState<string>();

  function submit(event: FormEvent) {
    event.preventDefault();
    const name = draft.name.trim();
    if (!name) return setError("Enter a name.");
    if (otherNames.includes(name.toLowerCase()))
      return setError("You already have an area with this name.");
    onSave({ ...draft, name, notes: draft.notes.trim() });
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Area name"
          value={draft.name}
          maxLength={80}
          autoFocus
          error={error}
          onChange={(event) => setDraft({ ...draft, name: event.target.value })}
        />
        <NumberField
          label="Homes in the area (optional)"
          hint="Leave blank if you don't know."
          value={draft.households}
          onChange={(households) => setDraft({ ...draft, households })}
        />
      </div>
      <TextAreaField
        label="Notes (optional)"
        hint="What you know about the area as a whole. Don't add names or street addresses."
        value={draft.notes}
        maxLength={500}
        onChange={(event) => setDraft({ ...draft, notes: event.target.value })}
      />
      <div className="flex flex-wrap gap-3">
        <Button type="submit">Save area</Button>
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

export function NeighborhoodsView() {
  const { state, dispatch } = useWorkspace();
  const [query, setQuery] = useState("");
  /** Id of the area being edited, or "new". */
  const [editing, setEditing] = useState<string | null>(null);

  const { neighborhoods } = state;
  const matches = neighborhoods.filter(({ name, notes }) =>
    `${name} ${notes}`.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const save = (neighborhood: Neighborhood) => {
    dispatch({ type: "saveNeighborhood", neighborhood });
    setEditing(null);
  };
  const namesExcept = (id: string) =>
    neighborhoods
      .filter((area) => area.id !== id)
      .map(({ name }) => name.toLowerCase());

  return (
    <>
      <PageHeader title="Neighborhood Explorer">
        Keep track of the areas you could market to, and what you&apos;ve
        learned about each one.
      </PageHeader>

      <div className="space-y-6">
        <CoverageMap />

        <SectionTitle id="your-areas">Your areas</SectionTitle>
        {editing === "new" ? (
          <Card labelledBy="new-area">
            <SectionTitle id="new-area" className="mb-4">
              Add an area
            </SectionTitle>
            <NeighborhoodForm
              initial={{
                id: newId(),
                name: "",
                notes: "",
                households: null,
                excluded: false,
                mapZoneId: null,
              }}
              otherNames={namesExcept("")}
              onSave={save}
              onCancel={() => setEditing(null)}
            />
          </Card>
        ) : (
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="relative w-full sm:w-80">
              <TextField
                label="Search your areas"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
              <Search
                aria-hidden
                className="pointer-events-none absolute right-3 bottom-3 size-5 text-muted"
              />
            </div>
            <Button onClick={() => setEditing("new")}>
              <Plus aria-hidden className="size-4" />
              Add an area by hand
            </Button>
          </div>
        )}

        <p role="status" className="sr-only">
          {query && plural(matches.length, "area")}
        </p>

        {neighborhoods.length === 0 ? (
          editing !== "new" && (
            <EmptyState title="No areas yet">
              Choose one on the map, or add your own.
            </EmptyState>
          )
        ) : matches.length === 0 ? (
          <EmptyState title={`Nothing matches "${query}"`}>
            Try a different word, or add it as a new area.
          </EmptyState>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2">
            {matches.map((area) => (
              <Card as="li" key={area.id}>
                {editing === area.id ? (
                  <NeighborhoodForm
                    initial={area}
                    otherNames={namesExcept(area.id)}
                    onSave={save}
                    onCancel={() => setEditing(null)}
                  />
                ) : (
                  <div className="flex h-full flex-col">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <SectionTitle>{area.name}</SectionTitle>
                      {area.excluded && <Badge>Not using</Badge>}
                    </div>
                    <p className="mt-1 text-sm text-muted">
                      {area.households === null
                        ? "Number of homes unknown"
                        : `About ${plural(area.households, "home")}`}{" "}
                      · {pastTests(state, area.id)}
                    </p>
                    {area.notes && <p className="mt-3">{area.notes}</p>}
                    <div className="mt-auto flex flex-wrap gap-2 pt-4">
                      <Button
                        variant="secondary"
                        aria-label={`Edit ${area.name}`}
                        onClick={() => setEditing(area.id)}
                      >
                        <Pencil aria-hidden className="size-4" />
                        Edit
                      </Button>
                      <Button
                        variant="quiet"
                        aria-label={`${area.excluded ? "Use" : "Stop using"} ${area.name}`}
                        onClick={() =>
                          dispatch({
                            type: "saveNeighborhood",
                            neighborhood: { ...area, excluded: !area.excluded },
                          })
                        }
                      >
                        {area.excluded ? "Use this area" : "Stop using"}
                      </Button>
                    </div>
                  </div>
                )}
              </Card>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
