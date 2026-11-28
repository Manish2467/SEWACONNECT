/** Full page navigation after an auth change (see AUTH_CHANGE in ../actions.ts). */
export function navigateWithFullReload(result: { data: { redirectTo: string } }) {
  window.location.assign(result.data.redirectTo);
}
