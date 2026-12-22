// Yii + MyUI theme: https://motchillv.fun/phim/thuong-cong-chua/tap-1.
import { defineSite, pathDetail, pathRoute } from '../core/adapter.js';

export const myui = defineSite({
  id: 'myui',
  detect: ({ assets, has }) => /\/themes\/motchill\/.*yii\.js/.test(assets) || has('.myui-header__top'),
  watchRoute: pathRoute(/^\/phim\/([^/]+)\/([^/]+)\/?$/),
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
    containers: '.tip-change-server,.myui-player__item .player-box,.player-controls',
  },
  ads: {
    // Không ẩn #player-click-layer: đây có thể là lớp bật Play, không xác định là quảng cáo.
    css: '.ads-banner, .catfish, a:has(img[src*="/ads/"]) { display: none !important; }',
  },
});
