// Pure text helpers: no DOM, no site knowledge.
export const normalize = (value) =>
  String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

export const translationKey = (value) => {
  const languages = [
    ...new Set(
      (normalize(value).match(/thuyet-minh|long-tieng|vietsub|phu-de/g) || []).map((key) =>
        key === 'phu-de' ? 'vietsub' : key,
      ),
    ),
  ];
  return languages.length === 1 ? languages[0] : '';
};

export const cleanOriginal = (value) =>
  String(value || '')
    .replace(/\s+/g, ' ')
    .replace(/\s*\(\s*(?:19|20)\d{2}\s*\)\s*$/, '')
    .trim();

export const extractTitleYear = (...values) => {
  for (const v of values) {
    const m = String(v || '').match(/\(\s*(19\d{2}|20\d{2})\s*\)/);
    if (m) return m[1];
  }
  return '';
};

export const extractSeason = (...values) => {
  const joined = normalize(values.filter(Boolean).join(' '));
  return joined.match(/(?:^|-)(?:phan|season|part)-(\d{1,3})(?:-|$)/)?.[1] || '';
};

export const safeDecode = (value) => {
  try {
    return decodeURIComponent(value);
  } catch (_) {
    return value;
  }
};

export function episodeKey(value) {
  const normalized = normalize(value);
  if (
    /^(?:(?:[a-z]+-)?(?:tap|episode|ep)-|[a-z]-)?(?:full|full-hd|hoan-tat|movie)(?:-(?:sv|src|vs|tm|lt|vietsub|thuyet-minh|long-tieng)-.*|-\d{4,})?$/.test(
      normalized,
    )
  )
    return 'full';
  const match = normalized.match(
    /^(?:(?:[a-z]+-)?(?:tap|episode|ep)-|[a-z]-)?0*(\d+)(?:-(?:sv|src|vs|tm|lt|vietsub|thuyet-minh|long-tieng)-.*|-\d{4,})?$/,
  );
  return match ? 'ep:' + Number(match[1]) : 'special:' + normalized;
}

export function filmSlug(value) {
  // Chỉ bỏ timestamp 10/13 chữ số của Next.js, không bỏ năm/số phần ở slug.
  return normalize(value)
    .replace(/-(?:thuyet-minh|long-tieng|vietsub)$/, '')
    .replace(/-\d{10}(?:\d{3})?$/, '');
}
