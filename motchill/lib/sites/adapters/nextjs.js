// Next.js film application: /phim/<film>-<timestamp>/<k-tap-01>.
// Verified live on motchille.com.mx and motchilll.vip (November 2026).
import { defineSite, pathDetail, pathRoute, watchRoute } from '../core/adapter.js';
import { isPrepared, text } from '../core/dom.js';
import { nextData } from '../core/flight.js';
import { knownEmbedPage } from '../core/hosts.js';
import { linkLanguage } from '../core/reader.js';
import { currentServerLanguage, labelledServers } from '../core/servers.js';
import { episodeKey, normalize, translationKey } from '../core/text.js';
import { url } from '../core/url.js';

const FILM_LINK = /^\/phim\/[^/]+(?:\/[^/]+)?\/?$/;
const SERVER_LABEL = /^server\b/i;
const episodePath = (slug, episode) => '/phim/' + slug + '/' + episode;

export const nextjs = defineSite({
  id: 'nextjs',
  // Next.js serves many unrelated sites: also require this application's name, layout or schema.
  detect({ isNext, doc, pageUrl, has, pathOf }) {
    if (!isNext || has('iframe#embed-player') || has('section.watch-page .server-picker')) return false;
    const named = [...doc.querySelectorAll('meta[name="application-name"],meta[property="og:site_name"]')].some((el) =>
      /^motchill/i.test(normalize(el.getAttribute('content'))),
    );
    const hasLayout = () =>
      has('main#main-content') &&
      [...doc.querySelectorAll('a[href]')].some((el) => FILM_LINK.test(pathOf(el.getAttribute('href'))));
    const hasSchema = () =>
      nextData(doc, pageUrl).some(
        (data) => data.movie?.slug && (Array.isArray(data.episodeVariants) || Array.isArray(data.serverEpisodes)),
      );
    return named || hasLayout() || hasSchema();
  },
  watchRoute: pathRoute(/^\/phim\/([^/]+)\/([^/]+)\/?$/),
  detailRoute: pathDetail(/^\/phim\/([^/]+)\/?$/),
  search: { path: '/search', param: 'q' },
  home: [
    // Header is fixed top-0 z-50; content lives in main#main-content > div.pt-11 > .container.
    { selector: 'main#main-content > div > .container', position: 'prepend' },
    { selector: 'main#main-content > div[class*="pt-"]', position: 'prepend' },
    { selector: 'main#main-content', position: 'prepend' },
  ],
  episodeLinks: 'a[href*="/phim/"]',
  filmData,
  selectVariant,
  extraEpisodes,
  yearText: (doc) =>
    [...doc.querySelectorAll('span')].map(text).find((value) => /^Năm sản xuất:\s*(?:19|20)\d{2}$/i.test(value)) || '',
  servers: {
    nodes: (doc) => [...doc.querySelectorAll('button[aria-pressed]'), ...nextProviderButtons(doc)],
    accepts: (title, node, doc) => SERVER_LABEL.test(title) || nextProviderButtons(doc).includes(node),
    selected: (node, doc) => readServers(doc).find((entry) => entry.node === node)?.selected,
    source: (node, _title, doc) => readServers(doc).find((entry) => entry.node === node)?.source || '',
    kind: (doc) => (nextProviderState(doc) ? 'embed' : ''),
    translations: (doc, pageUrl) => readServers(doc, pageUrl),
  },
  ads: {
    // Trang chỉ gắn bộ bắt click mở tab quảng cáo khi cờ này chưa bật -> giữ nó luôn bật.
    prepare() {
      try {
        Object.defineProperty(window, '__ads_listener__', { get: () => true, set: () => {} });
      } catch (e) {
        /* Trang đã khoá cờ này. */
      }
    },
    // Banner, nút "AD Blocker" giả, popup, nút quảng cáo nhấp nháy.
    css: `
      .ads-banner,
      [class*="ads-banner-"],
      .ads-catfish,
      .ads-stack,
      .popup-ads-banner,
      div:has(> button[aria-label="Button handle hide all ads"]),
      .fixed.inset-0:has(.no-ads-under),
      div:has(> a.promo-btn) {
        display: none !important;
      }
    `,
  },
});

function filmData(slug, doc, pageUrl) {
  const pages = nextData(doc, pageUrl);
  const watch = pages.find((page) => page.movie?.slug === slug);
  if (watch) return watch;
  // Detail uses a different component: movieSlug binds its real server
  // entries to this film. Never collect recommended films' bare episodes.
  const detail = pages.find((page) => page.movieSlug === slug && Array.isArray(page.episodes));
  return detail ? { movie: {}, serverEpisodes: detail.episodes } : null;
}

function selectVariant({ doc, page, route, film }) {
  const provider = nextProviderState(doc, page.href);
  const language = provider ? translationKey(provider.episode.server) : currentServerLanguage(nextjs, doc, page.href);
  const variants = film.source?.episodeVariants?.filter((entry) => entry?.slug === route.episode) || [];
  // Several translations share k-tap-01. Until hydration no server button is
  // selected, and array order is not evidence of a selection.
  const ambiguous =
    !language && new Set(variants.map((entry) => translationKey(entry.server)).filter(Boolean)).size > 1;
  const variant =
    provider?.episode ||
    (!ambiguous && variants.find((entry) => !language || translationKey(entry.server) === language)) ||
    undefined;
  const wanted = Number(episodeKey(route.episode).replace('ep:', '')) + 1;
  const next = (provider?.data.movie.episodes || film.source?.serverEpisodes)?.find(
    (entry) =>
      entry &&
      entry.server === variant?.server &&
      Number(episodeKey(entry.slug).replace('ep:', '')) === wanted &&
      (!provider || entry.type === 'm3u8'),
  );
  return {
    language,
    ambiguous,
    variant,
    next: next && {
      path: episodePath(route.slug, next.slug),
      episode: next.name,
      episodeKey: episodeKey(next.slug),
      server: next.server,
      url: new URL(episodePath(route.slug, next.slug), page.origin).href,
    },
  };
}

function extraEpisodes({ doc, page, route, film }) {
  const { source } = film;
  if (!source) return [];
  return [...(source.episodeVariants || []), ...(source.serverEpisodes || []), ...(source.movie?.episodes || [])]
    .filter((entry) => entry?.slug)
    .map((entry) => ({
      url: new URL(episodePath(route.slug, entry.slug), page.origin).href,
      path: episodePath(route.slug, entry.slug),
      episode: entry.name || entry.slug,
      episodeKey: episodeKey(entry.slug),
      language: linkLanguage(null, doc, entry, film.data, entry.name || entry.slug),
    }));
}

function readServers(doc = document, pageUrl = doc.URL || location.href) {
  const provider = nextProviderState(doc, pageUrl);
  if (provider) return providerServers(provider, doc, pageUrl);
  return labelledServers(doc, 'button[aria-pressed],[data-mc-server-key]', {
    accepts: (label) => SERVER_LABEL.test(label),
    sourceOf: (label) => routeSource(label, doc, pageUrl),
  });
}

function providerServers(provider, doc, pageUrl) {
  return nextProviderButtons(doc, pageUrl)
    .map((node) => {
      const label = node.dataset.mcNativeLabel || text(node);
      const matches = provider.data.movie.episodes.filter(
        (ep) => ep && ep.slug === provider.episode.slug && ep.server === label && ep.type === 'm3u8',
      );
      return {
        node,
        label,
        language: translationKey(label),
        selected: label === provider.episode.server,
        source: matches.length === 1 ? new URL('/embed/' + matches[0].id, provider.source).href : '',
      };
    })
    .filter((entry) => entry.language);
}

/** Playlist declared for this episode on the labelled server, only when unambiguous. */
function routeSource(label, doc, pageUrl) {
  const route = watchRoute(nextjs, pageUrl);
  const data = route && nextData(doc, pageUrl).find((entry) => entry.movie?.slug === route.slug);
  const server = normalize(label.replace(/^server\s+/i, ''));
  const links = [...(data?.episodeVariants || []), ...(data?.movie?.episodes || [])]
    .filter(
      (ep) =>
        ep &&
        episodeKey(ep.slug) === episodeKey(route.episode) &&
        normalize(ep.server) === server &&
        (ep.type || 'm3u8') === 'm3u8',
    )
    .map((ep) => url(ep.link, pageUrl)?.href)
    .filter(Boolean);
  const unique = [...new Set(links)];
  return unique.length === 1 ? unique[0] : '';
}

export function nextProviderState(doc = document, pageUrl = doc.URL || location.href) {
  const parsed = watchRoute(nextjs, pageUrl),
    data = parsed && nextData(doc, pageUrl).find((entry) => entry.movie?.slug === parsed.slug);
  if (!Array.isArray(data?.movie?.episodes) || !data.movie.episodes.length) return null;
  const frames = [...doc.querySelectorAll('.player-frame-stable iframe.player-frame-content')].filter(
    (frame) => !isPrepared(frame),
  );
  if (frames.length !== 1) return null;
  const frame = frames[0],
    source = url(frame.getAttribute('src'), pageUrl);
  // A persistent engine can change resource without navigating its iframe.
  // The assignment is valid only for this exact document source AND route.
  const assignment =
    frame.dataset.mcProviderSource === source?.href && frame.dataset.mcProviderPath === parsed.path
      ? frame.dataset.mcProviderId
      : null;
  const id = assignment || source?.pathname.match(/^\/embed\/([1-9]\d*)\/?$/)?.[1];
  if (!id || !knownEmbedPage(source.href)) return null;
  const matches = data.movie.episodes.filter(
    (ep) => ep && String(ep.id) === id && ep.slug === parsed.episode && ep.type === 'm3u8',
  );
  if (matches.length !== 1 || !translationKey(matches[0].server)) return null;
  return { frame, data, episode: matches[0], source };
}

export function nextProviderButtons(doc = document, pageUrl = doc.URL || location.href) {
  const state = nextProviderState(doc, pageUrl);
  if (!state) return [];
  const labels = new Set(
    state.data.movie.episodes
      .filter((ep) => ep && ep.slug === state.episode.slug && ep.type === 'm3u8')
      .map((ep) => ep.server),
  );
  return [...doc.querySelectorAll('button')].filter(
    (node) => !node.closest('.mc-translations,[data-rp-ui]') && labels.has(node.dataset.mcNativeLabel || text(node)),
  );
}
