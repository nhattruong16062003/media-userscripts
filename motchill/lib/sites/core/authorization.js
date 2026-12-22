// Decides whether this document may run at all, including players loaded with no referrer.
import { referrerOrigin } from '../../../../shared/bridge/parent-origin.js';
import { embedHosts, isMotchill, knownEmbedPage, trustedParentOrigin } from './hosts.js';
import { url } from './url.js';

export function createAuthorization() {
  let authorizedParentOrigin = '';
  const parentOrigin = () => authorizedParentOrigin || trustedParentOrigin(referrerOrigin(window));
  const allowedContext = () =>
    isMotchill(location.hostname) || (window.top !== window && embedHosts.has(location.hostname) && !!parentOrigin());

  // Live NEXT chain: fcloud.live/cinema/... -> player.phimapi.com/player/...
  // sets referrerpolicy="no-referrer". Only observed player routes may wait for
  // parent authorization; a top-level external player stays disabled.
  function runWhenAllowed(start) {
    const tag = 'motchill-context-v1';
    let started = false,
      pending = '',
      retry = null;
    const begin = () => {
      if (started) return;
      started = true;
      clearInterval(retry);
      pending = '';
      start();
    };
    // This responder is dormant until this very document has been authorized.
    // An arbitrary window or a changed/non-player iframe cannot authorize a child.
    window.addEventListener('message', (event) => {
      const data = event.data;
      if (!data || data.tag !== tag || typeof data.token !== 'string' || !/^[a-f0-9-]{16,100}$/.test(data.token))
        return;
      if (data.type === 'ready' && allowedContext()) {
        const frame = [...document.querySelectorAll('iframe[src]')].find((node) => node.contentWindow === event.source);
        const target = frame && url(frame.getAttribute('src'));
        if (!frame?.isConnected || !target || !knownEmbedPage(target.href) || target.origin !== event.origin) return;
        frame.contentWindow.postMessage({ tag, type: 'hello', token: data.token }, target.origin);
      } else if (
        data.type === 'hello' &&
        !started &&
        pending &&
        data.token === pending &&
        window.top !== window &&
        event.source === window.parent &&
        !referrerOrigin(window) &&
        knownEmbedPage() &&
        trustedParentOrigin(event.origin)
      ) {
        authorizedParentOrigin = event.origin;
        begin();
      }
    });
    if (allowedContext()) {
      begin();
      return;
    }
    if (window.top === window || referrerOrigin(window) || !knownEmbedPage()) return;
    pending = Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => n.toString(16)).join('-');
    const ask = () => window.parent.postMessage({ tag, type: 'ready', token: pending }, '*');
    retry = setInterval(ask, 1000);
    ask();
  }
  return { parentOrigin, allowedContext, runWhenAllowed };
}
