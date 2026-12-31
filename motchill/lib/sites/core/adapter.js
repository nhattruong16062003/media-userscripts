// The one contract between a website and the rest of the userscripts.
// Everything outside `adapters/` asks an adapter what it can do; nothing
// outside `adapters/` may compare site ids.
import { url } from './url.js';

/**
 * @typedef {object} SiteAdapter
 *
 * Identity
 * @property {string} id  Stored in saved history and sent between frames: never rename.
 * @property {(page: PageSignals) => boolean} detect  Proof from DOM/assets/route, never from the hostname.
 *
 * Addresses (receive a parsed URL)
 * @property {(target: URL) => ?{slug: string, episode: string, path: string}} watchRoute
 * @property {(target: URL) => ?{slug: string, path: string, isWatch: boolean}} detailRoute
 * @property {?{path: string, param: string}} search  Search page used when the site has no search form.
 * @property {boolean} episodeInQuery  Episodes share one path and differ only by query string.
 * @property {boolean} fullIsFirstEpisode  A single "Full" entry is addressed as episode 1.
 *
 * Page content
 * @property {{selector: string, position: 'before'|'prepend', exclude?: string}[]} home  Where history goes, best first.
 * @property {boolean} historyInMenu  The site's menu has room for the history link.
 * @property {{selector: string, itemClass: string}} [historyDrawer]  Separate mobile menu list.
 * @property {string} [historyCss]  Theme adjustments for the history section or menu.
 * @property {string} [playerCss]  Theme adjustments for the player shell and managed pages.
 * @property {boolean} [homeFallback]  False when mounting in main/body before the layout exists would be wrong.
 * @property {string} episodeLinks  Selector of links to sibling episodes.
 * @property {string} [detailLinks]  Selector covering every translation tab, if wider than `episodeLinks`.
 * @property {(ctx) => object} [read]  Replaces the generic watch-page reader.
 * @property {(ctx) => object} [readDetail]  Replaces the generic detail reader.
 * @property {(ctx) => ?object} [nextEpisode]  Next episode when it is not a link in `episodeLinks`.
 * @property {(slug, doc, pageUrl) => ?object} [filmData]  Structured film data embedded by the framework.
 * @property {(ctx) => ?object} [selectVariant]  Translation/next taken from `filmData`.
 * @property {(ctx) => object[]} [extraEpisodes]  Episodes that exist only in `filmData`.
 * @property {(target: URL, link: ?Element) => string} [linkLanguage]  Translation named by an episode link.
 * @property {(ctx) => ?Element} [currentEpisode]  Find the playing link, or null to avoid guessing the next group.
 * @property {(node: Element) => string} [episodeLabel]  Label when the link contains duplicate responsive text.
 * @property {(doc: Document, page: object) => void} [syncEpisode]  Refresh theme controls after a switch.
 * @property {(names, doc) => object} [cleanNames]  Removes site branding from film names.
 * @property {(doc) => string} [yearText]
 * @property {(doc) => string} [poster]  When the page has no og:image.
 * @property {(card: ?Element) => string} [cardYear]
 * @property {(query, signal) => Promise<object[]>} [searchCatalog]  JSON search, tried before the search page.
 *
 * Servers
 * @property {ServerRules} servers
 *
 * Playback
 * @property {boolean} supported  False only for pages we could not identify.
 * @property {string} playButton  Poster button that must be clicked before the player exists.
 * @property {{root: string, css?: string}} nativePlayer  The site's own HTML5 player: its box, and CSS hiding its controls.
 * @property {boolean} needsPageLoad  Episodes can only be opened by loading their page: it breaks out of
 *   iframes, or its application pins the source.
 * @property {boolean} lockable  The site's own JW player supports our screen lock.
 * @property {boolean} nativeCompletion  Site navigates by itself when a video completes.
 * @property {(doc: Document) => void} [stopAutoNext]  Turns off the site's own switch that leaves before the end.
 * @property {(message: unknown) => boolean} [isCompletionMessage]  Native player completion handled by the episode machine.
 * @property {string} embedFrame  Player iframe that may change episode by changing `src`.
 * @property {string} [nativeStartupFrame]  Keep this player interactive until custom controls are available.
 * @property {(source: URL) => boolean} [shellEmbed]  Use parent controls and swap verified embeds inside a stable fullscreen shell.
 * @property {(node: Element, selected: boolean) => void} [markServer]  Reflect the selected shell embed on cloned server buttons.
 * @property {boolean} spaEpisodeLinks  Clicking an episode link swaps the player without a page load.
 * @property {string} legacyPositionKey  Site's own resume key that collides between films.
 * @property {boolean} directSource  An original film page worth linking to when another site embeds it.
 * @property {boolean} wrapper  Only embeds another Motchill site.
 *
 * Advertising
 * @property {{css?: string, prepare?: () => void}} ads
 */

/**
 * @typedef {object} ServerRules
 * @property {string} [buttons]  Selector of real server buttons.
 * @property {string} [containers]  Comma-separated candidates for the element holding them.
 * @property {(doc) => Element[]} [nodes]  Replaces `buttons`.
 * @property {(doc) => ?Element} [container]  Replaces `containers`.
 * @property {(node) => string} [label]  When the button text says more than the server's name.
 * @property {(title, node, doc) => boolean} [accepts]
 * @property {(node, doc) => ?boolean} [selected]
 * @property {(node, title, doc, pageUrl) => string} [source]
 * @property {(doc) => string} [kind]
 * @property {(doc, pageUrl) => object[]} [translations]  Replaces the generic language list.
 * @property {boolean} [areRoutes]  Each server/translation is its own episode URL.
 */

const DEFAULTS = {
  supported: true,
  search: null,
  historyInMenu: true,
  episodeInQuery: false,
  fullIsFirstEpisode: false,
  episodeLinks: '',
  servers: {},
  playButton: '',
  nativePlayer: null,
  needsPageLoad: false,
  lockable: false,
  nativeCompletion: false,
  embedFrame: '',
  spaEpisodeLinks: false,
  legacyPositionKey: '',
  directSource: false,
  wrapper: false,
  ads: {},
  watchRoute: () => null,
  detailRoute: () => null,
};
const FALLBACK_HOME = [
  { selector: 'main', position: 'prepend' },
  { selector: 'body', position: 'prepend' },
];

/** @param {Partial<SiteAdapter> & {id: string, detect: Function}} spec @returns {SiteAdapter} */
export function defineSite(spec) {
  if (!spec.id || typeof spec.detect !== 'function') throw new Error('A site adapter needs an id and detect()');
  const home = [...(spec.home || []), ...(spec.homeFallback === false ? [] : FALLBACK_HOME)];
  return Object.freeze({ ...DEFAULTS, ...spec, home });
}

/** Some themes print `https://site//xem-phim/…`; the server treats it as one slash. */
function address(value, base) {
  const target = url(value, base);
  if (target) target.pathname = target.pathname.replace(/\/{2,}/g, '/');
  return target;
}

export function watchRoute(adapter, value, base = location.href) {
  const target = address(value, base);
  return target ? adapter.watchRoute(target) || null : null;
}
export function detailRoute(adapter, value, base = location.href) {
  const target = address(value, base);
  return target ? adapter.detailRoute(target) || null : null;
}
/** Route helper for the common `/prefix/<slug>/<episode>` shapes. */
export const pathRoute = (pattern) => (target) => {
  const match = target.pathname.match(pattern);
  return match ? { slug: match[1], episode: match[2], path: target.pathname } : null;
};
export const pathDetail =
  (pattern, isWatch = false) =>
  (target) => {
    const match = target.pathname.match(pattern);
    return match ? { slug: match[1], path: target.pathname, isWatch } : null;
  };
