// Registry of RoPhim websites. The first adapter whose detect() proves its source wins.
// Adding a website: write sites/<name>.js, then add it to ADAPTERS. See docs/ADDING-A-SITE.md.
import { safeURL } from './core.js';
import { apiphim } from './sites/apiphim.js';
import { artStage } from './sites/art-stage.js';
import { inertia } from './sites/inertia.js';
import { legacyPanels } from './sites/legacy-panels.js';
import { nextBasic } from './sites/next-basic.js';
import { nextOrdered } from './sites/next-ordered.js';
import { pboJw } from './sites/pbo-jw.js';
import { titleApp } from './sites/title-app.js';

const ADAPTERS = [legacyPanels, nextOrdered, nextBasic, inertia, titleApp, artStage, apiphim, pboJw];
const DESCRIPTOR_ID = 'rp-watch-descriptor';

export const adapterOf = (kind) => ADAPTERS.find((adapter) => adapter.kind === kind) || null;
export const isKnownSource = (kind) => !!adapterOf(kind);

/** Is this the address of an episode on any supported website? */
export function isWatchURL(value) {
  const url = safeURL(String(value));
  return !!url && ADAPTERS.some((adapter) => adapter.isWatch(url));
}

/** What an in-page episode swap committed; the framework's own data still describes the old one. */
function readTransition(doc, url) {
  const raw = doc.getElementById(DESCRIPTOR_ID)?.textContent;
  if (!raw || raw.length >= 100000) return null;
  try {
    const value = JSON.parse(raw);
    return value.href === url.origin + url.pathname ? value : null;
  } catch {
    return null;
  }
}

/** @param data  Where embedded film data is read; see adapter.js. */
export function detectSite(doc, href, page = {}, data = doc) {
  const url = safeURL(href);
  if (!url) return null;
  const transition = readTransition(doc, url);
  for (const adapter of ADAPTERS) {
    if (!adapter.isWatch(url)) continue;
    const site = adapter.detect({
      doc,
      data,
      url,
      page,
      transition: transition?.kind === adapter.kind ? transition : null,
    });
    if (site) return { kind: adapter.kind, ...site };
  }
  return null;
}

export const readContext = (site, doc) => (site ? adapterOf(site.kind).context(site, doc) : null);
export const nextRoute = async (site, context, win) => (site ? adapterOf(site.kind).nextURL(site, context, win) : null);

export function commitWatchSite(doc, site) {
  let node = doc.getElementById(DESCRIPTOR_ID);
  if (!node) {
    node = doc.createElement('script');
    node.id = DESCRIPTOR_ID;
    node.type = 'application/json';
    node.dataset.rpUi = 'watch-data';
    (doc.head || doc.documentElement).append(node);
  }
  const pick = (value, keys) =>
    value
      ? Object.fromEntries(keys.filter((key) => Object.hasOwn(value, key)).map((key) => [key, value[key]]))
      : undefined;
  const episode = pick(site.episode, EPISODE_FIELDS);
  const movie = pick(site.movie, MOVIE_FIELDS);
  if (movie && Array.isArray(site.movie.latestEpisodes))
    movie.latestEpisodes = site.movie.latestEpisodes
      .filter((entry) => entry.id === site.episode.id)
      .map(({ id, season_number }) => ({ id, season_number }));
  node.textContent = JSON.stringify({
    href: site.url.origin + site.url.pathname,
    kind: site.kind,
    frameSrc: site.frame.src,
    episode,
    movie,
    preferences: site.preferences,
  });
}
const EPISODE_FIELDS = 'id slug name server server_type episode_order order_index season_number type link'.split(' ');
const MOVIE_FIELDS =
  'id slug name origin_name originalTitle publish_year year type imdb_id tmdb_id thumbnail poster partNumber'.split(
    ' ',
  );

const joinKey = (values) => values.map(encodeURIComponent).join('|');
export const contextKey = (c) => (c ? joinKey([c.source, c.movieID, c.movie, c.season, c.episodeID, c.lane]) : '');
