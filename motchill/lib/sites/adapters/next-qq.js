// Next.js "QQ / 500phim" application: https://motchillqq.com/xem-phim/<film>[.<episodeId>].
// Player: JW inside embeddi.site/e/<hash> mounted in iframe#embed-player.
import { defineSite, detailRoute, pathDetail, watchRoute } from '../core/adapter.js';
import { text } from '../core/dom.js';
import { nextData } from '../core/flight.js';
import { readFilm } from '../core/reader.js';
import { cleanOriginal, episodeKey, extractTitleYear, filmSlug, normalize, safeDecode, translationKey } from '../core/text.js';
import { url } from '../core/url.js';

const WATCH = /^\/xem-phim\/([^/.]+)(?:\.(\d+))?\/?$/;
const SERVER_TAB = '[data-rr-ui-event-key]';

export const nextQQ = defineSite({
  id: 'next-qq',
  detect: ({ isNext, doc, pageUrl, has }) =>
    isNext && !has('.player-frame-stable') && (has('iframe#embed-player') || !!movieData(doc, pageUrl)),
  watchRoute(target) {
    const match = target.pathname.match(WATCH);
    if (!match) return null;
    return {
      slug: safeDecode(match[1]),
      episode: match[2] || 'tap-1',
      episodeId: match[2] || '',
      path: target.pathname,
    };
  },
  detailRoute: pathDetail(/^\/phim\/([^/]+)\/?$/),
  search: { path: '/tim-kiem', param: 'q' },
  home: [
    { selector: 'section[class*="CarouselHero"]', position: 'before' },
    { selector: 'main', position: 'prepend' },
  ],
  episodeLinks: 'a[href*="/xem-phim/"]',
  read: (doc, pageUrl) => readWatchPage(doc, pageUrl),
  readDetail: (doc, pageUrl) => readFilmDetail(doc, pageUrl),
  servers: {
    nodes: (doc) => [...doc.querySelectorAll(SERVER_TAB)],
    container: (doc) =>
      doc.querySelector(SERVER_TAB)?.closest('.nav,.nav-tabs,[role="tablist"]') ||
      doc.querySelector(SERVER_TAB)?.parentElement ||
      null,
    label: (node) => node.getAttribute('data-rr-ui-event-key') || text(node),
    selected: (node) => node.classList.contains('is-playing') || node.classList.contains('active'),
    translations: (doc) =>
      [...doc.querySelectorAll(SERVER_TAB)]
        .map((node) => {
          const label = node.getAttribute('data-rr-ui-event-key') || text(node);
          return {
            node,
            label,
            language: qqLanguage(label),
            selected: node.classList.contains('is-playing') || node.classList.contains('active'),
            source: '',
          };
        })
        .filter((entry) => entry.language),
  },
});

function qqLanguage(label) {
  const direct = translationKey(label);
  if (direct) return direct;
  return /song-ngu/.test(normalize(label)) ? 'vietsub' : '';
}

function movieData(doc = document, pageUrl = location.href) {
  const target = url(pageUrl);
  const slug = safeDecode(target?.pathname.match(/^\/(?:phim|xem-phim)\/([^/.]+)(?:\.\d+)?\/?$/)?.[1] || '');
  const entry = nextData(doc, pageUrl).find(
    (data) =>
      data?.movie &&
      Array.isArray(data.movie.episodes) &&
      data.movie.episodes.some((ep) => ep && Number.isFinite(Number(ep.id)) && typeof ep.server === 'string') &&
      (!slug || data.movie.slug === slug),
  );
  return entry?.movie || null;
}

function episodeLinksOf(doc, slug, pageUrl) {
  const origin = url(pageUrl)?.origin;
  return [...doc.querySelectorAll('a[href*="/xem-phim/"]')]
    .map((node) => {
      const target = url(node.getAttribute('href'), pageUrl);
      const match = target?.origin === origin && target.pathname.match(WATCH);
      if (!match || safeDecode(match[1]) !== slug || !match[2]) return null;
      return {
        node,
        id: match[2],
        url: target.href,
        path: target.pathname,
        label: text(node),
        active:
          node.classList.contains('a19ybs') ||
          node.classList.contains('active') ||
          node.classList.contains('on-air') ||
          node.getAttribute('aria-current') === 'page',
      };
    })
    .filter(Boolean);
}

const isMojibake = (value) => /Ã|Â|â€/.test(String(value || ''));

function cleanEpisodeLabel(ep, linkLabel, fallback) {
  if (linkLabel) return linkLabel;
  const raw = String(ep?.name || '').trim();
  if (raw && !isMojibake(raw)) return /^\d+$/.test(raw) ? 'Tập ' + raw : raw;
  const fromSlug = String(ep?.slug || '').match(/(\d+)/)?.[1];
  return fromSlug ? 'Tập ' + Number(fromSlug) : fallback;
}

function cleanEpisodeKey(ep, linkLabel) {
  if (linkLabel) {
    const key = episodeKey(linkLabel);
    if (!key.startsWith('special:')) return key;
  }
  const slug = String(ep?.slug || '');
  if (slug && !isMojibake(slug)) {
    const key = episodeKey(slug);
    if (!key.startsWith('special:')) return key;
  }
  const name = String(ep?.name || '');
  if (name && !isMojibake(name)) {
    const key = episodeKey(name);
    if (!key.startsWith('special:')) return key;
  }
  const num = (slug + ' ' + name).match(/\b0*(\d+)\b/)?.[1];
  return num ? 'ep:' + Number(num) : 'special:' + (ep?.id || '1');
}

function filmMeta(doc, pageUrl, movie) {
  const parsed = watchRoute(nextQQ, pageUrl) || detailRoute(nextQQ, pageUrl);
  if (!parsed) return null;
  const { source: _source, data: _data, ...meta } = readFilm(nextQQ, parsed.slug, doc, pageUrl);
  return {
    ...meta,
    slug: parsed.slug,
    film: filmSlug(parsed.slug),
    family: nextQQ.id,
    title: movie?.name || meta.title,
    originalTitle: cleanOriginal(movie?.origin_name || meta.originalTitle),
    year: String(movie?.publish_year || movie?.year || meta.year || extractTitleYear(movie?.name, doc.title) || ''),
    poster: movie?.poster || movie?.thumbnail || meta.poster,
  };
}

function readWatchPage(doc = document, pageUrl = location.href) {
  const parsed = watchRoute(nextQQ, pageUrl);
  if (!parsed) return null;
  const movie = movieData(doc, pageUrl);
  const meta = filmMeta(doc, pageUrl, movie);
  const domLinks = episodeLinksOf(doc, parsed.slug, pageUrl);
  const activeTab =
    doc.querySelector(`${SERVER_TAB}.is-playing`) || doc.querySelector(`${SERVER_TAB}.active`);
  const activeServerLabel = activeTab?.getAttribute('data-rr-ui-event-key') || text(activeTab);

  const activeDom =
    (parsed.episodeId && domLinks.find((link) => link.id === parsed.episodeId)) ||
    domLinks.find((link) => link.active) ||
    domLinks[0] ||
    null;
  const activeId = parsed.episodeId || activeDom?.id || '';
  const allEpisodes = movie?.episodes || [];
  const currentEp =
    (activeId && allEpisodes.find((ep) => String(ep.id) === activeId)) ||
    (activeServerLabel && allEpisodes.find((ep) => ep.server === activeServerLabel)) ||
    allEpisodes[0] ||
    null;
  const server = currentEp?.server || activeServerLabel || '';
  const language = qqLanguage(server);
  const epLabel = cleanEpisodeLabel(currentEp, activeDom?.label, 'Tập 1');
  const epKey = cleanEpisodeKey(currentEp, activeDom?.label);

  let next = null;
  if (activeDom) {
    const idx = domLinks.indexOf(activeDom);
    const nextDom = idx >= 0 ? domLinks[idx + 1] : null;
    if (nextDom) {
      next = {
        url: nextDom.url,
        path: nextDom.path,
        episode: nextDom.label || nextDom.id,
        episodeKey: episodeKey(nextDom.label),
        language,
      };
    }
  }
  if (!next && currentEp && epKey.startsWith('ep:')) {
    const wanted = 'ep:' + (Number(epKey.slice(3)) + 1);
    const sameServer = allEpisodes.filter((ep) => ep.server === server);
    const nextEp = sameServer.find((ep) => cleanEpisodeKey(ep, '') === wanted);
    if (nextEp) {
      const path = `/xem-phim/${encodeURIComponent(parsed.slug)}.${nextEp.id}`;
      next = {
        url: new URL(path, url(pageUrl).origin).href,
        path,
        episode: cleanEpisodeLabel(nextEp, '', 'Tập ' + (Number(epKey.slice(3)) + 1)),
        episodeKey: wanted,
        language,
      };
    }
  }

  return {
    ...meta,
    slug: parsed.slug,
    episode: epLabel,
    episodeKey: epKey,
    path: parsed.path,
    language,
    server,
    url: url(pageUrl).href,
    next,
  };
}

function readFilmDetail(doc = document, pageUrl = location.href) {
  const movie = movieData(doc, pageUrl);
  const meta = filmMeta(doc, pageUrl, movie);
  if (!meta) return null;
  const episodes = [];
  const seen = new Set();
  const origin = url(pageUrl).origin;
  for (const ep of movie?.episodes || []) {
    if (!ep?.id) continue;
    const key = cleanEpisodeKey(ep, '');
    const language = qqLanguage(ep.server);
    const path = `/xem-phim/${encodeURIComponent(meta.slug)}.${ep.id}`;
    const slot = `${key}|${language}|${path}`;
    if (seen.has(slot)) continue;
    seen.add(slot);
    episodes.push({
      url: new URL(path, origin).href,
      path,
      episode: cleanEpisodeLabel(ep, '', String(ep.id)),
      episodeKey: key,
      language,
    });
  }
  if (!episodes.length) {
    for (const link of episodeLinksOf(doc, meta.slug, pageUrl)) {
      const key = episodeKey(link.label);
      const slot = `${key}||${link.path}`;
      if (seen.has(slot)) continue;
      seen.add(slot);
      episodes.push({ url: link.url, path: link.path, episode: link.label, episodeKey: key, language: '' });
    }
  }
  return {
    ...meta,
    url: url(pageUrl).href,
    path: url(pageUrl).pathname,
    isWatch: !!watchRoute(nextQQ, pageUrl),
    episodes,
  };
}
