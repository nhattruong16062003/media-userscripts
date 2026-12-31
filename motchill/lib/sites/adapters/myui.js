// Yii + MyUI theme: https://motchillv.fun/phim/thuong-cong-chua/tap-1,
// https://motchillv.us/xem-phim/thuong-cong-chua-xem-tap-1.
import { defineSite, pathDetail, pathRoute } from '../core/adapter.js';

const nestedWatch = pathRoute(/^\/phim\/([^/]+)\/([^/]+)\/?$/);

function flatWatch(target) {
  const match = target.pathname.match(/^\/xem-phim\/(.+)-xem-(tap-\d+|full)\/?$/i);
  return match ? { slug: match[1], episode: match[2].toLowerCase(), path: target.pathname } : null;
}

export const myui = defineSite({
  id: 'myui',
  detect: ({ assets, has }) => /\/themes\/motchill\/.*yii\.js/.test(assets) || has('.myui-header__top'),
  watchRoute: (target) => nestedWatch(target) || flatWatch(target),
  detailRoute: pathDetail(/^\/phim\/([^/]+)\/?$/),
  search: { path: '/', param: 'search' },
  home: [
    { selector: 'body > .container > .row', position: 'before' },
    { selector: 'body > .container', position: 'prepend' },
    { selector: '.myui-panel', position: 'before', exclude: 'header,.myui-sidebar' },
  ],
  episodeLinks: '#servers-container .tab-pane.active a[href],.myui-content__list a[href]',
  detailLinks: '#servers-container .tab-pane a[href],.myui-content__list a[href]',
  servers: {
    buttons: '.streaming-server',
    containers: '.tip-change-server,.myui-player__item .player-box,.player-controls,#main-player,.video-footer',
  },
  ads: {
    // Không ẩn #player-click-layer: đây có thể là lớp bật Play, không xác định là quảng cáo.
    css: '.ads-banner, .catfish, a:has(img[src*="/ads/"]) { display: none !important; }',
  },
});
