// Single-page sites embed film data only in the first document they load. After an
// in-app navigation the same address must be read again to get its data.

/**
 * The browser's fetch, captured at document-start: theme OPhim later declares a global
 * `function fetch(){return;…}` for its search box, replacing window.fetch.
 */
export const nativeFetch = typeof window.fetch === 'function' ? window.fetch.bind(window) : null;

const RETRY_DELAY = 5000;
const MAX_SIZE = 3_000_000;
let current = { href: '', doc: null, retryAt: 0 };

/** HTML of the live page's address, or null until it has loaded. Never used for other documents. */
export function refetchedPage(doc, pageUrl) {
  if (doc !== document || pageUrl !== location.href || !nativeFetch) return null;
  if (current.href !== pageUrl) current = { href: pageUrl, doc: null, retryAt: 0 };
  if (!current.doc && Date.now() >= current.retryAt) load(current);
  return current.doc;
}

async function load(request) {
  request.retryAt = Infinity;
  try {
    const response = await nativeFetch(request.href, { credentials: 'same-origin' });
    const html = response.ok ? await response.text() : '';
    if (html && html.length <= MAX_SIZE) request.doc = new DOMParser().parseFromString(html, 'text/html');
  } catch (_) {
    /* Thử lại ở lần đọc sau. */
  }
  if (!request.doc) request.retryAt = Date.now() + RETRY_DELAY;
}
