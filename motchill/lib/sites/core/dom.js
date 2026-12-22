// Reads player elements from a document without knowing which site it is.
import { isPlayerSource } from './hosts.js';
import { url } from './url.js';

export const ROLE_ATTR = 'data-mc-role';

export const ROLES = Object.freeze({ CURRENT: 'current', PREPARED: 'prepared' });

export const text = (node) => (node ? node.textContent.trim() : '');

export function isPrepared(el) {
  if (!el) return false;
  if (el.state?.prepared || el.state?.role === ROLES.PREPARED) return true;
  const node = el.frame || el;
  return !!(typeof node.closest === 'function' && node.closest(`[${ROLE_ATTR}="${ROLES.PREPARED}"]`));
}

export function visible(el) {
  if (!el?.isConnected || el.closest('[hidden],[aria-hidden="true"]')) return false;
  for (let node = el; node && node.nodeType === 1; node = node.parentElement) {
    const style = getComputedStyle(node);
    if (style.display === 'none' || style.visibility === 'hidden') return false;
  }
  return true;
}

export function findVideo(doc = document) {
  return (
    [
      ...doc.querySelectorAll(
        '#player video,#jwplayer video,.jwplayer video,#player-wrapper video,#dooplay_player_response video,video',
      ),
    ].find(
      (v) =>
        visible(v) &&
        !isPrepared(v) &&
        !v.closest(
          '.jw-flag-ads,[data-ad],.ads-banner,.apx-trailer-player,#fake_jwplayer,[id*="trailer"],#tvc-container,#tvc-video',
        ) &&
        !/\/wp-content\/ADS\//i.test(v.currentSrc || v.src || v.getAttribute('src') || ''),
    ) || null
  );
}

export function playerFrames(doc = document, pageUrl = location.href) {
  return [
    ...doc.querySelectorAll(
      '#player iframe,#videoFrame,#embed-frame,#player-wrapper iframe,#dooplay_player_response iframe,#embed-player,.player-ratio iframe,.watch-player-viewport iframe,iframe.watch-player-embed,main iframe,iframe[allowfullscreen]',
    ),
  ].filter((el) => {
    const target = url(el.getAttribute('src'), pageUrl);
    return (
      visible(el) &&
      !isPrepared(el) &&
      target &&
      isPlayerSource(target) &&
      !el.closest('.ads-banner,.apx-trailer-player')
    );
  });
}
