import { adapterOf, contextKey, isWatchURL, nextRoute } from '../lib/sites.js';
import { createBridge } from '../lib/bridge.js';
import { customPlayerControls } from '../lib/custom-controls.js';
import { watchNavigation } from '../lib/watch-navigation.js';
import { playerStartupGuard } from '../lib/player-ui.js';
import { isFrameURL, isFrameOrigin, isSiteOrigin } from '../lib/core.js';
import { runFamily } from '../../shared/bridge/ownership.js';
import { childLoading } from '../lib/player-loading.js';
import { observeHlsOwners } from '../../shared/engines/hls-access.js';

if (window.parent === window ? isWatchURL(window.location.href) : isFrameURL(window.location.href))
  observeHlsOwners(typeof unsafeWindow === 'undefined' ? window : unsafeWindow);

function startGestures(win, page) {
  // document-start may run before <html> exists, especially in a new iframe.
  // Initialize at the first root insertion so the startup guard cannot throw
  // and prevent all controls from ever attaching.
  if (!win.document.documentElement) {
    const early = new win.MutationObserver(() => {
      if (win.document.documentElement) {
        early.disconnect();
        startGestures(win, page);
      }
    });
    early.observe(win.document, { childList: true });
    return;
  }
  let mounted = null,
    site = null,
    context = null,
    bridge = null,
    frameFullscreen = false,
    lastSyncedLocked = false,
    endedKey = '';
  const releaseStartup = win.parent !== win && isFrameURL(win.location.href) ? playerStartupGuard(win) : () => {};
  const childGate = win.parent !== win && isFrameURL(win.location.href) ? childLoading(win) : null;
  const controlsReady = () =>
    !!context &&
    !!mounted?.ui.shell.isConnected &&
    !mounted.ui.shell.hidden &&
    (mounted.player.state().ready || mounted.player.state().initializable === true) &&
    !mounted.player.state().ad;
  const navigation =
    win.parent === win
      ? watchNavigation(win, {
          page,
          onChange: () => bridge?.refresh(),
          ownsPlayer: () => bridge?.state()?.ready && !bridge.state().ad,
        })
      : null;
  const unbind = () => {
    mounted?.ui.dispose();
    mounted = null;
    lastSyncedLocked = false;
  };
  const next = async (action, request) => {
    if (!site || !context) return 'unavailable';
    if (action === 'fullscreen') return navigation?.fullscreen(site) ?? 'unavailable';
    const selectedSite = site,
      selectedContext = context,
      expected = contextKey(context),
      frame = site.frame,
      src = frame?.src,
      href = win.location.href;
    try {
      const url = await nextRoute(selectedSite, selectedContext, win);
      const isSameEpisode =
        win.location.href === href && expected === contextKey(context) && site?.frame === frame && frame?.src === src;
      if (!request?.isCurrent() || !isSameEpisode || (frame && !frame.isConnected)) return 'unavailable';
      if (!url) return 'missing';
      adapterOf(selectedSite.kind).rememberLane?.(win.document, selectedContext);
      return navigation.navigate(url, { site: selectedSite, keepLane: true, isCurrent: request.isCurrent });
    } catch {
      return 'error';
    }
  };
  // The film page that owns the address decides the next episode, from the current
  // validated translation rather than from the native player's packet.
  function openNextWhenEnded({ state, media }) {
    if (!state?.ended) {
      endedKey = '';
      return;
    }
    const key = contextKey(context) + '|' + media;
    if (!state.ready || state.ad || !state.played || !context || endedKey === key) return;
    endedKey = key;
    if (!adapterOf(site.kind).autoNext(win)) return;
    const { frame } = site,
      src = frame?.src,
      expected = contextKey(context);
    const isCurrent = () => {
      const current = bridge?.state();
      return (
        site?.frame === frame &&
        frame?.src === src &&
        contextKey(context) === expected &&
        !!current?.ready &&
        current.ended &&
        !current.ad
      );
    };
    next('next', { isCurrent });
  }
  // Controls inside an iframe ask the film page; controls in the film page act directly.
  const framedControls = () => ({
    initialLocked: lastSyncedLocked,
    onLockChange(value) {
      lastSyncedLocked = value;
      bridge?.setLocked?.(value);
    },
    isFullscreen: () => frameFullscreen,
    onNext: () => bridge?.request('next') ?? false,
    onFullscreen: () =>
      bridge?.request('fullscreen')?.then?.((status) => {
        if (status === 'fullscreen' || status === 'windowed') {
          frameFullscreen = status === 'fullscreen';
          if (!frameFullscreen) lastSyncedLocked = false;
          mounted?.ui.update();
        }
        return status;
      }),
  });
  const pageControls = () => ({ onNext: () => next('next', { isCurrent: () => true }) });

  function updateControls({ player, locked, state }) {
    if (player !== mounted?.player) {
      unbind();
      if (player) {
        lastSyncedLocked = locked === true;
        const options = win.parent === win ? pageControls() : framedControls();
        mounted = { player, ui: customPlayerControls(win, player, { autoPlay: true, ...options }) };
      }
    } else if (mounted && locked !== lastSyncedLocked) {
      lastSyncedLocked = locked === true;
      mounted.ui.syncLocked?.(lastSyncedLocked);
    }
    mounted?.ui.setContext(context);
    childGate?.update(controlsReady(), state?.load);
  }
  bridge = createBridge(win, page, 'gestures', {
    update(info) {
      ({ site, context, fullscreen: frameFullscreen } = info);
      navigation?.update(info);
      if (win.parent === win) openNextWhenEnded(info);
      // The document that holds the video owns its controls.
      if (win.parent !== win || site?.player || mounted) updateControls(info);
    },
    unbind,
    request: next,
    controlsReady,
  });
  win.addEventListener('pagehide', (event) => {
    if (!event.persisted) {
      bridge.dispose();
      navigation?.dispose();
      unbind();
      childGate?.dispose();
      releaseStartup();
    }
  });
}
runFamily(window, { family: 'rophim', feature: 'gestures', isSiteURL: isSiteOrigin, isFrameURL, isFrameOrigin }, () =>
  startGestures(window, typeof unsafeWindow === 'undefined' ? window : unsafeWindow),
);
