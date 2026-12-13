/**
 * Opens a page with a full reload instead of the router, so nothing from the
 * account that just ended stays in memory on a shared computer.
 */
export function loadFresh(path: string) {
  window.location.assign(path);
}

/** Clears the session of an account that was just deleted, then says so. */
export function leaveDeletedAccount() {
  const form = document.createElement("form");
  form.method = "post";
  form.action = "/auth/sign-out?deleted=1";
  document.body.append(form);
  form.submit();
}
