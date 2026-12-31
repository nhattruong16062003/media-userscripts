import { safeURL, isSiteOrigin } from './core.js';
import { identityText, sameFilm } from './identity.js';
import { adapterOf, detectSite, isWatchURL, readContext } from './sites.js';

// Resolve a watch route on the destination website. Neither internal movie IDs
// nor episode IDs are carried from the source website to another backend.
export async function historyDestination(row, win) {
  if (!isSiteOrigin(win.location.origin)) return null;
  const original = safeURL(row.url);
  if (original?.origin === win.location.origin && isWatchURL(original))
    return { url: original.href, source: row.source, lane: row.lane };
  const watchCandidates = [],
    detailCandidates = [];
  for (const a of win.document.querySelectorAll('a[href]')) {
    const url = safeURL(a.href, win.location.href);
    if (
      url?.origin === win.location.origin &&
      (isWatchURL(url) ||
        /^\/(?:phim|xem-phim|intro|play)\//.test(url.pathname) ||
        /^\/[a-z0-9-]+\.html$/i.test(url.pathname)) &&
      (url.pathname.includes('/' + row.movie) || identityText(a.textContent) === identityText(row.title))
    ) {
      (isWatchURL(url) ? watchCandidates : detailCandidates).push(url.href);
    }
  }
  const candidates = [...watchCandidates, ...detailCandidates];
  if (/^[a-z0-9-]{1,200}$/i.test(row.movie)) candidates.push(new URL('/xem-phim/' + row.movie, win.location.href).href);
  const load = async (url) => {
    const response = await win.fetch(url, { credentials: 'same-origin' });
    if (!response.ok || (response.url && safeURL(response.url)?.origin !== win.location.origin)) return null;
    const html = await response.text();
    return html.length <= 2_000_000
      ? { doc: new win.DOMParser().parseFromString(html, 'text/html'), url: response.url || url }
      : null;
  };
  for (const rawUrl of [...new Set(candidates)].slice(0, 5)) {
    let loaded = await load(rawUrl);
    if (!loaded) continue;
    let { doc, url } = loaded;
    let site = detectSite(doc, url);
    const parsedPath = safeURL(url)?.pathname || '';
    const detailSlug =
      parsedPath.match(/^\/(?:phim|intro)\/([^/]+)/)?.[1] || parsedPath.match(/^\/([a-z0-9-]+)\.html$/i)?.[1] || '';
    if (!site && detailSlug) {
      const slug = detailSlug;
      const watchLinks = [...doc.querySelectorAll('a[href]')]
        .map((a) => safeURL(a.getAttribute('href'), url))
        .filter((u) => u?.origin === win.location.origin && isWatchURL(u));
      const watchLink =
        watchLinks.find((u) => (slug && u.pathname.includes('/' + slug)) || u.pathname.includes('/' + row.movie)) ||
        watchLinks[0];
      if (watchLink) {
        loaded = await load(watchLink.href);
        if (!loaded) continue;
        ({ doc, url } = loaded);
        site = detectSite(doc, url);
      }
    }
    const context = readContext(site, doc);
    if (!context || !sameFilm(row, context)) continue;
    const found = await adapterOf(site.kind).findEpisode(row, { site, context, doc, url, win });
    if (found) return { ...found, source: site.kind };
  }
  return null;
}
