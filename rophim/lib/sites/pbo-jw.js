// Server-rendered RoPhim with inline JWPlayer (#pboplayer): https://rophimx.pro/.
//   /xem-phim/<film>-<hexid>  (detail: /phim/<film>)
import { bounded, safeURL } from '../core.js';
import { episodeKey, laneKey, movieIdentity } from '../identity.js';
import { defineAdapter } from './adapter.js';

const WATCH = /^\/xem-phim\/([a-z0-9-]+)-([0-9a-f]{3,12})\/?$/i;

function listForCurrent(doc, url) {
  const lists = [...doc.querySelectorAll('.list_episodes')];
  for (const list of lists) {
    const links = [...list.querySelectorAll('.de-eps a[href]')];
    const active =
      links.find((a) => safeURL(a.getAttribute('href'), url.href)?.pathname === url.pathname) ||
      links.find((a) => a.closest('span.current') || a.classList.contains('current'));
    if (active) return { list, links, active };
  }
  return { list: null, links: [], active: null };
}

function laneForList(doc, list) {
  if (list) {
    const showClass = [...list.classList].find((cls) => /^show-list-\d+$/i.test(cls));
    if (showClass) {
      const btn = doc.querySelector(`button.server-button[data-name="${showClass}"]`);
      if (btn?.textContent?.trim()) return btn.textContent.trim();
    }
  }
  return doc.querySelector('button.server-button.active')?.textContent?.trim() || 'Vietsub';
}

export const pboJw = defineAdapter({
  kind: 'pbo-jw',
  pageLoads: true,
  isWatch: (url) => WATCH.test(url.pathname),
  filmSlug: (url) => url.pathname.match(WATCH)?.[1] || '',
  detect({ doc, url }) {
    if (!doc.getElementById('pboplayer') || !doc.querySelector('.list_episodes .de-eps a[href], #episodes-list .de-eps a[href]'))
      return null;
    return { url, player: '#pboplayer' };
  },
  playerBox: (_site, doc) => doc.querySelector('.watch-player') || null,
  context({ kind, url }, doc) {
    const breadLink = doc.querySelector('.wp-bread a[href*="/phim/"]');
    const breadPath = safeURL(breadLink?.getAttribute('href'), url.href)?.pathname || '';
    const movie = bounded(breadPath.match(/^\/phim\/([^/]+)\/?$/)?.[1] || pboJw.filmSlug(url));
    const movieID = bounded(doc.getElementById('filmid')?.value || movie);
    const { list, active } = listForCurrent(doc, url);
    const breadTitle = breadLink?.getAttribute('title')?.trim() || '';
    const [rawTitle, rawOrigin = ''] = breadTitle
      ? breadTitle.split(/\s+-\s+/)
      : [
          (doc.querySelector('meta[property="og:title"]')?.content || doc.title)
            .replace(/^Xem\s+Phim\s+/i, '')
            .replace(/\s+Tập\s+\d+.*$/i, '')
            .replace(/\s*\|.*$/, '')
            .trim(),
          '',
        ];
    const title = bounded(rawTitle.trim());
    const episode = bounded((active?.textContent || '').replace(/\s+/g, ' ').trim() || 'Tập 1');
    const lane = bounded(laneForList(doc, list));
    const server = bounded(
      doc.querySelector('#server-dropdown a.streaming-server.active, #server-dropdown a.streaming-server')?.textContent?.trim() || '',
    );
    return {
      source: kind,
      movie,
      movieID,
      title,
      episode,
      episodeID: bounded(active?.dataset.episodeId || url.pathname),
      season: title.match(/(?:phần|season)\s*(\d+)/i)?.[1] || title.match(/\s(\d+)$/)?.[1] || '1',
      lane,
      server,
      url: url.origin + url.pathname,
      ...movieIdentity({
        origin_name: rawOrigin.trim(),
        poster: doc.querySelector('meta[property="og:image"]')?.content || '',
      }),
    };
  },
  async nextURL({ url }, _context, win) {
    const { links, active } = listForCurrent(win.document, url);
    const index = active ? links.indexOf(active) : -1;
    const target = index >= 0 ? safeURL(links[index + 1]?.getAttribute('href'), url.href) : null;
    return target && target.origin === url.origin && pboJw.isWatch(target) ? target.href : null;
  },
  async findEpisode(row, { doc, url, win }) {
    const wantedLane = laneKey(row.lane);
    const buttons = [...doc.querySelectorAll('button.server-button[data-name]')];
    const matched = buttons.find((btn) => laneKey(btn.textContent) === wantedLane);
    const scope =
      (matched?.dataset.name && doc.querySelector(`.list_episodes.${matched.dataset.name}`)) ||
      (buttons.length <= 1 ? doc.querySelector('.list_episodes') : null);
    if (!scope) return null;
    const matches = [...scope.querySelectorAll('.de-eps a[href]')].filter(
      (a) => episodeKey(a.textContent) === episodeKey(row.episode),
    );
    const target = matches.length === 1 ? safeURL(matches[0].getAttribute('href'), url) : null;
    return target?.origin === win.location.origin ? { url: target.href, lane: matched?.textContent?.trim() || row.lane } : null;
  },
});
