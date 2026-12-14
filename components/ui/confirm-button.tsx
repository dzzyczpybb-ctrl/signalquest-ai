"use client";

import {
  useId,
  useLayoutEffect,
  useRef,
  type ComponentProps,
  type ReactNode,
} from "react";
import { Button } from "./button";

/** A button that asks before doing something costly or hard to undo. */
export function ConfirmButton({
  children,
  title,
  message,
  confirmLabel,
  confirmVariant = "primary",
  beforeOpen,
  onConfirm,
  ...buttonProps
}: Omit<ComponentProps<typeof Button>, "onClick" | "title"> & {
  title: string;
  message: ReactNode;
  confirmLabel: string;
  confirmVariant?: ComponentProps<typeof Button>["variant"];
  /** Return false to stay on the page, for example if the form has errors. */
  beforeOpen?: () => boolean;
  onConfirm: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  // Next.js keeps hidden pages mounted, so close the dialog on the way out.
  useLayoutEffect(() => {
    const element = dialog.current;
    return () => element?.close();
  }, []);

  return (
    <>
      <Button
        {...buttonProps}
        onClick={() => {
          if (!beforeOpen || beforeOpen()) dialog.current?.showModal();
        }}
      >
        {children}
      </Button>
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-card border border-line bg-surface p-6 text-left text-ink backdrop:bg-black/50"
      >
        <h2 id={titleId} className="text-section font-semibold">
          {title}
        </h2>
        <div className="mt-2 text-muted">{message}</div>
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <Button variant="secondary" onClick={() => dialog.current?.close()}>
            Go back
          </Button>
          <Button
            variant={confirmVariant}
            onClick={() => {
              dialog.current?.close();
              onConfirm();
            }}
          >
            {confirmLabel}
          </Button>
        </div>
      </dialog>
    </>
  );
}
