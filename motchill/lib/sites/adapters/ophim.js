// OPhim WordPress theme, the most common Motchill source. Two URL shapes:
//   classic  /xem-phim/<film>/<episode>   https://motchillbi.biz/
//   ophim    /phim/<film>/<episode>       https://motchillt.nl/, https://motchillxq.cc/
import { defineSite, pathDetail, pathRoute } from '../core/adapter.js';
import { text } from '../core/dom.js';
import { normalize, translationKey } from '../core/text.js';

const LISTING = '(?:danh-sach|the-loai|quoc-gia|nam|tim-kiem|phim|xem-phim)';

// JSON-LD appends " Motchill" to both film names while the page heading is
// clean. Drop the suffix only when that independent heading confirms it.
function cleanNames({ title, original }, doc) {
  const confirmed = (value, node) => {
    const clean = String(value)
      .replace(/\s+Motchill\s*$/i, '')
      .trim();
    const heading = node?.getAttribute('title') || text(node);
    return clean !== value && normalize(clean) === normalize(heading) ? heading.trim() : value;
  };
  return {
    title: confirmed(title, doc.querySelector('h1[itemprop="name"] a[title],h1 [itemprop="name"]')),
    original: confirmed(original, doc.querySelector('h2.real-name a[title],h2 .real-name')),
  };
}

const shared = {
  search: { path: '/', param: 's' },
  home: [
    { selector: '.list-films', position: 'before' },
    { selector: '.film-moi', position: 'before' },
    { selector: '#content', position: 'prepend' },
  ],
  episodeLinks: '.list-episode a[href],#episodes a[href]',
  linkLanguage: (_target, link) => {
    const group = link?.closest?.('#episodes > span');
    return group ? translationKey(text(group.querySelector('h3'))) : '';
  },
  servers: { buttons: '.streaming-server', containers: '.tip-change-server,.control-items__servers' },
  cleanNames,
  lockable: true,
  nativeCompletion: true,
  embedFrame: '#player iframe',
  legacyPositionKey: 'OPCMS-PlayerPosition-',
  directSource: true,
  ads: {
    // Banner trên/dưới, banner dưới trình phát, popup, nút "Ẩn QC" và menu chia sẻ.
    css: `
      .cat-footer-wrapper,
      .cat-header-wrapper,
      .container-aam,
      .container-aam-player,
      .aam-banner-wrapper,
      #popup-overlay,
      .hide-qc,
      .mc-toast,
      .jwplayer .jw-settings-sharing,
      .jwplayer .jw-sharing-menu {
        display: none !important;
      }
    `,
    // Popup có thể đã khoá cuộn trang trước khi script chạy.
    prepare() {
      if (document.body) document.body.style.overflow = '';
    },
  },
};

const classicRoute = /^\/xem-phim\/([^/]+)\/([^/]+)\/?$/;

export const ophimClassic = defineSite({
  ...shared,
  id: 'ophim-classic',
  detect: ({ path, listedEpisodes }) =>
    classicRoute.test(path) && listedEpisodes.some((episode) => classicRoute.test(episode)),
  watchRoute: pathRoute(classicRoute),
  detailRoute: pathDetail(/^\/(?:xem-phim|phim)\/([^/]+)\/?$/),
});

const nestedRoute = pathRoute(/^\/(?:phim|xem-phim)\/([^/]+)\/([^/]+)\/?$/);
const rootRoute = pathRoute(new RegExp(`^/(?!${LISTING}/)([^/]+)/(tap-[^/]+)/?$`, 'i'));
const nestedDetail = pathDetail(/^\/phim\/([^/]+)\/?$/);
const rootDetail = pathDetail(/^\/(?!(?:danh-sach|the-loai|quoc-gia|nam|tim-kiem)\/)([a-z0-9-]+)-\d{3,}\/?$/i);

export const ophim = defineSite({
  ...shared,
  id: 'ophim',
  detect: ({ assets, listedEpisodes, has }) =>
    /\/themes\/ophim-theme-motchill[^/]*\//.test(assets) ||
    (/\/themes\/motchill\//.test(assets) &&
      (has('.streaming-server,#player-video,#episodes,.list-episode,.list-films') ||
        listedEpisodes.some((episode) => /^\/[^/]+\/tap-[^/]+\/?$/i.test(episode)))) ||
    (has('.tip-change-server,.server-episode-block,.phoneContent') &&
      listedEpisodes.some((episode) => /^\/(?:phim\/)?[^/]+\/[^/]+\/?$/.test(episode))),
  watchRoute: (target) => nestedRoute(target) || rootRoute(target),
  detailRoute: (target) => nestedDetail(target) || rootDetail(target),
});
