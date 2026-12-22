// https://motchill.garden/ (WordPress, plugin apiphim, theme xemphim).
import { defineSite, pathDetail, pathRoute } from '../core/adapter.js';

export const apiphim = defineSite({
  id: 'apiphim',
  detect: ({ assets, has }) => /\/plugins\/apiphim\/|\/themes\/xemphim\//.test(assets) || has('.apx-site-header'),
  watchRoute: pathRoute(/^\/play\/([^/]+)\/([^/]+)\/?$/),
  detailRoute: pathDetail(/^\/intro\/([^/]+)\/?$/),
  search: { path: '/', param: 's' },
  home: [
    { selector: '.topmovie-wrapper', position: 'before' },
    { selector: '.apx-home-discovery', position: 'before' },
    { selector: '.home-sections-layout', position: 'before' },
    { selector: 'main', position: 'prepend' },
    { selector: '.apx-main', position: 'prepend' },
  ],
  episodeLinks: 'a[href*="/play/"]',
  servers: { buttons: '[data-apx-server-button]', containers: '.apx-flat-subtabs,[role="tablist"]' },
  ads: {
    // Không chặn iframe player; chỉ ẩn những vị trí/URL quảng cáo đã đọc từ source.
    css: `
      [data-apiphim-catfish-item], .gx-header-links,
      iframe[src*="vietpub.com/statics/"],
      a[href^="https://getshort.link/giaitri.xyz"] { display: none !important; }
    `,
  },
});
