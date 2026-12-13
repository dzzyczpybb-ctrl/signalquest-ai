/**
 * Opens a page with a full reload instead of the router, so nothing it
 * remembered about the account before this is used or left in memory.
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
