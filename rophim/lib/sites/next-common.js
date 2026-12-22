// Shared by both generations of the RoPhim Next.js application: the page embeds the
// film and episode as RSC data, and one API lists the film's episodes.
import { bounded, safeURL } from '../core.js';
import { episodeKey, laneKey, movieIdentity } from '../identity.js';
import { defineAdapter } from './adapter.js';
import { rscObjects } from './rsc.js';

const MAX_EPISODES = 10000;

/** @param apiPrefix  Where this generation serves its API. @param accepts  Tells the generations apart. */
export const defineNextAdapter = ({ kind, apiPrefix, accepts }) =>
  defineAdapter({
    kind,
    detect(input) {
      const candidate = readCandidate(input);
      return candidate && accepts(candidate, input.doc) ? candidate : null;
    },
    context: readNextContext,
    async nextURL(site, context, win) {
      const next = episodeNext(await fetchEpisodes(win, apiPrefix, context), context);
      return next && isNumeric(next.id) ? episodeURL(context, next, site.url) : null;
    },
    async findEpisode(row, { context, win }) {
      const matches = (await fetchEpisodes(win, apiPrefix, context)).filter(
        (entry) =>
          laneKey(laneOf(entry)) === laneKey(row.lane) &&
          String(entry.season_number || 1) === row.season &&
          episodeKey(entry.name) === episodeKey(row.episode),
      );
      if (matches.length !== 1 || !isNumeric(matches[0].id)) return null;
      return { url: episodeURL(context, matches[0], win.location.href), lane: laneOf(matches[0]) };
    },
  });

const isNumeric = (value) => /^\d+$/.test(String(value));
const laneOf = (entry) => entry.server_type || entry.server;
const episodeURL = (context, entry, base) =>
  new URL(`/xem-phim/${encodeURIComponent(context.movie)}.${entry.id}`, base).href;

async function fetchEpisodes(win, apiPrefix, context) {
  const response = await win.fetch(`${apiPrefix}/api/v1/episodes/by-idMovie/${encodeURIComponent(context.movieID)}`, {
    credentials: 'same-origin',
  });
  if (!response.ok) throw new Error('Không đọc được danh sách tập');
  const data = await response.json();
  const entries = Array.isArray(data) ? data : data.result;
  return Array.isArray(entries) && entries.length <= MAX_EPISODES ? entries : [];
}

/** The embedded film and episode that the visible iframe really plays. */
function readCandidate({ doc, data: source, url, page, transition }) {
  const frame = doc.querySelector('.player-ratio iframe#embed-player');
  if (!frame) return null;
  const data =
    transition?.frameSrc === frame.src && transition.episode && transition.movie
      ? { episodes: [transition.episode], movies: [transition.movie] }
      : rscObjects(source, page);
  const routeID = url.pathname.match(/\.(\d+)$/)?.[1];
  const embedID = safeURL(frame.src)?.pathname.match(/^\/embed\/(\d+)\/?$/)?.[1];
  const wantedID = routeID || embedID;
  const episode = data.episodes.filter((e) => (wantedID ? String(e.id) === wantedID : e.link === frame.src)).at(-1);
  if (!episode || typeof episode.server !== 'string') return null;
  const isPlaying =
    (episode.type === 'embed' && episode.link === frame.src) ||
    (episode.type === 'm3u8' && String(episode.id) === embedID);
  if (!isPlaying) return null;
  const slug = url.pathname.slice('/xem-phim/'.length).replace(/\.\d+$/, '');
  const movie = data.movies.findLast((m) => m.slug === slug && typeof m.id === 'number');
  return movie ? { frame, url, episode, movie } : null;
}

function readNextContext(site) {
  const { episode: e, movie: m, url } = site;
  const latest = Array.isArray(m.latestEpisodes) ? m.latestEpisodes : [];
  const season = e.season_number || latest.find((item) => item.id === e.id)?.season_number || m.partNumber || 1;
  return {
    source: site.kind,
    movie: bounded(m.slug),
    movieID: String(m.id),
    title: bounded(m.name),
    episode: bounded(e.name),
    episodeID: String(e.id),
    season: String(season),
    lane: bounded(e.server_type || e.server),
    server: bounded(e.server),
    url: url.origin + url.pathname,
    ...movieIdentity(m),
  };
}
export function episodeNext(entries, current) {
  const season = entries.filter((e) => String(e.season_number || 1) === current.season);
  const lane = season.filter((e) => laneKey(e.server_type || e.server) === laneKey(current.lane));
  const order = (e) =>
    Number.isFinite(e.episode_order)
      ? e.episode_order
      : /^(?:tập\s*)?\d+(?:\.\d+)?$/i.test(e.name || '')
        ? Number(e.name.match(/[\d.]+/)[0])
        : null;
  const active = lane.find((e) => String(e.id) === current.episodeID),
    position = active ? order(active) : null;
  if (position === null) return null;
  // Determine the next position before selecting its translation. A delayed dub
  // must not silently jump over an episode that exists only in another lane.
  const positions = season.map(order).filter((value) => value !== null && value > position);
  if (!positions.length) return null;
  const nextPosition = Math.min(...positions);
  const next = lane.filter((e) => order(e) === nextPosition);
  return next.length === 1 ? next[0] : null;
}
