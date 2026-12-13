import type { ComponentProps } from "react";
import { Button } from "@/components/ui/button";

export function SignOutButton(
  props: Pick<ComponentProps<typeof Button>, "variant" | "className">,
) {
  return (
    <form action="/auth/sign-out" method="post">
      <Button type="submit" {...props}>
        Sign out
      </Button>
    </form>
  );
}
