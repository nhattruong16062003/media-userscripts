// WordPress apiphim + play theme on RoPhim domains: https://rophim.beauty/, https://rophim.quest/.
//   /play/<film>/<tap-...>/  (detail: /intro/<film>/)
// Player: iframe (player.phimapi.com) or JWPlayer mounted inside #player-wrapper.
import { bounded, isFrameURL, safeURL } from '../core.js';
import { episodeKey, laneKey, movieIdentity } from '../identity.js';
import { defineAdapter } from './adapter.js';

const WATCH = /^\/play\/([^/]+)\/([^/]+)\/?$/i;

const cleanEpLabel = (node) =>
  (node?.querySelector('.apx-episode-link__label')?.textContent || node?.dataset.episodeSlug || node?.textContent || '')
    .replace(/,\s*đang phát$/i, '')
    .trim();

const formatEp = (raw) => (/^\d+$/.test(raw) ? 'Tập ' + raw : raw);

function activeServerButton(doc) {
  return (
    doc.querySelector('[data-apx-server-button].is-active') ||
    doc.querySelector('[data-apx-server-button][aria-selected="true"]') ||
    doc.querySelector('[data-apx-server-button]')
  );
}

function activePanel(doc, button) {
  const id = button?.getAttribute('data-apx-server-button');
  return (
    (id != null && doc.querySelector(`.apx-server-panel[data-apx-server-panel="${id}"]`)) ||
    doc.querySelector('.apx-server-panel.is-active') ||
    doc.querySelector('.apx-server-panel') ||
    doc
  );
}

export const apiphim = defineAdapter({
  kind: 'apiphim',
  pageLoads: true,
  isWatch: (url) => WATCH.test(url.pathname),
  filmSlug: (url) => url.pathname.match(WATCH)?.[1] || '',
  detect({ doc, url }) {
    const shell = doc.querySelector('.apx-player-shell, #player-wrapper');
    const hasApiphim =
      !!doc.querySelector('.apx-initial-playback, [data-apx-server-button], .apx-server-panel, .apx-episode-link') ||
      [...doc.querySelectorAll('script[src],link[href]')].some((el) =>
        /\/plugins\/apiphim\/|\/themes\/(?:play|xemphim)\//.test(el.getAttribute('src') || el.getAttribute('href') || ''),
      );
    if (!shell || !hasApiphim) return null;
    const frame = [...shell.querySelectorAll('iframe[src]')].find((node) => isFrameURL(node.src)) || null;
    if (frame) return { url, frame, shell };
    if (shell.querySelector('.jwplayer, video')) return { url, player: '#player-wrapper', shell };
    const initial = doc.querySelector('.apx-initial-playback[data-link]');
    return initial ? { url, frame: null, shell, initialLink: initial.dataset.link } : null;
  },
  playerBox: ({ shell }) => shell || null,
  context({ kind, url }, doc) {
    const slug = bounded(apiphim.filmSlug(url));
    const btn = activeServerButton(doc);
    const panel = activePanel(doc, btn);
    const links = [...panel.querySelectorAll('a.apx-episode-link[href*="/play/"]')];
    const active =
      links.find((a) => safeURL(a.getAttribute('href'), url.href)?.pathname.replace(/\/$/, '') === url.pathname.replace(/\/$/, '')) ||
      links.find((a) => a.classList.contains('is-current') || a.getAttribute('aria-current') === 'page') ||
      doc.querySelector('a.apx-episode-link.is-current');
    const rawOg = doc.querySelector('meta[property="og:title"]')?.content || doc.title;
    const title = bounded(
      rawOg
        .replace(/^(?:Xem\s+)?Phim\s+/i, '')
        .replace(/\s*\(\s*(?:19|20)\d{2}\s*\).*$/, '')
        .replace(/\s*[–|-]\s*(?:ROPHIM|Rổ Phim|Tập\s+).*$/i, '')
        .trim(),
    );
    const year =
      rawOg.match(/\(\s*((?:19|20)\d{2})\s*\)/)?.[1] ||
      doc.querySelector('.apx-hero-fact--year')?.textContent?.match(/\b((?:19|20)\d{2})\b/)?.[1] ||
      '';
    const rawEp = cleanEpLabel(active) || url.pathname.match(WATCH)?.[2] || '';
    const episode = bounded(formatEp(rawEp));
    const lane = bounded(
      btn?.getAttribute('data-apx-server-label') ||
        btn?.getAttribute('data-apx-translation-kind') ||
        btn?.textContent?.trim() ||
        'Vietsub',
    );
    const server = bounded(btn?.getAttribute('data-apx-provider') || '');
    return {
      source: kind,
      movie: slug,
      movieID: slug,
      title,
      episode,
      episodeID: bounded(url.pathname),
      season: title.match(/phần\s*(\d+)/i)?.[1] || '1',
      lane,
      server,
      url: url.origin + url.pathname,
      ...movieIdentity({
        type: /^full$/i.test(rawEp) ? 'movie' : 'series',
        year,
        poster: doc.querySelector('meta[property="og:image"]')?.content || '',
      }),
    };
  },
  async nextURL({ url }, _context, win) {
    const doc = win.document;
    const panel = activePanel(doc, activeServerButton(doc));
    const links = [...panel.querySelectorAll('a.apx-episode-link[href*="/play/"]')];
    const cleanPath = (value) => value.replace(/\/$/, '');
    let index = links.findIndex((a) => cleanPath(safeURL(a.getAttribute('href'), url.href)?.pathname || '') === cleanPath(url.pathname));
    if (index < 0) index = links.findIndex((a) => a.classList.contains('is-current'));
    const next = index >= 0 ? safeURL(links[index + 1]?.getAttribute('href'), url.href) : null;
    return next && next.origin === url.origin && apiphim.isWatch(next) ? next.href : null;
  },
  async findEpisode(row, { doc, url, win }) {
    const wantedLane = laneKey(row.lane);
    const buttons = [...doc.querySelectorAll('[data-apx-server-button]')];
    const matchingButtons = buttons.filter((btn) => {
      const label = btn.getAttribute('data-apx-server-label') || btn.getAttribute('data-apx-translation-kind') || btn.textContent;
      return laneKey(label) === wantedLane;
    });
    const panels = (matchingButtons.length ? matchingButtons : buttons).map((btn) => activePanel(doc, btn));
    const seen = new Set();
    const matches = [];
    for (const panel of panels) {
      if (!panel || seen.has(panel)) continue;
      seen.add(panel);
      for (const link of panel.querySelectorAll('a.apx-episode-link[href*="/play/"]')) {
        if (episodeKey(cleanEpLabel(link)) === episodeKey(row.episode)) matches.push(link);
      }
    }
    const target = matches.length === 1 ? safeURL(matches[0].getAttribute('href'), url) : null;
    return target?.origin === win.location.origin ? { url: target.href, lane: row.lane } : null;
  },
});
