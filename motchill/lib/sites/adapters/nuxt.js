// Nuxt application: https://motchillbl.net/xem-phim/<film>/tap-<n>.
// Its JW player lives in a same-origin iframe created only after the poster is clicked.
import { defineSite, pathDetail, pathRoute } from '../core/adapter.js';
import { labelledServers } from '../core/servers.js';

const PLAYER = 'section[aria-label="Trình phát tập phim"]';
const SERVER = `${PLAYER} button`;
const isSelected = (node) => node.classList.contains('bg-[#00CC4C]');

export const nuxt = defineSite({
  id: 'nuxt',
  detect: ({ assets, has }) => /\/_nuxt\//.test(assets) && has('#__nuxt'),
  playButton: `${PLAYER} .aspect-video button`,
  watchRoute: pathRoute(/^\/xem-phim\/([^/]+)\/([^/.]+)\/?$/),
  detailRoute: pathDetail(/^\/phim\/([^/]+)\/?$/),
  search: { path: '/tim-kiem', param: 'q' },
  home: [
    { selector: 'main#main-content > div > section:nth-of-type(2)', position: 'before' },
    { selector: 'main#main-content', position: 'prepend' },
  ],
  episodeLinks: 'section[aria-label^="Danh sách các tập"] a[href]',
  servers: {
    nodes: (doc) => labelledServers(doc, SERVER).map(({ node }) => node),
    selected: isSelected,
    translations: (doc) =>
      labelledServers(doc, SERVER).map((entry) => ({ ...entry, selected: isSelected(entry.node) })),
  },
});
