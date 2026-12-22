/** Tells shared iframes which product (Motchill or RoPhim) embeds them. */
export const ownership = (sites, feature) => ({
  family: 'motchill',
  feature,
  isSiteURL: (value) => sites.isMotchill(sites.url(value)?.hostname || ''),
  isFrameURL: (value) => sites.knownEmbedPage(value),
  isFrameOrigin: (value) => sites.embedHosts.has(sites.url(value)?.hostname),
});
