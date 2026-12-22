// Server-rendered RoPhim: one server panel per translation, choices kept in cookies.
import { bounded, isFrameURL, safeURL } from '../core.js';
import { episodeKey, laneKey } from '../identity.js';
import { defineAdapter } from './adapter.js';

const episodeLinks = (doc, lane) => [...doc.querySelectorAll(`.btn-episode.chapter${lane}`)];
const linksTo = (target) => (link) => safeURL(link.getAttribute('href'), target.href)?.pathname === target.pathname;
const panelName = (lane) => (lane === 'tm' ? 'thuyetminh' : 'vietsub');
const panels = (doc) => [...doc.querySelectorAll('.server-picker[data-panel]')];

function setCookie(doc, name, value) {
  for (const path of ['/', '/xem-phim']) doc.cookie = `${name}=${value}; path=${path}; SameSite=Lax`;
}

export const legacyPanels = defineAdapter({
  kind: 'legacy-panels',
  detect({ doc, url, transition }) {
    const frame = doc.querySelector('iframe#player.player-iframe');
    const hasServers = panels(doc).some((panel) => panel.querySelector('[data-server][data-value]'));
    if (!frame || !hasServers || !doc.querySelector('.btn-episode.chaptervs,.btn-episode.chaptertm')) return null;
    const preferences = transition?.frameSrc === frame.src ? { preferences: transition.preferences } : {};
    return { frame, url, ...preferences };
  },
  context: readContext,
  async nextURL(site, context, win) {
    const links = episodeLinks(win.document, context.lane === 'tm' ? 'tm' : 'vs');
    let index = links.findIndex(linksTo(site.url));
    if (index < 0) index = links.findIndex((link) => link.classList.contains('on-air'));
    const url = index >= 0 && safeURL(links[index + 1]?.getAttribute('href'), site.url);
    return url && url.origin === site.url.origin ? url.href : null;
  },
  async findEpisode(row, { context, doc, url, win }) {
    const lane = laneKey(row.lane);
    if (String(context.season || '1') !== String(row.season || '1')) return null;
    if (!['subtitle', 'voiceover'].includes(lane)) return null;
    const name = (link) => link.querySelector('.v-title,.info')?.textContent.trim() || link.textContent.trim();
    const matches = episodeLinks(doc, lane === 'voiceover' ? 'tm' : 'vs').filter(
      (link) => episodeKey(name(link)) === episodeKey(row.episode),
    );
    const target = matches.length === 1 ? safeURL(matches[0].getAttribute('href'), url) : null;
    return target?.origin === win.location.origin ? { url: target.href, lane } : null;
  },
  keepSelection({ parsed, nextSite, current, target }) {
    if (![...parsed.querySelectorAll('.btn-episode.on-air')].some(linksTo(target))) return 'unavailable';
    if (!episodeLinks(parsed, current.lane === 'tm' ? 'tm' : 'vs').some(linksTo(target))) return 'missing';
    nextSite.preferences = { selectedVidTypeRophim: current.lane, selectedServerRophim: current.server };
    const panel = panels(parsed).find((node) => node.dataset.panel === panelName(current.lane));
    const server = [...(panel?.querySelectorAll('[data-server][data-value]') || [])].find(
      (node) => node.dataset.server === current.server,
    );
    if (!server || !isFrameURL(server.dataset.value)) return 'unavailable';
    nextSite.frame.src = server.dataset.value;
    return null;
  },
  syncControls({ doc, parsed, target }) {
    for (const source of panels(parsed)) {
      const live = panels(doc).find((panel) => panel.dataset.panel === source.dataset.panel);
      const buttons = [...(live?.querySelectorAll('[data-server]') || [])];
      for (const button of source.querySelectorAll('[data-server]')) {
        const match = buttons.find((node) => node.dataset.server === button.dataset.server);
        if (!match) continue;
        if (button.dataset.value && isFrameURL(button.dataset.value)) match.dataset.value = button.dataset.value;
        const href = safeURL(button.getAttribute('href'), target.href);
        if (href?.origin === target.origin && legacyPanels.isWatch(href))
          match.setAttribute('href', href.pathname + href.search);
      }
    }
  },
  isOtherLane: (link, { lane }) =>
    (link.classList.contains('chaptertm') && lane !== 'tm') || (link.classList.contains('chaptervs') && lane !== 'vs'),
  rememberLane(doc, { lane, server }) {
    if (server) setCookie(doc, 'selectedServerRophim', encodeURIComponent(server));
    setCookie(doc, 'selectedVidTypeRophim', lane === 'tm' || laneKey(lane) === 'voiceover' ? 'tm' : 'vs');
  },
});

function parseCookies(raw) {
  const out = {};
  for (const part of String(raw || '').split(';')) {
    const eq = part.indexOf('=');
    if (eq <= 0) continue;
    const key = part.slice(0, eq).trim();
    if (!key || Object.hasOwn(out, key)) continue;
    out[key] = part.slice(eq + 1).trim();
  }
  return out;
}

function readContext(site, doc) {
  const cookies = site.preferences || parseCookies(doc.cookie);
  const lane = cookies.selectedVidTypeRophim === 'tm' ? 'tm' : 'vs';
  const links = [...doc.querySelectorAll(lane === 'tm' ? '.chaptertm' : '.chaptervs')];
  const active =
    links.find((n) => safeURL(n.getAttribute('href'), site.url)?.pathname === site.url.pathname) ||
    links.find((n) => n.classList.contains('on-air'));
  const panel = doc.querySelector(`.server-picker[data-panel="${lane === 'tm' ? 'thuyetminh' : 'vietsub'}"]`);
  if (!active || !panel) return null;
  const server =
    site.preferences?.selectedServerRophim || panel.querySelector('[data-server].current')?.dataset.server || '';
  const title = (doc.querySelector('meta[property="og:title"]')?.content || doc.title).split('|')[0].trim();
  const movie = site.url.pathname
    .split('/')
    .at(-1)
    .replace(/-tap-\d+(?:\.[^/]*)?$/, '');
  const rawTitle = doc.querySelector('meta[property="og:title"]')?.content || doc.title;
  const original = rawTitle.split('|')[1]?.trim() || '';
  const episode = bounded(active.querySelector('.v-title,.info')?.textContent?.trim() || active.textContent?.trim());
  const mediaType =
    links.length === 1 && /^(?:full|hd|sd|cam|fhd)$/i.test(episode) && !/-tap-\d+(?:\.[^/]*)?$/i.test(site.url.pathname)
      ? 'movie'
      : 'tv';
  return {
    source: site.kind,
    movie,
    movieID: movie,
    title: bounded(title.replace(/\s*-\s*Tập\s*\d+.*$/i, '')),
    episode,
    episodeID: site.url.pathname,
    season: title.match(/phần\s*(\d+)/i)?.[1] || '1',
    lane,
    server,
    url: site.url.origin + site.url.pathname,
    originalTitle: bounded(original.replace(/\s+(?:season|phần)\s*\d+/gi, '').replace(/\s+(?:19|20)\d{2}\s*$/, '')),
    year: original.match(/\b((?:19|20)\d{2})\s*$/)?.[1] || '',
    mediaType,
    externalImdb: '',
    externalTmdb: '',
    poster: bounded(doc.querySelector('meta[property="og:image"]')?.content || '', 2048),
  };
}
