// Generic readers for film, episode and catalog pages. Site differences come
// only from the adapter's hooks; see core/adapter.js.
import { detailRoute, watchRoute } from './adapter.js';
import { text } from './dom.js';
import { currentServerLanguage, translationServers } from './servers.js';
import {
  cleanOriginal,
  episodeKey,
  extractSeason,
  extractTitleYear,
  filmSlug,
  normalize,
  translationKey,
} from './text.js';
import { url } from './url.js';

const TITLE_SELECTOR =
  'h1.movie-identity__title,h1.epih1,h1.title:not(:empty),.sheader .data h1,.movie-title,.title-1,.media-name';
const ORIGINAL_SELECTOR =
  '.movie-identity__origin,h2.real-name,h2.origtitle,h2.title2,.sheader .extra .tagline,.alias-name';
const YEAR_SELECTOR = '.origyear,.movie-year,.movie-identity__year,.apx-hero-fact--year,.publish-year,.sheader .date';
const EPISODE_GROUP = '.list-episode,.tab-pane,.apx-episode-grid,ul,.episodios,.de-eps,.de-type';
const CARD_SELECTOR =
  'article,li,.item,.film-item,.movie-card,.apx-card,.myui-vodlist__box,.sw-cover,.sw-item,.h-item,.swiper-slide';

const episodeNumber = (value) => Number(episodeKey(value).replace('ep:', ''));
const episodeLabel = (adapter, node, fallback) =>
  adapter.episodeLabel?.(node) || text(node?.querySelector?.('.ep-sort,.media-title')) || text(node) || fallback;
const withoutSlash = (path) => path.replace(/\/$/, '');

export function structured(doc = document) {
  const nodes = [];
  function collect(value) {
    if (!value || typeof value !== 'object') return;
    if (Array.isArray(value)) return value.forEach(collect);
    nodes.push(value);
    if (value['@graph']) collect(value['@graph']);
  }
  for (const el of doc.querySelectorAll('script[type="application/ld+json"]')) {
    try {
      collect(JSON.parse(el.textContent));
    } catch (e) {
      /* JSON-LD lỗi của trang */
    }
  }
  return nodes;
}

function readTitle(rawTitle, originalTitle) {
  const title = rawTitle
    .replace(/\s+/g, ' ')
    .replace(/^(?:Xem\s+)?Phim\s+/i, '')
    .replace(/\s+(?:[-–]\s*)?(?:Tập\s+\d+|Vietsub|HD|[-|]\s*Motchill).*$/i, '')
    .replace(/\s*\(\s*(?:19|20)\d{2}\s*\)\s*$/, '')
    .replace(/\s*[-–|]\s*$/, '')
    .trim();
  const suffix = ' - ' + originalTitle;
  return originalTitle && title.toLowerCase().endsWith(suffix.toLowerCase())
    ? title.slice(0, -suffix.length).trim()
    : title;
}

function readExternalIds(movie, data, doc) {
  const refs = [
    movie.sameAs,
    movie.identifier,
    data.tmdb?.id && `https://www.themoviedb.org/${data.tmdb.type || 'tv'}/${data.tmdb.id}`,
    data.imdb?.id && `https://www.imdb.com/title/${data.imdb.id}`,
    ...[...doc.querySelectorAll('a[href*="imdb.com/title/"],a[href*="themoviedb.org/"]')].map((a) =>
      a.getAttribute('href'),
    ),
  ].flat();
  const ids = {};
  for (const ref of refs) {
    if (typeof ref !== 'string') continue;
    const imdb = ref.match(/imdb\.com\/title\/(tt\d+)/);
    const tmdb = ref.match(/themoviedb\.org\/(tv|movie)\/(\d+)/);
    if (imdb) ids.imdb = imdb[1];
    if (tmdb) ids.tmdb = tmdb[1] + ':' + tmdb[2];
  }
  return ids;
}

export function readFilm(adapter, slug, doc = document, pageUrl = location.href) {
  const movie = structured(doc).find((n) => ['Movie', 'TVSeries'].includes(n['@type'])) || {};
  const source = adapter.filmData?.(slug, doc, pageUrl) || null;
  const data = source?.movie || {};
  let names = {
    title:
      data.name ||
      movie.name ||
      text(doc.querySelector(TITLE_SELECTOR)) ||
      text(doc.querySelector('h1:not(.apiphim-ads-text):not(:empty)')) ||
      doc.title,
    original: data.origin_name || movie.alternateName || text(doc.querySelector(ORIGINAL_SELECTOR)) || '',
  };
  if (adapter.cleanNames) names = adapter.cleanNames(names, doc);
  const originalTitle = cleanOriginal(names.original);
  const title = readTitle(names.title, originalTitle);
  // datePublished/dateCreated thường là ngày đăng bài, KHÔNG phải năm phim.
  const yearText =
    data.publish_year || data.year || text(doc.querySelector(YEAR_SELECTOR)) || adapter.yearText?.(doc) || '';
  return {
    source,
    data,
    title,
    originalTitle,
    year: String(yearText).match(/\b(?:19|20)\d{2}\b/)?.[0] || extractTitleYear(names.title, names.original, doc.title),
    season: extractSeason(title, originalTitle, slug),
    externalIds: readExternalIds(movie, data, doc),
    film: filmSlug(slug),
    poster: doc.querySelector('meta[property="og:image"]')?.getAttribute('content') || adapter.poster?.(doc) || '',
  };
}

/** Translation of an episode link, from the nearest evidence outwards. */
export function linkLanguage(link, doc, variant, data, fallbackLabel = '', adapter) {
  const address = url(link?.getAttribute?.('href'), doc?.URL || location.href);
  const named = address && adapter?.linkLanguage?.(address, link);
  if (named) return named;
  const tab = link?.closest?.('.tab-pane');
  const tabLink = tab?.id && [...doc.querySelectorAll('a[href]')].find((a) => a.getAttribute('href') === '#' + tab.id);
  const heading = link?.closest?.('.episodes')?.previousElementSibling;
  const panelId = link?.closest?.('.apx-server-panel[data-apx-server-panel]')?.getAttribute('data-apx-server-panel');
  const panelButton = panelId != null ? doc.querySelector(`[data-apx-server-button="${panelId}"]`) : null;
  const evidence = [
    link?.closest?.('.control-box,.tab-pane,.de-eps')?.getAttribute('data-server'),
    text(link?.querySelector?.('.ver')),
    address?.searchParams.get('sv'),
    variant?.server,
    panelButton?.getAttribute('data-apx-translation-kind') ||
      panelButton?.getAttribute('data-apx-server-label') ||
      text(panelButton),
    heading?.matches?.('.server-episode-block') ? text(heading) : '',
    text(tabLink),
    data?.lang,
    data?.language,
    fallbackLabel,
  ];
  return evidence.map(translationKey).find(Boolean) || '';
}

// The same episode is linked as both tap-1-sv-0 and tap-01-sv-0.
const withoutPadding = (episode) => normalize(episode).replace(/(^|-)0+(?=\d)/g, '$1');

function currentEpisodeLink(adapter, links, page, route) {
  const target = (a) => url(a.getAttribute('href'), page.href);
  const samePath = links.filter((a) => target(a) && withoutSlash(target(a).pathname) === withoutSlash(page.pathname));
  return (
    samePath.find((a) => target(a).search === page.search) ||
    samePath.find((a) => a.classList.contains('on-air') || a.classList.contains('active')) ||
    samePath[0] ||
    links.find((a) => {
      const other = target(a)?.origin === page.origin && watchRoute(adapter, target(a).href, page.href);
      return other && other.slug === route.slug && withoutPadding(other.episode) === withoutPadding(route.episode);
    })
  );
}

function nextEpisodeLink(adapter, links, current, page, route) {
  if (adapter.currentEpisode && !current) return null;
  const group = current?.closest(EPISODE_GROUP) || current?.parentElement;
  const wanted = episodeNumber(route.episode) + 1;
  for (const node of links) {
    if (group && !group.contains(node)) continue;
    const target = url(node.getAttribute('href'), page.href);
    const parsed = target?.origin === page.origin && watchRoute(adapter, target.href, page.href);
    if (!parsed || parsed.slug !== route.slug || episodeNumber(parsed.episode) !== wanted) continue;
    return {
      path: parsed.path,
      episode: episodeLabel(adapter, node, parsed.episode),
      episodeKey: episodeKey(parsed.episode),
      url: target.href,
    };
  }
  return null;
}

/** The episode being watched, or null when this is not a watch page. */
export function readPage(adapter, doc = document, pageUrl = location.href) {
  if (adapter.read) return adapter.read(doc, pageUrl);
  const page = url(pageUrl);
  const route = page && watchRoute(adapter, page.href, page.href);
  if (!route) return null;
  const film = readFilm(adapter, route.slug, doc, page.href);
  const links = [...doc.querySelectorAll(adapter.episodeLinks || ':not(*)')];
  const current = adapter.currentEpisode
    ? adapter.currentEpisode({ doc, page, route, links })
    : currentEpisodeLink(adapter, links, page, route);
  const chosen = adapter.selectVariant?.({ doc, page, route, film }) || {
    language: currentServerLanguage(adapter, doc, page.href),
  };
  const episode = chosen.variant?.name || (current ? episodeLabel(adapter, current, route.episode) : route.episode);
  const language = chosen.ambiguous
    ? ''
    : chosen.language || linkLanguage(current, doc, chosen.variant, film.data, episode, adapter);
  const next = chosen.next
    ? { ...chosen.next, language }
    : adapter.nextEpisode
      ? adapter.nextEpisode({ doc, page, route, language })
      : nextEpisodeLink(adapter, links, current, page, route);
  return {
    ...route,
    family: adapter.id,
    title: film.title,
    originalTitle: film.originalTitle,
    year: film.year,
    season: film.season,
    language,
    server: chosen.variant?.server || '',
    externalIds: film.externalIds,
    film: film.film,
    episodeKey: episodeKey(route.episode),
    poster: film.poster,
    episode,
    url: page.href,
    next,
  };
}

/** A film with every episode/translation its page offers. */
export function readDetail(adapter, doc = document, pageUrl = location.href) {
  if (adapter.readDetail) return adapter.readDetail(doc, pageUrl);
  const page = url(pageUrl);
  if (!page) return null;
  const watch = watchRoute(adapter, page.href, page.href);
  const route = watch || detailRoute(adapter, page.href, page.href);
  if (!route) return null;
  const film = readFilm(adapter, route.slug, doc, page.href);
  const episodes = new Map();
  const add = (entry) => {
    const key = `${entry.episodeKey}|${entry.language}|${entry.url}`;
    if (!episodes.has(key)) episodes.set(key, entry);
  };
  const isPageAnchor = (raw, target) =>
    raw.trim().startsWith('#') ||
    (!!target.hash &&
      target.origin === page.origin &&
      target.pathname === page.pathname &&
      target.search === page.search);
  const filmLinks = (selector) =>
    [...doc.querySelectorAll(selector || ':not(*)')].filter((a) => {
      if (a.closest('.mh-continue')) return false;
      const raw = a.getAttribute('href') || '';
      const target = url(raw, page.href);
      if (!target || target.origin !== page.origin || isPageAnchor(raw, target)) return false;
      return watchRoute(adapter, target.href, page.href)?.slug === route.slug;
    });
  // Read all language tabs of this film, not just the currently active server.
  const listed = filmLinks(adapter.detailLinks || adapter.episodeLinks);
  for (const a of listed.length ? listed : filmLinks('a[href]')) {
    const target = url(a.getAttribute('href'), page.href);
    target.hash = '';
    const parsed = watchRoute(adapter, target.href, page.href);
    const episode = episodeLabel(adapter, a, parsed.episode);
    add({
      url: target.href,
      path: parsed.path,
      episode,
      episodeKey: episodeKey(parsed.episode),
      language: linkLanguage(a, doc, null, film.data, episode, adapter),
    });
  }
  for (const entry of adapter.extraEpisodes?.({ doc, page, route, film }) || []) add(entry);
  const thisEpisode = watch && {
    url: page.href,
    path: watch.path,
    episode: watch.episode,
    episodeKey: episodeKey(watch.episode),
  };
  // Server options are bound to this loaded episode. Their labels are
  // evidence for a translation, unlike a generic film-level description.
  if (watch && !adapter.servers.areRoutes)
    for (const entry of translationServers(adapter, doc, page.href))
      add({ ...thisEpisode, language: entry.language, serverLabel: entry.label });
  if (watch && !episodes.size)
    add({ ...thisEpisode, language: linkLanguage(null, doc, null, film.data, watch.episode) });
  return {
    slug: route.slug,
    film: film.film,
    family: adapter.id,
    title: film.title,
    originalTitle: film.originalTitle,
    year: film.year,
    season: film.season,
    externalIds: film.externalIds,
    poster: film.poster,
    path: route.path,
    url: page.href,
    isWatch: !!watch,
    episodes: [...episodes.values()],
  };
}

function cardTitle(a, card) {
  const raw = a.closest('.alias-title,.media-alias-title')
    ? ''
    : text(card?.querySelector('.item-title,.media-title')) ||
      a.getAttribute('title') ||
      text(a.querySelector('h2,h3,h4,.title,.name')) ||
      text(a);
  return raw.replace(/\s+/g, ' ').trim();
}
const cleanCardTitle = (raw) =>
  raw
    .replace(/^(?:Xem\s+)?Phim\s+/i, '')
    .replace(/\s*\(\s*(?:19|20)\d{2}\s*\)\s*$/, '')
    .replace(/\s+(?:19|20)\d{2}$/, '')
    .trim();
const isGenericLabel = (title) => /^(?:xem phim|play|tap \d+)$/i.test(normalize(title).replace(/-/g, ' '));

/** Every film/episode card linked from a listing page. */
export function readCatalog(adapter, doc = document, pageUrl = location.href) {
  const page = url(pageUrl);
  if (!page) return [];
  const items = new Map();
  for (const a of doc.querySelectorAll('a[href]')) {
    if (a.closest('.mh-continue')) continue;
    const rawHref = a.getAttribute('href') || '';
    if (rawHref.trim().startsWith('#')) continue;
    const target = url(rawHref, page.href);
    if (!target || target.origin !== page.origin) continue;
    if (target.hash && target.pathname === page.pathname && target.search === page.search) continue;
    target.hash = '';
    const watch = watchRoute(adapter, target.href, page.href);
    const route = watch || detailRoute(adapter, target.href, page.href);
    if (!route) continue;
    const card = a.closest(CARD_SELECTOR);
    const rawTitle = cardTitle(a, card);
    const title = cleanCardTitle(rawTitle);
    const originalTitle = cleanOriginal(
      text(card?.querySelector('.origtitle,.original-name,.sub-title,.alias-title,.media-alias-title')),
    );
    const item = items.get(target.href) || {
      url: target.href,
      path: route.path,
      slug: route.slug,
      film: filmSlug(route.slug),
      title: '',
      originalTitle: '',
      year: '',
      season: '',
      isWatch: !!watch,
      episodeKey: watch ? episodeKey(watch.episode) : '',
      language: watch ? linkLanguage(a, doc, null, null, rawTitle, adapter) : '',
    };
    if (title.length > item.title.length && !isGenericLabel(title)) item.title = title;
    item.originalTitle ||= originalTitle;
    item.year ||= extractTitleYear(rawTitle, text(card)) || adapter.cardYear?.(card) || '';
    item.season ||= extractSeason(title, originalTitle, route.slug);
    items.set(target.href, item);
  }
  return [...items.values()];
}

/** Where the history section belongs on the home page. */
export function homeMount(adapter, doc = document) {
  for (const { selector, position, exclude } of adapter.home) {
    const matches = [...doc.querySelectorAll(selector)];
    const anchor = exclude ? matches.find((el) => !el.closest(exclude)) : matches[0];
    if (anchor) return { anchor, position };
  }
  return null;
}

/** The site's own search form if it has one, otherwise the adapter's known search page. */
export function searchUrl(adapter, query, pageUrl = location.href, doc = document) {
  const q = String(query || '').trim();
  const base = url(pageUrl);
  if (!q || !base) return null;
  const search = (target, param) => {
    target.searchParams.set(param, q);
    return target.href;
  };
  for (const form of doc.querySelectorAll('form')) {
    const input = form.querySelector('input[name="s"],input[name="search"],input[name="q"],input[name="keyword"]');
    const action = input && url(form.getAttribute('action') || '/', base.href);
    if (action?.origin === base.origin) return search(new URL(action.href), input.getAttribute('name'));
  }
  return adapter.search ? search(new URL(adapter.search.path, base.origin), adapter.search.param) : null;
}
