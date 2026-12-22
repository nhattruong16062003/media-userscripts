// First generation: episodes carry server_type and an explicit order.
import { defineNextAdapter } from './next-common.js';

const isFull = (name) => /^(?:tập\s*)?full$/i.test(name);

export const nextOrdered = defineNextAdapter({
  kind: 'next-ordered',
  apiPrefix: '/baseapi',
  accepts: ({ episode }) =>
    typeof episode.server_type === 'string' &&
    Number.isFinite(episode.season_number) &&
    (Number.isFinite(episode.episode_order) || (episode.episode_order === null && isFull(episode.name))),
});
