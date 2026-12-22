// Laravel + Inertia site whose Artplayer lives in the page itself: https://rophimmm.online/.
//   /phim/<film>/<tap-01>?server=<translation>
import { bounded } from '../core.js';
import { episodeKey, laneKey, movieIdentity } from '../identity.js';
import { defineAdapter } from './adapter.js';

const WATCH = /^\/phim\/([^/]+)\/(tap-[^/]+|full)\/?$/i;
const PLAYER = '.art-video-player';

/** Film data the server embedded in the first page load. It lists every episode of the film. */
function readProps(doc) {
  try {
    const { component, props } = JSON.parse(
      doc.querySelector('script[data-page][type="application/json"]').textContent,
    );
    return component === 'Movies/Watch' && props.movie?.slug && Array.isArray(props.episodes) ? props : null;
  } catch {
    return null;
  }
}
const slugOf = (url) => url.pathname.match(WATCH)?.[2];
const episodeURL = (url, slug, server) => {
  const target = new URL(url.pathname.replace(/[^/]+\/?$/, slug), url);
  if (server) target.searchParams.set('server', server);
  return target.href;
};

export const inertia = defineAdapter({
  kind: 'inertia',
  pageLoads: true,
  autoNext: () => true, // The site has no such switch.
  isWatch: (url) => WATCH.test(url.pathname),
  filmSlug: (url) => url.pathname.match(WATCH)[1],
  detect({ data, url }) {
    const props = readProps(data);
    const episode = props?.episodes.find((entry) => entry.slug === slugOf(url));
    if (!episode || props.movie.slug !== inertia.filmSlug(url)) return null;
    return { url, movie: props.movie, episodes: props.episodes, episode, server: serverOf(url, props), player: PLAYER };
  },
  playerBox: ({ player }, doc) => doc.querySelector(player)?.closest('section'),
  context: ({ kind, url, movie, episode, server }) => ({
    source: kind,
    movie: bounded(movie.slug),
    movieID: String(movie.id),
    title: bounded(movie.name),
    episode: bounded(episode.name),
    episodeID: String(episode.id),
    season: movie.name.match(/phần\s*(\d+)/i)?.[1] || '1',
    lane: bounded(server.name),
    server: bounded(server.slug),
    url: episodeURL(url, episode.slug, server.slug),
    ...movieIdentity({
      origin_name: movie.original_name,
      year: movie.release_year,
      poster: movie.poster_url,
    }),
  }),
  async nextURL({ url, episodes, episode, server }) {
    const number = (entry) => Number(episodeKey(entry.name));
    const next = episodes.filter((entry) => number(entry) === number(episode) + 1);
    return next.length === 1 ? episodeURL(url, next[0].slug, server.slug) : null;
  },
  async findEpisode(row, { site }) {
    if (laneKey(row.lane) !== laneKey(site.server.name)) return null;
    const matches = site.episodes.filter((entry) => episodeKey(entry.name) === episodeKey(row.episode));
    return matches.length === 1
      ? { url: episodeURL(site.url, matches[0].slug, site.server.slug), lane: site.server.name }
      : null;
  },
});

function serverOf(url, { episode, movie, keyServers }) {
  const slug = url.searchParams.get('server') || episode?.server_slug || '';
  const listed = (Array.isArray(keyServers) ? keyServers : []).find((entry) => entry?.slug === slug);
  return { slug, name: listed?.name || slug.replace(/-/g, ' ') || movie.language || '' };
}
