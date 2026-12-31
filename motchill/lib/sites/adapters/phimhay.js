// "PhimHay" Next.js application: https://motchillhd.io/.
//   /xem-phim/<film>.<id>?ver=<translation>&ss=<season>&ep=<n>
// Its player, api.phimhay.lat/player, relays to the server chosen in #embed-frame.
import { defineSite } from '../core/adapter.js';
import { text } from '../core/dom.js';
import { labelledServers } from '../core/servers.js';

const WATCH = /^\/xem-phim\/([^/.]+)\.([\w-]{6,})\/?$/;
const DETAIL = /^\/phim\/([^/.]+)\.([\w-]{6,})\/?$/;
const TRANSLATIONS = { 1: 'vietsub', 3: 'thuyet-minh' };
const SERVER = '.pc-server-item';

// Every season shares the film's slug; keep them apart the way other sites name them.
const seasonSlug = (slug, season) => (season > 1 ? `${slug}-phan-${season}` : slug);
const translationOf = (target) => TRANSLATIONS[target.searchParams.get('ver') || 1] || '';
const numberParam = (target, name) => Number(target.searchParams.get(name) || 1);

export const phimhay = defineSite({
  id: 'phimhay',
  detect: ({ isNext, doc, pathOf, has }) =>
    isNext &&
    !has('iframe#embed-player') &&
    [...doc.querySelectorAll('a[href*="/phim/"],a[href*="/xem-phim/"]')].some((a) => {
      const path = pathOf(a.getAttribute('href'));
      const match = path.match(DETAIL) || path.match(WATCH);
      return !!match && !/^\d+$/.test(match[2]);
    }),
  episodeInQuery: true,
  // After a server is chosen the application pins that source and ignores its own episode links.
  needsPageLoad: true,
  watchRoute(target) {
    const match = target.pathname.match(WATCH);
    const episode = numberParam(target, 'ep');
    if (!match || !Number.isInteger(episode) || episode < 1) return null;
    return {
      slug: seasonSlug(match[1], numberParam(target, 'ss')),
      episode: 'tap-' + episode,
      path: target.pathname + target.search,
    };
  },
  detailRoute(target) {
    const match = target.pathname.match(DETAIL);
    return match ? { slug: match[1], path: target.pathname, isWatch: false } : null;
  },
  search: { path: '/tim-kiem', param: 'q' },
  home: [
    { selector: '#wrapper .cards-row', position: 'before' },
    { selector: '#wrapper', position: 'prepend' },
  ],
  episodeLinks: '.de-eps a.item[href]',
  // The address names the translation being watched; the episode tabs only list others.
  selectVariant: ({ page }) => ({ language: translationOf(page) }),
  linkLanguage: translationOf,
  servers: {
    buttons: SERVER,
    container: (doc) => doc.querySelector('.player-dock') || doc.querySelector('.watch-player'),
    // The rest of the button repeats the episode number and quality.
    label: (node) => text(node.querySelector('strong')),
    translations: (doc) => labelledServers(doc, SERVER, { labelOf: (node) => text(node.querySelector('strong')) }),
  },
});
