import { runFamily } from '../../shared/bridge/ownership.js';
import { ownership } from '../lib/ownership.js';
import { createMotchillSites } from '../lib/sites/index.js';
import { createMotchillVideoBridge } from '../lib/video-bridge.js';

const MIN_DURATION = 120;
const BUTTON_STYLE =
  'display:inline-block;margin:10px;padding:10px 14px;background:#292929;color:white;border:1px solid #777;border-radius:6px;font:14px sans-serif;text-decoration:none';

const sites = createMotchillSites();
runFamily(window, ownership(sites, 'source'), () => sites.runWhenAllowed(start));

function start() {
  const bridge = createMotchillVideoBridge(sites, 'motchill-source-video-v1');
  let button = null;
  function poll() {
    bridge.poll();
    if (window.top !== window) return; // Child chỉ trả lời handshake, không hiện nút lặp.
    const original = originalPage(bridge.remote);
    if (!original) {
      button?.remove();
      button = null;
      return;
    }
    if (!button?.isConnected) {
      button?.remove();
      button = document.createElement('a');
      button.className = 'ms-open-source';
      button.style.cssText = BUTTON_STYLE;
      const { frame } = bridge.remote;
      frame.parentElement?.insertBefore(button, frame);
    }
    button.href = original.href;
    button.textContent = 'Mở bản trực tiếp · ' + original.hostname;
    button.title = 'Đã nhận diện trang tập phim và video JW trong iframe';
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', poll, { once: true });
  else poll();
  setInterval(poll, 1000);
}

/**
 * The film page behind the embedded player, or null. The visible frame itself must
 * report a real JW film on a route of its own adapter; a bare src, an ad URL, a
 * playlist or a player host proves nothing.
 */
function originalPage(remote) {
  const adapter = sites.adapter();
  const state = remote?.state;
  if (!adapter.supported || !state?.direct || state.ad || !(state.duration >= MIN_DURATION)) return null;
  if (sites.isPrepared(remote.frame)) return null;
  const current = sites.read();
  if (current ? !sites.sameEpisode(current, state.page) : !adapter.wrapper) return null;
  const isFilmSite = (target) => target && sites.isMotchill(target.hostname) && !sites.embedHosts.has(target.hostname);
  const frame = sites.url(remote.frame.getAttribute('src'), location.href);
  const page = sites.url(state.page?.url);
  if (!isFilmSite(frame) || !isFilmSite(page) || page.origin !== frame.origin) return null;
  if (page.href === location.href || page.username || page.password) return null;
  const { family } = state.page;
  return sites.adapter(family).directSource && sites.route(page.href, family) ? page : null;
}
