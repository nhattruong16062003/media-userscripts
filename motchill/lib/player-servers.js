// Server buttons of the current page: which exist, which is playing, and proof
// that a player really uses the chosen one. A server is never inferred from a hostname.
import { isMarkedSelected } from './sites/core/servers.js';

export function createPlayerServers(sites) {
  const pageUrlOf = (doc) => sites.url(doc.location?.href)?.href || location.href;
  const buttonLabel = (node) =>
    String(
      node.dataset.mcNativeLabel ||
        node.getAttribute('data-apx-server-label') ||
        node.querySelector('.title')?.textContent ||
        node.textContent ||
        '',
    )
      .replace(/\s+/g, ' ')
      .trim();

  function serverChoices(doc = document, siteId, media) {
    const rules = sites.adapter(siteId, doc).servers;
    const native = rules.nodes ? rules.nodes(doc) : [...doc.querySelectorAll(rules.buttons || ':not(*)')];
    const nodes = new Set([...native, ...doc.querySelectorAll('[data-mc-server-key]')]);
    const pageUrl = pageUrlOf(doc);
    const mediaSources = [media?.state?.mediaId, media?.currentSrc, media?.src, media?.frame?.src].filter(Boolean);
    const choices = [];
    for (const node of nodes) {
      const label = rules.label?.(node) || buttonLabel(node);
      if (!label || node.closest('.mc-translations') || (rules.accepts && !rules.accepts(label, node, doc))) continue;
      const kind = node.dataset.type || node.dataset.apxProvider || rules.kind?.(doc) || '';
      const declared = node.dataset.link || node.dataset.src || rules.source?.(node, label, doc, pageUrl) || '';
      const source = sites.url(declared, pageUrl)?.href;
      choices.push({
        // data-id/data-post chứa ID tập nên không được dùng để đối chiếu tập sau.
        key:
          node.dataset.mcServerKey ||
          [sites.normalize(label), node.dataset.source || '', kind, node.dataset.srv || ''].join('|'),
        label,
        node,
        source,
        subtitle: node.dataset.subtitle ? sites.url(node.dataset.subtitle, pageUrl)?.href || '' : '',
        kind,
        selected: rules.selected?.(node, doc) ?? isMarkedSelected(node),
        weakSelected: node.classList.contains('current'),
        matchesMedia: !!source && mediaSources.includes(source),
      });
    }
    return choices;
  }

  /** The one server in use, or null when the page does not say. */
  function chosenServer(doc = document, siteId, media) {
    const choices = serverChoices(doc, siteId, media);
    for (const evidence of ['selected', 'matchesMedia', 'weakSelected']) {
      const matches = choices.filter((choice) => choice[evidence]);
      if (matches.length === 1) return matches[0];
    }
    return choices.length === 1 ? choices[0] : null;
  }

  function serverContainer(doc = document, siteId) {
    const rules = sites.adapter(siteId, doc).servers;
    if (rules.container) return rules.container(doc);
    const nodes = serverChoices(doc, siteId).map((choice) => choice.node);
    for (const selector of rules.containers?.split(',') || []) {
      const candidate = doc.querySelector(selector);
      if (candidate && nodes.some((node) => candidate.contains(node))) return candidate;
    }
    // Chỉ dùng tổ tiên nhỏ nhất chứa đúng các nút, không lấy cả main/body.
    let candidate = nodes[0]?.parentElement;
    while (candidate && !nodes.every((node) => candidate.contains(node))) candidate = candidate.parentElement;
    return candidate && !/^(BODY|HTML|MAIN)$/.test(candidate.tagName) ? candidate : null;
  }

  function selectServer(key, doc = document, siteId, force = false) {
    const choice = serverChoices(doc, siteId).find((item) => item.key === key);
    if (!choice) return null;
    if (force || !choice.selected) choice.node.click();
    return choice;
  }

  const canLock = (doc = document, siteId) =>
    sites.adapter(siteId, doc).lockable && !!doc.querySelector('.jwplayer video');

  function sourceProven(choice, media) {
    if (!choice?.source || !media) return false;
    const frames = [
      media.frame?.src,
      ...(Array.isArray(media.state?.sourceFrames) ? media.state.sourceFrames : []),
    ].filter(Boolean);
    // f.im TOP1 native JW and TOP2 Art iframe share the identical HLS asset.
    // An old embed wrapper proves that content, never the requested direct
    // provider. Wait until the real local-player state replaces that lineage.
    if (
      /^(?:m3u8|hls|mp4)$/i.test(choice.kind || '') &&
      frames.some((value) => {
        const frame = sites.url(value);
        return (
          frame &&
          (sites.embedHosts.has(frame.hostname) ||
            (sites.isMotchill(frame.hostname) && /^\/embed\//.test(frame.pathname)))
        );
      })
    )
      return false;
    const actual = [media.state?.mediaSource, media.state?.mediaId, media.currentSrc, media.src, ...frames].filter(
      Boolean,
    );
    return actual.some((value) => sites.mediaSourceMatches(value, choice.source));
  }
  return { serverChoices, chosenServer, serverContainer, selectServer, canLock, sourceProven };
}
