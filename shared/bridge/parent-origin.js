/**
 * Origin of the page embedding this document, or '' when the referrer cannot tell.
 * A player that navigates inside its own iframe names itself as referrer; that says
 * nothing about the parent, so callers must fall back to a handshake.
 */
export function referrerOrigin(win) {
  let origin;
  try {
    origin = new URL(win.document.referrer).origin;
  } catch {
    return '';
  }
  if (origin !== win.location.origin || win.parent === win) return origin;
  try {
    return win.parent.location.origin === origin ? origin : '';
  } catch {
    return ''; // Cross-origin parent: this document replaced an earlier one of its own.
  }
}
