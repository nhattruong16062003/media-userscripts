// Server-rendered RoPhim with inline Artplayer/HLS or embed fallback: https://www.rophim.id/.
//   /<film>-tap-01.html?server=Vietsub
import { bounded, isFrameURL, safeURL } from '../core.js';
import { episodeKey, laneKey, movieIdentity } from '../identity.js';
import { defineAdapter } from './adapter.js';

const WATCH = /^\/([a-z0-9-]+)-(tap-[^/]+|full)\.html$/i;

const cleanEpText = (node) => (node?.textContent || '').replace(/^[▶►]\s*/, '').replace(/\s+/g, ' ').trim();

function readMovieLd(doc) {
  for (const script of doc.querySelectorAll('script[type="application/ld+json"]')) {
    try {
      const value = JSON.parse(script.textContent);
      const list = Array.isArray(value) ? value : value?.['@graph'] || [value];
      const movie = list.find((entry) => entry && ['Movie', 'TVSeries'].includes(entry['@type']));
      if (movie) return movie;
    } catch {
      /* malformed JSON-LD */
    }
  }
  return {};
}

function panelForLane(doc, lane) {
  const buttons = [...doc.querySelectorAll('.rp-srv-btn[data-srv-tab]')];
  const wanted = laneKey(lane);
  const match =
    buttons.find((btn) => laneKey(btn.dataset.srvName || btn.textContent) === wanted) ||
    buttons.find((btn) => btn.classList.contains('is-active'));
  if (match?.dataset.srvTab) {
    const panel = doc.querySelector(`.rp-ep-panel[data-srv-panel="${match.dataset.srvTab}"]`);
    if (panel) return panel;
  }
  return doc.querySelector('.rp-ep-panel:not([hidden]), .rp-de-eps') || doc;
}

export const artStage = defineAdapter({
  kind: 'art-stage',
  pageLoads: true,
  isWatch: (url) => WATCH.test(url.pathname),
  filmSlug: (url) => url.pathname.match(WATCH)?.[1] || '',
  autoNext(win) {
    const btn = win.document.getElementById('autoNextBtn');
    if (btn) return btn.getAttribute('aria-pressed') === 'true';
    try {
      return win.localStorage.getItem('autoNextEpisode') === 'true';
    } catch {
      return false;
    }
  },
  detect({ doc, url }) {
    const root = doc.getElementById('watchRoot');
    const stage = doc.querySelector('#rpArtPlayer.rp-art-stage, .rp-art-stage');
    if (!root || !stage) return null;
    const frame = [...stage.querySelectorAll('iframe[src]')].find((node) => isFrameURL(node.src)) || null;
    return frame ? { url, frame, root, stage } : { url, player: '#rpArtPlayer', root, stage };
  },
  playerBox: ({ stage }) => stage?.closest('.rp-player-ratio') || stage || null,
  context({ kind, url, root, stage }, doc) {
    const ld = readMovieLd(doc);
    const movie = bounded(root.dataset.slug || artStage.filmSlug(url));
    const title = bounded(
      root.dataset.title ||
        doc.querySelector('.rp-wm-title a, .rp-wm-title')?.textContent?.trim() ||
        (doc.querySelector('meta[property="og:title"]')?.content || doc.title)
          .replace(/^Xem\s+phim\s+/i, '')
          .replace(/\s+Tập\s+\d+.*$/i, '')
          .trim(),
    );
    const activeEp = doc.querySelector('.rp-ep-item.is-active');
    const episode = bounded(root.dataset.epName || cleanEpText(activeEp) || root.dataset.epSlug || '');
    const lane = bounded(
      url.searchParams.get('server') ||
        stage.dataset.server ||
        doc.querySelector('.rp-srv-btn.is-active')?.dataset.srvName ||
        doc.querySelector('.rp-srv-btn.is-active')?.textContent?.trim() ||
        'Vietsub',
    );
    const rawYear =
      String(ld.datePublished || '').match(/\b(19|20)\d{2}\b/)?.[0] ||
      (doc.querySelector('meta[property="og:title"]')?.content || doc.title).match(/\(\s*((?:19|20)\d{2})\s*\)/)?.[1] ||
      '';
    const canonical = new URL(url.pathname, url.origin);
    if (lane) canonical.searchParams.set('server', lane);
    return {
      source: kind,
      movie,
      movieID: movie,
      title,
      episode,
      episodeID: bounded(root.dataset.epSlug || url.pathname),
      season: title.match(/phần\s*(\d+)/i)?.[1] || '1',
      lane,
      server: lane,
      url: canonical.href,
      ...movieIdentity({
        origin_name: root.dataset.origin || ld.alternateName || '',
        year: rawYear,
        poster: root.dataset.poster || doc.querySelector('meta[property="og:image"]')?.content || '',
      }),
    };
  },
  async nextURL({ root, url }, context, win) {
    const doc = win.document;
    const scope = panelForLane(doc, context.lane);
    const links = [...scope.querySelectorAll('a.rp-ep-item[href]')];
    let index = links.findIndex((a) => safeURL(a.getAttribute('href'), url.href)?.pathname === url.pathname);
    if (index < 0) index = links.findIndex((a) => a.classList.contains('is-active'));
    const nextHref =
      (index >= 0 ? links[index + 1]?.getAttribute('href') : '') ||
      root?.dataset.nextUrl ||
      doc.querySelector('.rp-art-upnext-go[href], .rp-pc-gold[href]')?.getAttribute('href') ||
      '';
    const target = safeURL(nextHref, url.href);
    return target && target.origin === url.origin && artStage.isWatch(target) ? target.href : null;
  },
  async findEpisode(row, { doc, url, win }) {
    const scope = panelForLane(doc, row.lane);
    const matches = [...scope.querySelectorAll('a.rp-ep-item[href]')].filter(
      (link) => episodeKey(cleanEpText(link)) === episodeKey(row.episode),
    );
    const target = matches.length === 1 ? safeURL(matches[0].getAttribute('href'), url) : null;
    if (!target || target.origin !== win.location.origin) return null;
    const lane = target.searchParams.get('server') || row.lane;
    return { url: target.href, lane };
  },
});
