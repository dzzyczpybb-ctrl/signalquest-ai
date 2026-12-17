"use client";

import { useState } from "react";
import { deleteBusinessData, setSharing } from "@/app/app/actions";
import { ButtonLink } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Alert, Card, SectionTitle } from "@/components/ui/display";
import { CheckboxField } from "@/components/ui/fields";
import { DeleteAccount } from "./delete-account";
import { loadFresh } from "./load-fresh";
import { SignOutButton } from "./sign-out-button";
import { TextLink } from "./text-link";

function Sharing({ initial }: { initial: boolean }) {
  const [shares, setShares] = useState(initial);
  const [status, setStatus] = useState<"" | "saving" | "saved" | "failed">("");

  async function change(next: boolean) {
    setShares(next);
    setStatus("saving");
    const isSaved = await setSharing(next).catch(() => false);
    if (!isSaved) setShares(!next);
    setStatus(isSaved ? "saved" : "failed");
  }

  return (
    <Card labelledBy="sharing-title">
      <SectionTitle id="sharing-title">Sharing</SectionTitle>
      <p className="mt-1 max-w-prose text-muted">
        One day, results from similar businesses could improve everyone&apos;s
        estimates. That doesn&apos;t exist yet, and nothing is shared today.
        We&apos;d tell you exactly what&apos;s included, and ask again, before it
        starts. <TextLink href="/terms">Read what we keep about you</TextLink>
      </p>
      <div className="mt-2">
        <CheckboxField
          label="I'm open to sharing my results anonymously"
          checked={shares}
          onChange={change}
        />
      </div>
      <div role="status">
        {status === "saved" && <p className="text-muted">Saved.</p>}
      </div>
      {status === "failed" && (
        <Alert tone="error">That wasn&apos;t saved. Try again.</Alert>
      )}
    </Card>
  );
}

export function AccountSettings({
  email,
  sharesResults,
}: {
  email: string;
  sharesResults: boolean;
}) {
  const [deleteFailed, setDeleteFailed] = useState(false);

  async function removeData() {
    const isDeleted = await deleteBusinessData().catch(() => false);
    if (isDeleted) loadFresh("/app/welcome");
    else setDeleteFailed(true);
  }

  return (
    <div className="mt-6 space-y-6">
      <Card labelledBy="account-title">
        <SectionTitle id="account-title">Account</SectionTitle>
        <p className="mt-1 break-words text-muted">Signed in as {email}</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <ButtonLink href="/forgot-password" variant="secondary">
            Change password
          </ButtonLink>
          <SignOutButton variant="secondary" />
        </div>
      </Card>

      <Sharing initial={sharesResults} />

      <Card labelledBy="delete-title">
        <SectionTitle id="delete-title">Delete your data</SectionTitle>
        <p className="mt-1 max-w-prose text-muted">
          This removes your business, areas, tests and results, but keeps your
          sign-in so you can start over.
        </p>
        <div className="mt-4">
          <ConfirmButton
            variant="secondary"
            title="Delete all your data?"
            message="This removes your business, areas, tests and results. You can't undo it."
            confirmLabel="Delete my data"
            confirmVariant="danger"
            onConfirm={removeData}
          >
            Delete my data
          </ConfirmButton>
        </div>
        {deleteFailed && (
          <Alert tone="error" className="mt-4">
            Your data wasn&apos;t deleted. Try again.
          </Alert>
        )}

        <div className="mt-6 border-t border-line pt-6">
          <h3 className="font-semibold">Delete your account</h3>
          <p className="mt-1 max-w-prose text-muted">
            This removes your sign-in and everything above, straight away. You
            can&apos;t undo it.
          </p>
          <DeleteAccount />
        </div>
      </Card>
    </div>
  );
}
