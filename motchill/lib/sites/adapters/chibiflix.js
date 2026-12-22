// Theme chibiflix: https://motchillfv.help/xem-phim/100-ngay-lua-doi-tap-1/?sv=vietsub-1
// Every translation/server is its own `?sv=` episode URL.
import { defineSite, pathDetail, watchRoute } from '../core/adapter.js';
import { text } from '../core/dom.js';
import { episodeKey, translationKey } from '../core/text.js';
import { url } from '../core/url.js';

const isYear = (value) => /^(?:19|20)\d{2}$/.test(value);
const findYear = (nodes) => [...(nodes || [])].map(text).find(isYear) || '';

export const chibiflix = defineSite({
  id: 'chibiflix',
  detect: ({ assets, doc }) =>
    /\/themes\/chibiflix\//.test(assets) || !!doc.body?.classList.contains('wp-theme-chibiflix'),
  watchRoute(target) {
    const match = target.pathname.match(/^\/xem-phim\/(.+)-tap-(\d+|full)\/?$/i);
    if (!match) return null;
    const isFull = match[2].toLowerCase() === 'full';
    return { slug: match[1], episode: isFull ? 'full' : 'tap-' + match[2], path: target.pathname + target.search };
  },
  detailRoute: pathDetail(/^\/phim\/([^/]+)\/?$/),
  search: { path: '/', param: 's' },
  home: [
    { selector: '#wrapper .row-content', position: 'before' },
    { selector: '#wrapper .fluid-gap', position: 'prepend' },
    { selector: '#wrapper', position: 'prepend' },
  ],
  episodeLinks:
    '#episodes-list .de-eps[data-server] a.item[href],#episodes-list .de-type a.item[href],.de-eps[data-server] a.item[href],.de-type a.item[href]',
  yearText: (doc) =>
    findYear(doc.querySelectorAll('.detail-more .hl-tags .tag-classic span,.hl-tags .tag-classic span')),
  cardYear: (card) => findYear(card?.querySelectorAll('.hl-tags .tag-classic span')),
  servers: {
    areRoutes: true,
    container: (doc) => doc.querySelector('#episodes-list .v-tabs-min,#episodes-list .de-type,.v-tabs-min'),
    translations: (doc, pageUrl) => readServers(doc, pageUrl),
  },
});

function readServers(doc, pageUrl) {
  const page = url(pageUrl, location.href);
  const currentRoute = page ? watchRoute(chibiflix, page.href, page.href) : null;
  const currentKey = currentRoute ? episodeKey(currentRoute.episode) : '';
  const activeSv = page?.searchParams.get('sv') || '';
  const boxes = [...doc.querySelectorAll('.de-eps[data-server]')];
  if (boxes.length) {
    const items = boxes
      .map((box) => {
        const serverId = box.getAttribute('data-server') || '';
        const tab = [...doc.querySelectorAll('.v-tabs-min .nav-link[data-server]')].find(
          (el) => el.getAttribute('data-server') === serverId,
        );
        const links = [...box.querySelectorAll('a.item[href]')];
        const epLink =
          (currentKey &&
            links.find((a) => {
              const target = url(a.getAttribute('href'), page?.href);
              const parsed = target && watchRoute(chibiflix, target.href, page?.href);
              return parsed && parsed.slug === currentRoute.slug && episodeKey(parsed.episode) === currentKey;
            })) ||
          links.find((a) => a.classList.contains('on-air') || a.classList.contains('active')) ||
          null;
        const label = text(tab) || serverId;
        const language = translationKey(label) || translationKey(serverId);
        return { node: epLink || tab || box, serverId, tab, epLink, label, language, source: '' };
      })
      .filter((entry) => entry.language);
    const hasSvMatch = !!activeSv && items.some((entry) => entry.serverId === activeSv);
    const hasOnAir = items.some(
      (entry) => entry.epLink?.classList.contains('on-air') || entry.epLink?.classList.contains('active'),
    );
    return items.map(({ node, serverId, tab, epLink, label, language, source }) => ({
      node,
      label,
      language,
      source,
      selected: hasSvMatch
        ? serverId === activeSv
        : hasOnAir
          ? !!(epLink?.classList.contains('on-air') || epLink?.classList.contains('active'))
          : !!tab?.classList.contains('active'),
    }));
  }
  const movies = [...doc.querySelectorAll('#episodes-list .de-type a.item[href],.de-type a.item[href]')]
    .map((a) => {
      const target = url(a.getAttribute('href'), page?.href);
      const sv = target?.searchParams.get('sv') || '';
      const label = text(a.querySelector('.ver')) || sv || text(a);
      const language = translationKey(label) || translationKey(sv);
      return { node: a, sv, label, language, source: '' };
    })
    .filter((entry) => entry.language);
  const hasSvMatch = !!activeSv && movies.some((entry) => entry.sv === activeSv);
  return movies.map(({ node, sv, label, language, source }) => ({
    node,
    label,
    language,
    source,
    selected: hasSvMatch ? sv === activeSv : node.classList.contains('active') || node.classList.contains('on-air'),
  }));
}
