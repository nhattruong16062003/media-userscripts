// Facade used by the four userscripts. Site knowledge lives in adapters/.
import { nextProviderButtons, nextProviderState } from './adapters/nextjs.js';
import * as routes from './core/adapter.js';
import { createAuthorization } from './core/authorization.js';
import { findVideo, isPrepared, playerFrames, visible } from './core/dom.js';
import { embedHosts, isMotchill, knownEmbedPage, mediaSourceMatches } from './core/hosts.js';
import { sameEpisode, sameFilm } from './core/identity.js';
import { nativeFetch } from './core/page-source.js';
import * as reader from './core/reader.js';
import { translationServers } from './core/servers.js';
import { episodeKey, filmSlug, normalize, translationKey } from './core/text.js';
import { url } from './core/url.js';
import { adapterById, detectAdapter } from './registry.js';

export function createMotchillSites() {
  // Every reader takes an adapter id last; without one the document is identified.
  const resolve = (id, doc, pageUrl) => (id ? adapterById(id) : detectAdapter(doc, pageUrl));
  const { parentOrigin, allowedContext, runWhenAllowed } = createAuthorization();
  return {
    fetch: nativeFetch,
    adapter: resolve,
    detect: (doc = document, pageUrl = location.href) => detectAdapter(doc, pageUrl).id,
    route: (value, id, base = location.href) => routes.watchRoute(resolve(id), value, base),
    detailRoute: (value, id, base = location.href) => routes.detailRoute(resolve(id), value, base),
    searchUrl: (query, id, pageUrl = location.href, doc = document) =>
      reader.searchUrl(resolve(id, doc, pageUrl), query, pageUrl, doc),
    read: (doc = document, pageUrl = location.href, id) => reader.readPage(resolve(id, doc, pageUrl), doc, pageUrl),
    readDetail: (doc = document, pageUrl = location.href, id) =>
      reader.readDetail(resolve(id, doc, pageUrl), doc, pageUrl),
    readCatalog: (doc = document, pageUrl = location.href, id) =>
      reader.readCatalog(resolve(id, doc, pageUrl), doc, pageUrl),
    translationServers: (doc = document, id, pageUrl) => translationServers(resolve(id, doc, pageUrl), doc, pageUrl),
    homeMount: (id, doc = document, pageUrl = location.href) => reader.homeMount(resolve(id, doc, pageUrl), doc),
    nextProviderState,
    nextProviderButtons,

    parentOrigin,
    allowedContext,
    runWhenAllowed,
    embedHosts,
    isMotchill,
    knownEmbedPage,
    mediaSourceMatches,

    episodeKey,
    filmSlug,
    normalize,
    translationKey,
    sameFilm,
    sameEpisode,
    url,
    visible,
    isPrepared,
    findVideo,
    playerFrames,
  };
}
