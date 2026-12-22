// Next.js "title" application: https://rophim.garden/<locale>/watch/<title-id>?ep=<n>.
// Player: Artplayer inside drive.vrss.stream.
import { bounded, isFrameURL } from '../core.js';
import { episodeKey, movieIdentity } from '../identity.js';
import { defineAdapter } from './adapter.js';
import { rscValues } from './rsc.js';

const WATCH = /^\/([a-z]{2}(?:-[A-Z]{2})?)\/watch\/([\da-f]{32})\/?$/;
const numberOf = (url) => url.searchParams.get('ep') || '1';
const episodeURL = (url, number) => {
  const target = new URL(url.pathname, url);
  target.searchParams.set('ep', number);
  return target.href;
};
/** The film this page is about: the only embedded title that owns an episode list. */
const readTitle = (doc, page) =>
  rscValues(doc, page, 'title').find((title) => Array.isArray(title.episodes) && title.episodes[0]?.episodeNumber);

export const titleApp = defineAdapter({
  kind: 'title-app',
  pageLoads: true,
  autoNext: () => true, // The site has no such switch.
  isWatch: (url) => WATCH.test(url.pathname),
  filmSlug: (url) => url.pathname.match(WATCH)[2],
  detect({ doc, data, url, page }) {
    const frame = [...doc.querySelectorAll('iframe[src]')].find((node) => isFrameURL(node.src));
    const title = frame && readTitle(data, page);
    const episode = title?.episodes.find((entry) => String(entry.episodeNumber) === numberOf(url));
    return episode ? { url, frame, movie: title, episode, episodes: title.episodes } : null;
  },
  playerBox: ({ frame }) => frame.parentElement,
  context: ({ kind, url, movie, episode }, doc) => ({
    source: kind,
    movie: titleApp.filmSlug(url),
    movieID: String(movie.id),
    title: bounded(movie.title),
    episode: 'Tập ' + episode.episodeNumber,
    episodeID: String(episode.id),
    season: String(movie.seasonNumber || 1),
    lane: 'Vietsub', // Subtitles are chosen inside the player; the page offers one translation.
    server: '',
    url: episodeURL(url, episode.episodeNumber),
    ...movieIdentity({
      type: movie.type === 'movie' ? 'movie' : 'series',
      origin_name: movie.originalTitle,
      year: String(movie.releaseDate || '').slice(0, 4),
      poster: doc.querySelector('meta[property="og:image"]')?.content,
      tmdb_id: movie.tmdbId,
    }),
  }),
  async nextURL({ url, episodes, episode }) {
    const wanted = String(Number(episode.episodeNumber) + 1);
    const next = episodes.find((entry) => String(entry.episodeNumber) === wanted && entry.hasVideo !== false);
    return next ? episodeURL(url, wanted) : null;
  },
  async findEpisode(row, { site }) {
    const match = site.episodes.find((entry) => episodeKey(entry.episodeNumber) === episodeKey(row.episode));
    return match ? { url: episodeURL(site.url, match.episodeNumber), lane: row.lane } : null;
  },
});
