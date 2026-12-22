// Buffers a hidden "next episode" player: muted, loaded, then paused before it is shown.
const warmups = new WeakMap();

export function prepareMedia(video) {
  if (!video || video.closest('.jw-flag-ads,[data-ad]')) return;
  video.muted = true;
  video.defaultMuted = true;
  video.preload = 'auto';
  if (video.readyState >= 2 && Number.isFinite(video.duration) && video.duration > 0) {
    if (!video.paused) video.pause();
    return;
  }
  // Captured phimapi JW source: /player/assets/index-DS8v-7ZN.js sets a
  // playlist and provider preload; playing through JW initializes its media.
  // Pausing its first `play` synchronously prevents metadata/buffering.
  const root = video.closest('.jwplayer');
  const pageWin = typeof unsafeWindow === 'undefined' ? window : unsafeWindow;
  let player,
    jwReady = false;
  try {
    if (root?.id && typeof pageWin.jwplayer === 'function') player = pageWin.jwplayer(root.id);
    jwReady =
      player &&
      typeof player.getState === 'function' &&
      player.getState() &&
      typeof player.setMute === 'function' &&
      typeof player.play === 'function';
  } catch (_) {}
  if (!jwReady && !(video.currentSrc || video.src || video.querySelector('source[src]'))) {
    const overlayBtn = video
      .closest('#player-wrap')
      ?.querySelector('#play-overlay:not(.hidden) #play-btn, #play-overlay:not(.hidden)');
    if (!overlayBtn) return;
  }
  const identity = video.currentSrc || video.src || root?.id || video.id || '';
  const previous = warmups.get(video);
  if (previous?.identity === identity && (previous.attempts >= 3 || Date.now() - previous.at < 2000)) return;
  const attempts = previous?.identity === identity ? previous.attempts + 1 : 1;
  warmups.set(video, { identity, attempts, at: Date.now() });
  try {
    if (jwReady) {
      player.setMute(true);
      player.play(true)?.catch?.(() => {});
    } else {
      const overlayBtn = video
        .closest('#player-wrap')
        ?.querySelector('#play-overlay:not(.hidden) #play-btn, #play-overlay:not(.hidden)');
      if (overlayBtn && !(video.currentSrc || video.src)) overlayBtn.click();
      video.play()?.catch?.(() => {});
    }
  } catch (_) {
    /* bounded preparation timeout reports unavailable media */
  }
}
