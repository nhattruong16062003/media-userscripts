// Recognises the film page being watched, including after in-app navigation, when the
// document still embeds the previous page's data. The address is then read again and
// parsed inertly; no fetched script runs.
import { commitWatchSite, detectSite, isWatchURL } from './sites.js';

const FRAME = '.player-ratio iframe#embed-player';
const MAX_ATTEMPTS = 3;
const RETRY_DELAY = 5000;
const SETTLE_TIME = 1500; // Let the site render its own player first.
const MAX_SIZE = 3_000_000;

/** @param onLoaded  Called when newly read data may identify the page. */
export function createSiteReader(win, page, onLoaded) {
  const doc = win.document;
  let request = null,
    disposed = false;

  const newRequest = (key, href) => ({
    key,
    href,
    attempts: 0,
    nextAt: Date.now() + SETTLE_TIME,
    data: null,
    site: null,
  });

  async function load(current, frame) {
    current.attempts++;
    current.nextAt = Infinity;
    try {
      const response = await win.fetch(current.href, { credentials: 'same-origin' });
      const html = response.ok ? await response.text() : '';
      if (disposed || request !== current || !html || html.length > MAX_SIZE) return;
      const parsed = new win.DOMParser().parseFromString(html, 'text/html');
      const found = detectSite(parsed, current.href);
      if (frame?.isConnected && found?.frame?.src === frame.src) {
        current.site = found;
        commitWatchSite(doc, found);
      } else current.data = parsed;
      onLoaded();
    } catch {
      /* Retried below while attempts remain. */
    } finally {
      current.nextAt = Date.now() + RETRY_DELAY * current.attempts;
    }
  }

  return {
    read() {
      const { href } = win.location;
      const site = detectSite(doc, href, page);
      if (site || !isWatchURL(href)) return site;
      const frame = doc.querySelector(FRAME);
      const key = href + '|' + (frame?.src || '');
      if (request?.key !== key) request = newRequest(key, href);
      if (request.site) return { ...request.site, frame };
      const reread = request.data && detectSite(doc, href, page, request.data);
      if (reread) return reread;
      if (typeof win.fetch === 'function' && request.attempts < MAX_ATTEMPTS && Date.now() >= request.nextAt)
        load(request, frame);
      return null;
    },
    dispose() {
      disposed = true;
    },
  };
}
