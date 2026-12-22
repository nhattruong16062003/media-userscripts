import { url } from './url.js';

/**
 * Evidence `detect()` may use, computed once per document.
 * Asset paths only: hosts and query strings change with every CDN/domain move.
 * @typedef {ReturnType<typeof pageSignals>} PageSignals
 */
export function pageSignals(doc = document, pageUrl = location.href) {
  const pathOf = (value) => url(value, pageUrl)?.pathname || '';
  const lazy = (compute) => {
    let done = false,
      value;
    return () => (done ? value : ((done = true), (value = compute())));
  };
  const assets = lazy(() =>
    [...doc.querySelectorAll('script[src],link[href]')]
      .map((el) => pathOf(el.getAttribute('src') || el.getAttribute('href')))
      .join('\n'),
  );
  const listedEpisodes = lazy(() =>
    [...doc.querySelectorAll('.list-episode a[href]')].map((el) => pathOf(el.getAttribute('href'))),
  );
  return {
    doc,
    pageUrl,
    path: pathOf(pageUrl),
    pathOf,
    has: (selector) => !!doc.querySelector(selector),
    get assets() {
      return assets();
    },
    get listedEpisodes() {
      return listedEpisodes();
    },
    get isNext() {
      return /\/_next\//.test(assets()) || !!doc.querySelector('#__NEXT_DATA__');
    },
  };
}
