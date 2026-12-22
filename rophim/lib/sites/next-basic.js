// Second generation: https://rophim10.tv/, https://rophim9.vip/, https://rophimz.cat/.
import { defineNextAdapter } from './next-common.js';

export const nextBasic = defineNextAdapter({
  kind: 'next-basic',
  apiPrefix: '/api/baseapi',
  accepts: ({ frame, episode }, doc) =>
    (!!doc.querySelector('.player-frame-stable') && frame.classList.contains('player-frame-content')) ||
    Number.isFinite(episode.order_index),
});
