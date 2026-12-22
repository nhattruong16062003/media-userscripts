import { cleanOriginal, episodeKey, extractSeason, extractTitleYear, filmSlug, normalize } from './text.js';

export function sameFilm(a, b) {
  if (!a || !b) return false;
  const sa = a.season || extractSeason(a.title, a.originalTitle, a.slug);
  const sb = b.season || extractSeason(b.title, b.originalTitle, b.slug);
  if (sa && sb && String(sa) !== String(sb)) return false;
  const ya = a.year || extractTitleYear(a.title, a.originalTitle);
  const yb = b.year || extractTitleYear(b.title, b.originalTitle);
  if (ya && yb && String(ya) !== String(yb)) return false;
  const sharedIds = ['imdb', 'tmdb'].filter((key) => a.externalIds?.[key] && b.externalIds?.[key]);
  if (sharedIds.length) return sharedIds.every((key) => a.externalIds[key] === b.externalIds[key]);
  const aliases = new Set([a.film || filmSlug(a.slug), ...(a.aliases || [])].filter(Boolean));
  if ([b.film || filmSlug(b.slug), ...(b.aliases || [])].filter(Boolean).some((slug) => aliases.has(slug))) return true;
  // Tên phim đơn lẻ không đủ: chỉ gộp khác slug khi có cùng năm, mùa và tên gốc.
  const oa = cleanOriginal(a.originalTitle);
  const ob = cleanOriginal(b.originalTitle);
  return !!(ya && yb && oa && ob && normalize(oa) === normalize(ob) && String(sa || '') === String(sb || ''));
}

export function sameEpisode(a, b) {
  return (
    sameFilm(a, b) &&
    (!a.language || !b.language || a.language === b.language) &&
    (a.episodeKey || episodeKey(a.path?.split('/').filter(Boolean).pop())) === b.episodeKey
  );
}
