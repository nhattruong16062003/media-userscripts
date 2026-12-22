import { filmKeyFromContext } from '../../shared/player/skip-preferences.js';

/** When to leave an episode early: only at a mark the user set for this film, and only while enabled. */
export function outroOptions(preferences, info) {
  const film = info && filmKeyFromContext({ film: info.film, slug: info.slug, url: info.url });
  const remaining = film ? preferences.getOutroRemaining(film) : null;
  if (remaining === null) return {};
  return { autoNextRemaining: remaining, autoNextEnabled: preferences.get(film).autoSkipOutro };
}
