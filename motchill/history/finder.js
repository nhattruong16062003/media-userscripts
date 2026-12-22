// Finds a saved film on the website being visited, whatever site it was watched on.
const FETCH_TIMEOUT = 10000;

export function createFilmFinder(sites) {
  function hasFilmConflict(a, b) {
    if (!a || !b) return true;
    const seasonOf = (item) =>
      item.season ||
      sites
        .normalize([item.title, item.originalTitle, item.slug].filter(Boolean).join(' '))
        .match(/(?:^|-)(?:phan|season|part)-(\d{1,3})(?:-|$)/)?.[1] ||
      '';
    const sa = seasonOf(a);
    const sb = seasonOf(b);
    if (sa && sb && String(sa) !== String(sb)) return true;
    if (a.year && b.year && String(a.year) !== String(b.year)) return true;
    return ['imdb', 'tmdb'].some(
      (k) => a.externalIds?.[k] && b.externalIds?.[k] && a.externalIds[k] !== b.externalIds[k],
    );
  }

  function candidateMatches(show, cand) {
    if (hasFilmConflict(show, cand)) return false;
    if (sites.sameFilm(show, cand)) return true;
    const st = sites.normalize(show.title);
    const ct = sites.normalize(cand.title);
    const so = sites.normalize(show.originalTitle);
    const co = sites.normalize(cand.originalTitle);
    return !!((st && ct && st === ct) || (so && co && so === co));
  }

  function verifiedSameFilm(show, detail) {
    if (!detail || hasFilmConflict(show, detail)) return false;
    if (sites.sameFilm(show, detail)) return true;
    // Nếu khác slug, chỉ nhận khi không mâu thuẫn tên gốc và khớp chặt tên + năm + mùa.
    const so = sites.normalize(show.originalTitle);
    const doTitle = sites.normalize(detail.originalTitle);
    if (so && doTitle && so !== doTitle) return false;
    const st = sites.normalize(show.title);
    const dt = sites.normalize(detail.title);
    return !!(
      show.year &&
      detail.year &&
      String(show.year) === String(detail.year) &&
      String(show.season || '') === String(detail.season || '') &&
      st &&
      dt &&
      st === dt
    );
  }

  function pickEpisode(episodes, show) {
    const list = Array.isArray(episodes) ? episodes : [];
    const exact = list.find(
      (ep) => ep.episodeKey === show.episodeKey && (!show.language || ep.language === show.language),
    );
    if (exact) return exact;
    return null;
  }

  async function fetchDoc(targetUrl, signal) {
    const target = sites.url(targetUrl, location.href);
    if (!target || target.origin !== location.origin) throw new Error('cross-origin-blocked');
    const controller = new AbortController();
    const makeErr = (msg, name) => {
      try {
        return new DOMException(msg, name);
      } catch (e) {
        const err = new Error(msg);
        err.name = name;
        return err;
      }
    };
    const timer = setTimeout(() => controller.abort(makeErr('Quá thời gian chờ', 'TimeoutError')), FETCH_TIMEOUT);
    const onAbort = () => controller.abort(signal.reason || makeErr('Đã hủy', 'AbortError'));
    if (signal) {
      if (signal.aborted) {
        clearTimeout(timer);
        throw signal.reason || makeErr('Đã hủy', 'AbortError');
      }
      signal.addEventListener('abort', onAbort, { once: true });
    }
    try {
      const response = await sites.fetch(target.href, { signal: controller.signal, credentials: 'same-origin' });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      if (response.url && sites.url(response.url)?.origin !== location.origin)
        throw new Error('cross-origin-redirect-blocked');
      const html = await response.text();
      return new DOMParser().parseFromString(html, 'text/html');
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
    }
  }

  function rankCandidates(show, list) {
    const unique = new Map();
    for (const item of list) {
      if (!item?.url || !candidateMatches(show, item)) continue;
      if (!unique.has(item.url)) unique.set(item.url, item);
    }
    return [...unique.values()].sort((a, b) => (sites.sameFilm(show, b) ? 1 : 0) - (sites.sameFilm(show, a) ? 1 : 0));
  }

  /** @returns {Promise<{status: 'found'|'needs-hydration'|'missing-episode'|'not-found'}>} */
  async function resolveShow(show, signal) {
    const candidates = [...rankCandidates(show, sites.readCatalog(document, location.href))];
    if (!candidates.length) {
      const { searchCatalog } = sites.adapter();
      for (const query of [show.title, show.originalTitle].filter(Boolean)) {
        if (searchCatalog) {
          try {
            candidates.push(...rankCandidates(show, await searchCatalog(query, { signal, fetch: sites.fetch })));
            if (candidates.length) break;
          } catch (e) {
            if (e?.name === 'AbortError') throw e;
          }
        }
        const queryUrl = sites.searchUrl(query, undefined, location.href, document);
        if (!queryUrl) continue;
        const searchDoc = await fetchDoc(queryUrl, signal);
        candidates.push(...rankCandidates(show, sites.readCatalog(searchDoc, queryUrl)));
        if (candidates.length) break;
      }
    }
    let matchedDetail = null;
    for (const cand of candidates.slice(0, 3)) {
      const detailDoc = await fetchDoc(cand.url, signal);
      let detail = sites.readDetail(detailDoc, cand.url);
      if (!verifiedSameFilm(show, detail)) continue;
      matchedDetail = detail;
      let episode = pickEpisode(detail.episodes, show);
      if (!episode && !detail.isWatch && detail.episodes.length > 0) {
        const probeEp = detail.episodes.find((ep) => ep.episodeKey === show.episodeKey) || detail.episodes[0];
        const watchDoc = await fetchDoc(probeEp.url, signal);
        const watchDetail = sites.readDetail(watchDoc, probeEp.url);
        if (verifiedSameFilm(show, watchDetail)) {
          episode = pickEpisode(watchDetail.episodes, show);
          if (episode) return { status: 'found', url: episode.url, detailUrl: detail.url, detail: watchDetail };
        }
      }
      if (episode) return { status: 'found', url: episode.url, detailUrl: detail.url, detail };
    }
    if (matchedDetail) {
      if (!matchedDetail.episodes.length)
        return { status: 'needs-hydration', detailUrl: matchedDetail.url, detail: matchedDetail };
      return {
        status: 'missing-episode',
        detailUrl: matchedDetail.url,
        detail: matchedDetail,
        searchUrl: sites.searchUrl(show.title || show.originalTitle || show.slug, null, location.href, document),
      };
    }
    return {
      status: 'not-found',
      searchUrl: sites.searchUrl(show.title || show.originalTitle || show.slug, null, location.href, document),
    };
  }

  return { resolveShow, pickEpisode, verifiedSameFilm };
}
