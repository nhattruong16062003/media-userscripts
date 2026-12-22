// Next.js site with its own HTML5 player in the page, no iframe: https://motchillgb.net/.
//   /xem/<film>?tap=tap-01&sv=<translation>&server_id=<n>
import { defineSite, pathDetail } from '../core/adapter.js';
import { nextData } from '../core/flight.js';
import { refetchedPage } from '../core/page-source.js';
import { episodeKey, normalize, translationKey } from '../core/text.js';
import { url } from '../core/url.js';

const WATCH = /^\/xem\/([^/]+)\/?$/;
const PLAYER = 'main .aspect-video';

export const nextNative = defineSite({
  id: 'next-native',
  detect: ({ isNext, path, has }) => isNext && (WATCH.test(path) ? has(PLAYER) : has('a[href="/phim-long-tien"]')),
  episodeInQuery: true,
  watchRoute(target) {
    const match = target.pathname.match(WATCH);
    const episode = target.searchParams.get('tap') || 'tap-01';
    return match ? { slug: match[1], episode, path: target.pathname + target.search } : null;
  },
  detailRoute: pathDetail(/^\/phim\/([^/]+)\/?$/),
  search: { path: '/tim-kiem', param: 'q' },
  ads: {
    css: `
      aside[aria-label^="Quảng cáo"],
      .fixed.inset-0:has(a[aria-label^="Quảng cáo"]) { display: none !important; }
      body:has(.fixed.inset-0 a[aria-label^="Quảng cáo"]) { overflow: auto !important; }
    `,
  },
  home: [{ selector: 'main > div', position: 'before' }],
  historyInMenu: false, // The header has no room left next to its search box.
  // On by default, it jumps to the next episode seconds before this one ends.
  stopAutoNext(doc) {
    const isOn = (button) => /^Tự chuyển tập:\s*Bật$/i.test(button.textContent.trim());
    [...doc.querySelectorAll('main button')].find(isOn)?.click();
  },
  nativePlayer: {
    root: PLAYER,
    // The site draws its own controls around the <video>; keep only the branch that holds
    // the video and our stage next to it.
    css: `${PLAYER}[data-rp-custom-controls="1"]
      :not(video):not(:has(video)):not(.mc-player-stage):not(.mc-player-stage *) { display: none !important; }`,
  },
  filmData: (_slug, doc, pageUrl) => watchData(doc, pageUrl),
  servers: {
    areRoutes: true,
    translations: () => [],
    container: (doc) =>
      [...doc.querySelectorAll('main button')].find((button) => translationKey(button.textContent))?.parentElement ||
      null,
  },
  // Episodes are buttons without addresses; the embedded data lists them.
  selectVariant({ doc, page }) {
    const channel = channelOf(doc, page);
    const slug = page.searchParams.get('tap') || channel?.server_data[0]?.slug;
    const episode = channel?.server_data.find((entry) => entry.slug === slug);
    return {
      language: translationKey(page.searchParams.get('sv') || channel?.name),
      variant: episode && { name: episode.name },
    };
  },
  nextEpisode({ doc, page, route, language }) {
    const wanted = Number(episodeKey(route.episode).replace('ep:', '')) + 1;
    const next = channelOf(doc, page)?.server_data.find((entry) => episodeKey(entry.slug) === 'ep:' + wanted);
    return next ? { ...episodeEntry(page, next), language } : null;
  },
  extraEpisodes: ({ doc, page }) =>
    channels(doc, page).flatMap(({ channel, serverId }) =>
      channel.server_data.map((entry) => ({
        ...episodeEntry(page, entry, { sv: channel.name, server_id: serverId }),
        language: translationKey(channel.name),
      })),
    ),
});

/** Film and episode lists of this address; data left over from the previous film is ignored. */
function watchData(doc, pageUrl) {
  const slug = url(pageUrl)?.pathname.match(WATCH)?.[1];
  const find = (source) =>
    source && nextData(source, pageUrl).find((data) => Array.isArray(data.videoServers) && data.movie?.slug === slug);
  return find(doc) || find(refetchedPage(doc, pageUrl)) || null;
}

function channels(doc, page) {
  return (watchData(doc, page.href)?.videoServers || []).flatMap((server, serverId) =>
    (server.channels || [])
      .filter((channel) => Array.isArray(channel?.server_data))
      .map((channel) => ({ channel: { ...channel, name: channel.server_name || channel.name || '' }, serverId })),
  );
}

/** The episode list being watched: same server and translation as the address. */
function channelOf(doc, page) {
  const all = channels(doc, page);
  const name = normalize(page.searchParams.get('sv'));
  const serverId = Number(page.searchParams.get('server_id') || 0);
  const sameServer = all.filter((entry) => entry.serverId === serverId);
  return (sameServer.find((entry) => normalize(entry.channel.name) === name) || sameServer[0])?.channel;
}

function episodeEntry(page, entry, params = {}) {
  const target = new URL(page.origin + page.pathname);
  for (const [key, value] of page.searchParams) target.searchParams.set(key, value);
  for (const [key, value] of Object.entries({ tap: entry.slug, ...params }))
    target.searchParams.set(key, String(value));
  return {
    url: target.href,
    path: target.pathname + target.search,
    episode: entry.name,
    episodeKey: episodeKey(entry.slug),
  };
}
