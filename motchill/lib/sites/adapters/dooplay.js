// DooPlay WordPress theme: https://motchillkd.online/, https://motchillyy.org/, https://motchillsc.mom/.
import { defineSite } from '../core/adapter.js';

// Theme folder names are deployment choices; the contract is DooPlay's own
// enqueue handle on its own asset path.
const hasDooPlayAsset = ({ doc, pathOf }) =>
  [...doc.querySelectorAll('link#dooplay-css[href],script#dt_main_ajax-js[src]')].some((el) => {
    const asset = pathOf(el.getAttribute('href') || el.getAttribute('src'));
    return el.id === 'dooplay-css'
      ? /\/themes\/[^/]+\/assets\/css\/front\.style\.min\.css$/.test(asset)
      : /\/themes\/[^/]+\/assets\/js\/front\.ajax\.min\.js$/.test(asset);
  });

export const dooplay = defineSite({
  id: 'dooplay',
  detect: (page) =>
    /\/themes\/motchill2\//.test(page.assets) ||
    hasDooPlayAsset(page) ||
    page.has('.dooplay_player,#dooplay_player_response'),
  watchRoute({ pathname: path }) {
    const movie = path.match(/^\/(?:phim-le|movies)\/([^/]+)\/?$/);
    if (movie) return { slug: movie[1], episode: 'full', path };
    // /xem-phim/tam-sinh-tam-the-tap-1/, /tap-phim/...-tap-1, /episodes/...-1x1/
    const episode = path.match(/^\/(?:xem-phim|tap-phim|episodes)\/(.+)-(?:tap-|episode-|\d+x)(\d+)\/?$/i);
    return episode ? { slug: episode[1], episode: 'tap-' + episode[2], path } : null;
  },
  detailRoute({ pathname: path }) {
    const match = path.match(/^\/(phim-bo|tvshows|phim-le|movies)\/([^/]+)\/?$/);
    return match ? { slug: match[2], path, isWatch: /^(?:phim-le|movies)$/.test(match[1]) } : null;
  },
  search: { path: '/', param: 's' },
  home: [
    { selector: '#contenedor .module', position: 'before' },
    { selector: '#contenedor .content', position: 'prepend' },
    { selector: '#contenedor', position: 'prepend' },
  ],
  episodeLinks:
    '.episodiotitle a[href],.episodios a[href],a[href*="/xem-phim/"],a[href*="/tap-phim/"],a[href*="/episodes/"]',
  servers: { buttons: '.dooplay_player_option', containers: '#playeroptions' },
  ads: {
    css: '#bottom-sticky-ad, .ads-728x90-container, a:has(img[src*="/wp-content/ADS/"]) { display: none !important; }',
  },
});
