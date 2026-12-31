// MotchillTV (motchill88.space / motchill88.online). HDCPlayer changes the last id with pushState
// for each server. The episode grid keeps one canonical link per translation.
import { defineSite, pathDetail, pathRoute } from '../core/adapter.js';
import { text } from '../core/dom.js';
import { knownEmbedPage } from '../core/hosts.js';
import { episodeKey, translationKey } from '../core/text.js';
import { url } from '../core/url.js';

const watchRoute = pathRoute(/^\/(?:xem-phim\/)?([a-z0-9-]+)\/(tap-[a-z0-9-]+-\d+)\/?$/i);
const nestedDetail = pathDetail(/^\/phim\/([a-z0-9-]+)\/?$/i);
const legacyDetail = pathDetail(/^\/([a-z0-9-]+)-\d+\/?$/i);
const buttons = '#box-player .streaming-server[data-id]';
const episodeLinks = '.sf-ep-grid[data-server] a[href]';

function currentEpisode({ doc, page, route, links }) {
  const key = episodeKey(route.episode);
  const marked = [];
  for (const link of links) {
    const target = url(link.getAttribute('href'), page.href);
    if (target?.origin !== page.origin) continue;
    if (target.pathname === page.pathname) return link;
    if (!link.classList.contains('current')) continue;
    const item = watchRoute(target);
    if (item?.slug === route.slug && episodeKey(item.episode) === key) marked.push(link);
  }
  // A tab can be opened just to browse other episodes. Only the playing link
  // and an id from this episode's real server buttons prove an alternate URL.
  const id = route.episode.split('-').pop();
  if (![...doc.querySelectorAll(buttons)].some((node) => node.dataset.id === id)) return null;
  return marked.length === 1 ? marked[0] : null;
}

export const mct = defineSite({
  id: 'mct',
  detect: ({ assets, has }) =>
    /\/js\/mct-stream-boot\.js(?:\n|$)/.test(assets) ||
    (has('.sf-page') && (has('#sf-player-slot') || /\/js\/mct-ui-core\.js(?:\n|$)/.test(assets))),
  watchRoute,
  detailRoute: (target) => nestedDetail(target) || legacyDetail(target),
  home: [{ selector: '.sf-home-stack', position: 'prepend' }],
  historyDrawer: { selector: '.sf-mobile-drawer .sf-drawer-list', itemClass: 'sf-drawer-item' },
  historyCss: `
    .sf-home-stack .mh-continue { scroll-margin-top: 90px; }
    .sf-header .sf-nav-wrap:has(.mh-menu) { min-width: max-content; }
    .sf-header .sf-header-left:has(.mh-menu) .sf-search-wrap { min-width: 0 !important; }
    @media (max-width: 1350px) {
      .sf-header .sf-nav:has(.mh-menu) > li > a { padding-inline: 4px !important; }
    }
  `,
  playerCss: `
    .mc-player-stage > :is(.mc-player-status,.mc-player-retry,.mc-player-back) { z-index: 2147483646 !important; }
    html.mc-managed-page #box-player > .tip-change-server { display: none !important; }
    /* HDC replaces the iframe on server change. Keep its replacement visible
       so the bridge can find it before it has the mc-managed-target class. */
    html.mc-managed-page #box-player #sf-player-dock #player.mc-managed-path > iframe[allowfullscreen] {
      display: block !important; position: fixed !important; inset: 0 !important;
      width: 100vw !important; height: 100vh !important;
    }
  `,
  search: { path: '/', param: 'search' },
  ads: {
    prepare() {
      // This deferred script navigates the film tab to about:blank and calls
      // history.back(). Leave the page's player and signing scripts intact.
      document
        .querySelector('script[defer][src="/error.js"][disable-devtool-auto]')
        ?.removeAttribute('disable-devtool-auto');
    },
  },
  episodeLinks,
  currentEpisode,
  episodeLabel: (node) => text(node.querySelector('.sf-ep-full')) || node.title,
  linkLanguage: (_, node) => translationKey(node?.closest('.sf-ep-grid')?.dataset.server),
  cleanNames: ({ title, original }, doc) => ({
    title: text(doc.querySelector('.sf-wm-title a,.sf-detail-h1 .title')) || title,
    original:
      text(doc.querySelector('.sf-wm-origin,.sf-detail-h2 .real-name')).replace(/\s*·\s*\d{4}$/, '') || original,
  }),
  yearText: (doc) => text(doc.querySelector('.sf-wm-origin,.sf-detail-h2 .real-name')),
  servers: { buttons, containers: '#box-player .tip-change-server', areRoutes: true },
  nativeStartupFrame: '#sf-player-dock #player > iframe[allowfullscreen]',
  shellEmbed: (source) =>
    source?.protocol === 'https:' &&
    !source.port &&
    source.hostname.endsWith('.streamc.xyz') &&
    source.pathname === '/embed.php' &&
    !!source.searchParams.get('hash') &&
    knownEmbedPage(source.href),
  markServer(node, selected) {
    node.classList.toggle('btn-success', selected);
    node.classList.toggle('active', selected);
    node.setAttribute('aria-pressed', String(selected));
  },
  isCompletionMessage: (data) =>
    data === 'ended' ||
    data === 'videoEnded' ||
    data?.type === 'edgeplayer:ended' ||
    data?.type === 'ended' ||
    data?.event === 'ended' ||
    data?.event === 'complete',
  directSource: true,
  syncEpisode(doc, page) {
    for (const node of doc.querySelectorAll('.sf-watch-title span,.sf-mini-ep')) node.textContent = page.episode;
    const chapter = doc.querySelector('.sf-wm-title .chapter-name');
    if (chapter) chapter.textContent = ' - ' + page.episode;
    const current = doc.querySelector('.sf-ep-grid a.current');
    const pane = current?.closest('[data-srv-pane]');
    if (pane && !pane.classList.contains('is-active')) {
      const tab = [...doc.querySelectorAll('.js-sf-srvtab')].find((el) => el.dataset.srvIdx === pane.dataset.srvPane);
      tab?.click();
    }
  },
});
