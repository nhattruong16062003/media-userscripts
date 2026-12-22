// VN2 (ASP.NET): https://www.motchillhh.net/phim/<film>/tap-<n>-<translation>[-vn2[-sv<k>]]-<id>.
// Player: JW inside vn2data.com. Every translation and server is its own address.
import { defineSite, pathDetail } from '../core/adapter.js';
import { translationKey } from '../core/text.js';

const WATCH = /^\/phim\/([^/]+)\/(tap-(?:\d+|full))-(vietsub|thuyet-minh|long-tieng)(?:-[a-z0-9-]*?)?-(\d+)\/?$/i;

export const vn2 = defineSite({
  id: 'vn2',
  detect: ({ has }) => has('#main .devsite-top-section'),
  // The page redirects the whole tab when it finds itself in an iframe.
  needsPageLoad: true,
  watchRoute({ pathname: path }) {
    const match = path.match(WATCH);
    return match ? { slug: match[1], episode: match[2].toLowerCase(), path } : null;
  },
  detailRoute: pathDetail(/^\/phim\/([^/]+?)-\d+\/?$/),
  home: [
    { selector: '#content', position: 'prepend' },
    { selector: '#main', position: 'prepend' },
  ],
  poster: (doc) => doc.querySelector('img[alt^="Avatar: Phim"]')?.src || '',
  episodeLinks: '#listSub a[href],#listTm a[href]',
  selectVariant: ({ page }) => ({ language: translationKey(page.pathname.match(WATCH)?.[3]) }),
  linkLanguage: (target) => translationKey(target.pathname.match(WATCH)?.[3]),
  servers: {
    areRoutes: true,
    translations: () => [],
    container: (doc) => doc.querySelector('.boxplay .num_film2'),
  },
});
