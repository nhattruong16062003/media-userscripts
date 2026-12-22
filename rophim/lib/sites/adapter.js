// The one contract between a RoPhim website and the userscripts. Modules outside
// `sites/` use these functions and never compare `kind`.

/**
 * A recognised watch page.
 * @typedef {object} Site
 * @property {string} kind  Id of its adapter.
 * @property {URL} url
 * @property {?HTMLIFrameElement} frame  Player iframe; absent when the page itself holds the player,
 *   which `player` then selects.
 */

/**
 * @typedef {object} RoPhimAdapter
 * @property {string} kind  Saved as `source` in history: never rename.
 * @property {(url: URL) => boolean} isWatch  Address of an episode.
 * @property {(url: URL) => string} filmSlug  Film part of a watch address.
 * @property {(page: {doc: Document, data: Document, url: URL, page: object, transition: ?object}) => ?object} detect
 *   Proof from the document's own structure and data, never from the hostname. `data` holds the
 *   embedded film data: the document itself, or the same address read again after in-app navigation.
 * @property {(site: Site, doc: Document) => ?object} context  Film, episode, season and translation being watched.
 * @property {(site: Site, context: object, win: Window) => Promise<?string>} nextURL
 *   Next episode of the same season and translation, or null.
 * @property {(row: object, page: {site, context, doc, url, win}) => Promise<?{url: string, lane: string}>} findEpisode
 *   A saved episode on this website.
 * @property {boolean} pageLoads  Episodes open by loading their page instead of swapping the iframe.
 * @property {(win: Window) => boolean} autoNext  Open the next episode when this one ends.
 * @property {(site: Site, doc: Document) => ?Element} [playerBox]  History controls go right after it.
 * @property {(change) => ?string} [keepSelection]  Applies translation/server to a fetched page; returns a failure status.
 * @property {(change) => void} [syncControls]  Copies the fetched episode's server controls into the live page.
 * @property {(link: Element, context: object) => boolean} [isOtherLane]  Link belongs to another translation.
 * @property {(doc: Document, context: object) => void} [rememberLane]  Stores the choice where the site reads it.
 */

const WATCH_PREFIX = '/xem-phim/';

/** The website's own "auto next" switch. */
function siteAutoNext(win) {
  try {
    return win.localStorage.getItem('autoNextEpisode') === 'true';
  } catch {
    return false;
  }
}

export const defineAdapter = (spec) =>
  Object.freeze({
    pageLoads: false,
    autoNext: siteAutoNext,
    isWatch: (url) => url.pathname.startsWith(WATCH_PREFIX),
    filmSlug: (url) =>
      url.pathname
        .slice(WATCH_PREFIX.length)
        .replace(/\.\d+$/, '')
        .replace(/-tap-\d+$/, ''),
    ...spec,
  });
