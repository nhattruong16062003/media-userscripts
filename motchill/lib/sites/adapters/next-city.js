// Next.js "City" application: https://motchill.city/xem-phim/<film>?tap=tap-1.
// Episodes share one path with `?tap=<slug>`; servers and episode items live in RSC data.
import { defineSite, detailRoute, pathDetail, watchRoute } from '../core/adapter.js';
import { playerFrames, text } from '../core/dom.js';
import { nextData } from '../core/flight.js';
import { readFilm } from '../core/reader.js';
import { cleanOriginal, episodeKey, extractTitleYear, filmSlug, normalize, safeDecode, translationKey } from '../core/text.js';
import { url } from '../core/url.js';

const WATCH = /^\/xem-phim\/([^/]+)\/?$/;
const SERVER_PICKER = 'section.watch-page .server-picker';

export const nextCity = defineSite({
  id: 'next-city',
  detect: ({ isNext, doc, pageUrl, has }) =>
    isNext &&
    (has(SERVER_PICKER) ||
      (has('header.site-header.shared-header') && has('section.watch-page,.page-shell')) ||
      !!movieData(doc, pageUrl)),
  episodeInQuery: true,
  spaEpisodeLinks: true,
  watchRoute(target) {
    const match = target.pathname.match(WATCH);
    if (!match) return null;
    const slug = safeDecode(match[1]);
    const episode = target.searchParams.get('tap') || 'tap-1';
    if (!slug || /\.\d+$/.test(slug)) return null;
    return { slug, episode, path: target.pathname + target.search };
  },
  detailRoute: pathDetail(/^\/phim\/([^/]+)\/?$/),
  search: { path: '/tim-kiem', param: 'q' },
  home: [
    { selector: '.page-shell', position: 'prepend' },
    { selector: 'main', position: 'prepend' },
  ],
  episodeLinks: 'a[href*="/xem-phim/"]',
  read: (doc, pageUrl) => readWatchPage(doc, pageUrl),
  readDetail: (doc, pageUrl) => readFilmDetail(doc, pageUrl),
  servers: {
    nodes: (doc) => [...doc.querySelectorAll(`${SERVER_PICKER} button`)],
    container: (doc) => doc.querySelector(SERVER_PICKER),
    selected: (node) => node.classList.contains('active') || node.getAttribute('aria-pressed') === 'true',
    source: (_node, title, doc, pageUrl) => serverSource(title, doc, pageUrl),
    translations: (doc, pageUrl) => readServers(doc, pageUrl),
  },
});

function movieData(doc = document, pageUrl = location.href) {
  const target = url(pageUrl);
  const slug = safeDecode(target?.pathname.match(/^\/(?:phim|xem-phim)\/([^/]+)\/?$/)?.[1] || '');
  const entry = nextData(doc, pageUrl).find(
    (data) =>
      data?.movie &&
      Array.isArray(data.movie.episodes) &&
      data.movie.episodes.some((group) => typeof group?.server_name === 'string' && Array.isArray(group.items)) &&
      (!slug || data.movie.slug === slug),
  );
  return entry?.movie || null;
}

function serverButtons(doc = document) {
  return [...doc.querySelectorAll(`${SERVER_PICKER} button`)];
}

function findItem(items, episode) {
  if (!Array.isArray(items)) return null;
  const key = episodeKey(episode);
  return (
    items.find((item) => item && normalize(item.slug) === normalize(episode)) ||
    items.find((item) => item && episodeKey(item.slug || item.name) === key) ||
    null
  );
}

function currentGroup(doc, movie, episode, pageUrl) {
  const groups = movie?.episodes || [];
  const activeButton = serverButtons(doc).find(
    (node) => node.classList.contains('active') || node.getAttribute('aria-pressed') === 'true',
  );
  if (activeButton) {
    const label = normalize(text(activeButton));
    const matched = groups.find((group) => normalize(group.server_name) === label);
    if (matched) return matched;
  }
  const session = doc.querySelector('.video-preroll[data-session]')?.getAttribute('data-session') || '';
  if (session.includes(':')) {
    const serverName = normalize(session.slice(0, session.lastIndexOf(':')));
    const matched = groups.find((group) => normalize(group.server_name) === serverName);
    if (matched) return matched;
  }
  const frames = playerFrames(doc, pageUrl);
  if (frames.length) {
    const matched = groups.find((group) => {
      const item = findItem(group.items, episode);
      return item?.embed && frames.some((frame) => url(frame.getAttribute('src'), pageUrl)?.href === url(item.embed, pageUrl)?.href);
    });
    if (matched) return matched;
  }
  return groups.length === 1 ? groups[0] : groups.find((group) => findItem(group.items, episode)) || null;
}

function readServers(doc, pageUrl) {
  const parsed = watchRoute(nextCity, pageUrl);
  const movie = movieData(doc, pageUrl);
  const episode = parsed?.episode || 'tap-1';
  return serverButtons(doc)
    .map((node) => {
      const label = text(node);
      const group = (movie?.episodes || []).find((entry) => normalize(entry.server_name) === normalize(label));
      const item = findItem(group?.items, episode);
      return {
        node,
        label,
        language: translationKey(label),
        selected: node.classList.contains('active') || node.getAttribute('aria-pressed') === 'true',
        source: url(item?.embed, pageUrl)?.href || '',
      };
    })
    .filter((entry) => entry.language);
}

function serverSource(title, doc, pageUrl) {
  const parsed = watchRoute(nextCity, pageUrl);
  const movie = movieData(doc, pageUrl);
  const group = (movie?.episodes || []).find((entry) => normalize(entry.server_name) === normalize(title));
  const item = findItem(group?.items, parsed?.episode || 'tap-1');
  return url(item?.embed, pageUrl)?.href || '';
}

function episodeUrl(pageUrl, slug, epSlug) {
  const target = new URL('/xem-phim/' + encodeURIComponent(slug), url(pageUrl).origin);
  target.searchParams.set('tap', epSlug);
  return target.href;
}

function filmMeta(doc, pageUrl, movie) {
  const parsed = watchRoute(nextCity, pageUrl) || detailRoute(nextCity, pageUrl);
  if (!parsed) return null;
  const { source: _source, data: _data, ...meta } = readFilm(nextCity, parsed.slug, doc, pageUrl);
  return {
    ...meta,
    slug: parsed.slug,
    film: filmSlug(parsed.slug),
    family: nextCity.id,
    title: movie?.name || meta.title,
    originalTitle: cleanOriginal(movie?.original_name || meta.originalTitle),
    year: String(movie?.year || meta.year || extractTitleYear(movie?.name, doc.title) || ''),
    poster: movie?.poster_url || movie?.thumb_url || meta.poster,
  };
}

function formatEpisode(item, fallback) {
  const name = String(item?.name || '').trim();
  if (!name) return fallback;
  return /^\d+$/.test(name) ? 'Tập ' + name : name;
}

function readWatchPage(doc = document, pageUrl = location.href) {
  const parsed = watchRoute(nextCity, pageUrl);
  if (!parsed) return null;
  const movie = movieData(doc, pageUrl);
  const meta = filmMeta(doc, pageUrl, movie);
  const group = currentGroup(doc, movie, parsed.episode, pageUrl);
  const items = group?.items || [];
  const current = findItem(items, parsed.episode);
  const index = current ? items.indexOf(current) : -1;
  const nextItem = index >= 0 ? items[index + 1] : null;
  const language = translationKey(group?.server_name || '');
  return {
    ...meta,
    ...parsed,
    episodeKey: episodeKey(current?.slug || parsed.episode),
    episode: formatEpisode(current, parsed.episode),
    language,
    server: group?.server_name || '',
    url: url(pageUrl).href,
    next: nextItem?.slug
      ? {
          url: episodeUrl(pageUrl, parsed.slug, nextItem.slug),
          path: '/xem-phim/' + encodeURIComponent(parsed.slug) + '?tap=' + encodeURIComponent(nextItem.slug),
          episode: formatEpisode(nextItem, nextItem.slug),
          episodeKey: episodeKey(nextItem.slug),
          language,
        }
      : null,
  };
}

function readFilmDetail(doc = document, pageUrl = location.href) {
  const movie = movieData(doc, pageUrl);
  const meta = filmMeta(doc, pageUrl, movie);
  if (!meta) return null;
  const episodes = [];
  const seen = new Set();
  for (const group of movie?.episodes || []) {
    const language = translationKey(group.server_name);
    for (const item of group.items || []) {
      if (!item?.slug) continue;
      const target = episodeUrl(pageUrl, meta.slug, item.slug);
      const slot = `${episodeKey(item.slug)}|${language}|${target}`;
      if (seen.has(slot)) continue;
      seen.add(slot);
      episodes.push({
        url: target,
        path: new URL(target).pathname + new URL(target).search,
        episode: formatEpisode(item, item.slug),
        episodeKey: episodeKey(item.slug),
        language,
      });
    }
  }
  return {
    ...meta,
    url: url(pageUrl).href,
    path: url(pageUrl).pathname,
    isWatch: !!watchRoute(nextCity, pageUrl),
    episodes,
  };
}
