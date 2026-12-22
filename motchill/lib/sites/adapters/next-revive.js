// Next.js "Revive" application: https://motchill.win/, https://motchill.racing/.
//   /xem-phim/<film>?tap=<n>  episodes share one path; React swaps the player in place.
import { defineSite, detailRoute, pathDetail, watchRoute } from '../core/adapter.js';
import { playerFrames, text } from '../core/dom.js';
import { nextData } from '../core/flight.js';
import { readFilm } from '../core/reader.js';
import {
  cleanOriginal,
  episodeKey,
  extractTitleYear,
  filmSlug,
  normalize,
  safeDecode,
  translationKey,
} from '../core/text.js';
import { url } from '../core/url.js';

const MIRROR = '[data-mc-server-container="next-revive"]';

export const nextRevive = defineSite({
  id: 'next-revive',
  detect: ({ isNext, has }) => isNext && has('#site-root.site-with-catfish'),
  episodeInQuery: true,
  fullIsFirstEpisode: true,
  spaEpisodeLinks: true,
  watchRoute(target) {
    const match = target.pathname.match(/^\/xem-phim\/([^/]+)\/?$/);
    const number = target.searchParams.has('tap') ? target.searchParams.get('tap') : '1';
    if (!match || !/^\d{1,5}$/.test(number) || Number(number) < 1 || /\.trailer$/i.test(match[1])) return null;
    return { slug: safeDecode(match[1]), episode: 'tap-' + Number(number), path: target.pathname + target.search };
  },
  detailRoute: pathDetail(/^\/phim\/([^/]+)\/?$/),
  search: { path: '/tim-kiem', param: 'q' },
  searchCatalog,
  home: [
    { selector: 'main#main-content .site-main-rails__center', position: 'prepend' },
    { selector: 'main#main-content', position: 'prepend' },
    { selector: 'main', position: 'prepend' },
  ],
  homeFallback: false,
  episodeLinks: 'a[href*="/xem-phim/"]',
  read: (doc, pageUrl) => readWatchPage(doc, pageUrl),
  readDetail: (doc, pageUrl) => readFilmDetail(doc, pageUrl),
  servers: {
    nodes: (doc) => [...(serverContainer(doc)?.querySelectorAll(':scope > div > button') || [])],
    container: (doc) => serverContainer(doc),
    // Buttons carry no ARIA state; undefined falls back to the generic markers.
    selected: (node) =>
      (node.classList.contains('text-[#39FF89]') && [...node.classList].some((name) => name.startsWith('shadow-['))) ||
      undefined,
    source: (_node, title, doc, pageUrl) => serverSource(title, doc, pageUrl),
    translations: (doc, pageUrl) => readServers(doc, pageUrl),
  },
  ads: {
    // Ẩn đúng component/vị trí quảng cáo cả trước/sau hydrate; giữ site-root,
    // main, card phim, link/search/server và iframe player. ins được loader
    // Revive clone nhưng giữ data-revive-id nên CSS tiếp tục khớp.
    css: `
      .catfish-banner,
      aside[aria-label="Quảng cáo"],
      .home-rail-mini-banner,
      .site-rail-ad,
      .site-rail-promo,
      .site-header-promo,
      .site-footer-promo,
      .revive-popup-banner,
      .revive-popup-probe,
      .revive-frame,
      ins[data-revive-id],
      section[data-placement][data-placement-format],
      /* Detail/watch có danh sách tài trợ riêng: ảnh ad và text link là anh em.
         Ẩn cả section đã xác minh; giữ sidebar phim/trending/ranking/comment. */
      section[aria-labelledby~="sb-partners"]:has(section[data-placement="inline"][data-zone-id] .revive-frame),
      .movie-card-may-logo,
      img[alt="MAY88"][src*="may-logo"],
      .gift-modal:has(.revive-frame),
      .gift-modal:has(ins[data-revive-id]),
      .fixed.inset-0:has(.revive-popup-banner) {
        display: none !important;
      }
      /* Hai rail quảng cáo bị bỏ: center không được rơi vào cột 120px cũ. */
      .site-main-rails { grid-template-columns: minmax(0, 1fr) !important; }
      #site-root.site-with-catfish { padding-bottom: 0 !important; }
    `,
  },
});

async function searchCatalog(query, { signal, fetch }) {
  const api = new URL('/api/hub/search', location.origin);
  for (const [key, value] of Object.entries({ q: query, page: '1', page_size: '24' })) api.searchParams.set(key, value);
  const response = await fetch(api.href, { signal, credentials: 'same-origin' });
  if (!response.ok) return [];
  const items = (await response.json())?.items;
  return (Array.isArray(items) ? items : [])
    .filter((item) => item && typeof item.slug === 'string' && item.slug)
    .map((item) => ({
      url: new URL('/phim/' + encodeURIComponent(item.slug), location.origin).href,
      slug: item.slug,
      film: filmSlug(item.slug),
      title: String(item.title || ''),
      originalTitle: String(item.origin_name || ''),
      year: item.year ? String(item.year) : '',
      isWatch: false,
    }));
}

const serverContainer = (doc) => doc.querySelector(MIRROR) || serverNodes(doc)[0]?.parentElement?.parentElement || null;

/** The episode entry behind each labelled server button. */
function readServers(doc, pageUrl) {
  const data = embeddedData(doc, pageUrl);
  const number = Number(url(pageUrl)?.searchParams.get('tap') || data?.initialDigits || 1);
  return serverNodes(doc)
    .map((node) => {
      const label = text(node);
      const entry = data?.episodes.find((ep) => numberOf(ep) === number && normalize(ep.server) === normalize(label));
      return {
        node,
        label,
        language: translationKey(label),
        selected: isSelected(node),
        source: url(entry?.link, pageUrl)?.href || '',
      };
    })
    .filter((entry) => entry.language);
}

/** Covers servers whose label names no translation; ambiguous entries prove nothing. */
function serverSource(title, doc, pageUrl) {
  const data = embeddedData(doc, pageUrl);
  const number = Number(url(pageUrl)?.searchParams.get('tap') || data?.initialDigits || 1);
  const matches = (data?.episodes || []).filter(
    (ep) => normalize(ep.server) === normalize(title) && numberOf(ep) === number,
  );
  return matches.length === 1 ? matches[0].link : '';
}

function serverNodes(doc = document) {
  const mirror = doc.querySelector('[data-mc-server-container="next-revive"]');
  if (mirror) return [...mirror.querySelectorAll('[data-mc-server-key]')];
  const heading = [...doc.querySelectorAll('p')].find((node) => normalize(text(node)) === 'chon-server');
  return heading ? [...heading.parentElement.querySelectorAll(':scope > div > button')] : [];
}

function embeddedData(doc = document, pageUrl = location.href) {
  const target = url(pageUrl);
  const match = target?.pathname.match(/^\/(?:phim|xem-phim)\/([^/]+)\/?$/);
  if (!match) return null;
  const slug = safeDecode(match[1]);
  const data = nextData(doc, pageUrl).filter((entry) => entry.slug === slug);
  const identity = data.find((entry) => entry.name && entry.initialDigits != null) || {};
  const episodes = data.find((entry) => Array.isArray(entry.episodes)) || {};
  return {
    ...identity,
    ...episodes,
    slug,
    episodes: (episodes.episodes || []).filter(
      (ep) => ep && typeof ep.slug === 'string' && typeof ep.server === 'string' && url(ep.link, pageUrl),
    ),
  };
}

function numberOf(ep) {
  // /xem-phim/su-thi-odyssey: initialDigits=1 and series=true even though
  // every actual entry is tap-full-* / label Full. Trust the entry schema.
  if (isFull(ep)) return 1;
  const label = normalize(ep?.label);
  return Number(label.match(/^(?:tap-)?0*(\d+)$/)?.[1] || normalize(ep?.slug).match(/^tap-0*(\d+)(?:-|$)/)?.[1]) || 0;
}

function isFull(ep) {
  return normalize(ep?.label) === 'full' || /^tap-full(?:-|$)/.test(normalize(ep?.slug));
}

function isSelected(node) {
  return (
    node.getAttribute('aria-pressed') === 'true' ||
    node.getAttribute('aria-selected') === 'true' ||
    node.classList.contains('text-[#39FF89]') ||
    node.classList.contains('shadow-[0_0_8px_0_rgba(108,254,0,1)]')
  );
}

function sameEmbed(a, b, base) {
  const ua = url(a, base),
    ub = url(b, base);
  if (!ua || !ub) return false;
  if (ua.href === ub.href) return true;
  return ua.origin === ub.origin && ua.pathname === ub.pathname && /^\/embed\/\d+\/\d+\/?$/.test(ua.pathname);
}

function currentLanguage(doc, data, number, pageUrl) {
  const chosen = serverNodes(doc).filter(isSelected);
  if (chosen.length === 1) return translationKey(text(chosen[0]));
  const frames = playerFrames(doc, pageUrl);
  const exact = data.episodes.filter(
    (ep) => numberOf(ep) === number && frames.some((frame) => sameEmbed(frame.getAttribute('src'), ep.link, pageUrl)),
  );
  const matched = [...new Set(exact.map((ep) => translationKey(ep.server)).filter(Boolean))];
  if (matched.length === 1) return matched[0];
  // initialLane conflates Lồng Tiếng and Thuyết Minh in the observed source.
  const initial = data.episodes.filter((ep) => numberOf(ep) === number && ep.lane === data.initialLane);
  const initialLanguages = [...new Set(initial.map((ep) => translationKey(ep.server)).filter(Boolean))];
  return initialLanguages.length === 1 ? initialLanguages[0] : '';
}

function filmMeta(doc, pageUrl, data) {
  const parsed = watchRoute(nextRevive, pageUrl) || detailRoute(nextRevive, pageUrl);
  if (!parsed) return null;
  // `source`/`data` are framework internals; page info is stored in history.
  const { source: _source, data: _data, ...meta } = readFilm(nextRevive, parsed.slug, doc, pageUrl);
  return {
    ...meta,
    slug: parsed.slug,
    film: filmSlug(parsed.slug),
    family: nextRevive.id,
    title: data.name || data.movieTitle || meta.title,
    originalTitle: cleanOriginal(data.origin || meta.originalTitle),
    year: String(data.year || meta.year || extractTitleYear(text(doc.querySelector('h1')), doc.title) || ''),
    poster: data.posterSrc || meta.poster,
  };
}

function episodeUrl(pageUrl, slug, number) {
  const target = new URL('/xem-phim/' + encodeURIComponent(slug), url(pageUrl).origin);
  target.searchParams.set('tap', String(number));
  return target.href;
}

function readWatchPage(doc = document, pageUrl = location.href) {
  const parsed = watchRoute(nextRevive, pageUrl);
  if (!parsed) return null;
  const data = embeddedData(doc, pageUrl);
  const meta = filmMeta(doc, pageUrl, data);
  const number = Number(parsed.episode.slice(4));
  const language = currentLanguage(doc, data, number, pageUrl);
  const current = data.episodes.find(
    (ep) => numberOf(ep) === number && (!language || translationKey(ep.server) === language),
  );
  const full = isFull(current);
  const next =
    !full &&
    language &&
    data.episodes.find((ep) => !isFull(ep) && numberOf(ep) === number + 1 && translationKey(ep.server) === language);
  // A query may update before new RSC hydration. Do not assign old playback
  // metadata to a new query while the initial props still name another episode.
  const initial = Number(data.initialDigits);
  const selectedEpisode = [
    ...doc.querySelectorAll('a[aria-current="page"],button[aria-current="page"],a[href*="/xem-phim/"]'),
  ].find((el) => {
    const isSelected = el.getAttribute('aria-current') === 'page' || el.classList.contains('bg-[#C58560]');
    return isSelected && numberOf({ label: text(el) }) > 0;
  });
  const visibleNumber = selectedEpisode ? numberOf({ label: text(selectedEpisode) }) : initial;
  if (
    visibleNumber &&
    visibleNumber !== number &&
    !playerFrames(doc, pageUrl).some((frame) =>
      data.episodes.some((ep) => numberOf(ep) === number && sameEmbed(frame.getAttribute('src'), ep.link, pageUrl)),
    )
  )
    return null;
  return {
    ...meta,
    ...parsed,
    episodeKey: full ? 'full' : 'ep:' + number,
    episode: current?.label || 'Tập ' + number,
    language,
    url: url(pageUrl).href,
    next: next
      ? {
          url: episodeUrl(pageUrl, parsed.slug, number + 1),
          path: '/xem-phim/' + encodeURIComponent(parsed.slug) + '?tap=' + (number + 1),
          episode: next.label,
          episodeKey: 'ep:' + (number + 1),
          language,
        }
      : null,
  };
}

function readFilmDetail(doc = document, pageUrl = location.href) {
  const data = embeddedData(doc, pageUrl);
  if (!data) return null;
  const meta = filmMeta(doc, pageUrl, data);
  if (!meta) return null;
  const episodes = [];
  const seen = new Set();
  for (const entry of data.episodes) {
    const number = numberOf(entry),
      language = translationKey(entry.server),
      full = isFull(entry);
    const slot = number + '|' + language;
    if (!number || !language || seen.has(slot)) continue;
    seen.add(slot);
    const target = full
      ? new URL('/xem-phim/' + encodeURIComponent(data.slug), url(pageUrl).origin).href
      : episodeUrl(pageUrl, data.slug, number);
    episodes.push({
      url: target,
      path: new URL(target).pathname + new URL(target).search,
      episode: entry.label,
      episodeKey: full ? 'full' : 'ep:' + number,
      language,
    });
  }
  if (!episodes.length)
    for (const link of doc.querySelectorAll('a[href*="/xem-phim/"]')) {
      const target = url(link.getAttribute('href'), pageUrl);
      const watch = target && watchRoute(nextRevive, target.href);
      if (target?.origin !== url(pageUrl).origin || watch?.slug !== data.slug) continue;
      episodes.push({
        url: target.href,
        path: watch.path,
        episode: watch.episode,
        episodeKey: episodeKey(watch.episode),
        language: '',
      });
      break;
    }
  return {
    ...meta,
    url: url(pageUrl).href,
    path: url(pageUrl).pathname,
    isWatch: !!watchRoute(nextRevive, pageUrl),
    episodes,
  };
}
