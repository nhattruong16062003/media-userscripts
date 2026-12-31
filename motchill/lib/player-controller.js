import * as SharedPlayer from '../../shared/player/index.js';
import { createMotchillCustomPlayer } from './custom-player.js';
import { createMotchillEpisodeMachine } from './episode-machine.js';
import { createEpisodeSwitch } from './episode-switch/index.js';
import { createGestureLayer, icons } from './gesture-layer.js';
import { lookupMotchillHistoryProgress } from './history-resume.js';
import { createMotchillNextProviderNavigation } from './next-provider-navigation.js';
import { syncOuterControls } from './outer-controls.js';
import { outroOptions } from './outro-options.js';
import { createPlayerServers } from './player-servers.js';
import { PLAYER_CSS } from './player-styles.js';
import { prepareMedia } from './prepare-media.js';
import { createScreenLock } from './screen-lock.js';
import { createMotchillVideoBridge } from './video-bridge.js';

// Skips to the intro end the user marked for this film, 1:30 by default.
function createIntroSkipper(preferences, getPage) {
  const introEnd = () => {
    const page = getPage();
    const film = page && SharedPlayer.filmKeyFromContext({ film: page.film, slug: page.slug, url: page.url });
    return (film && preferences.getIntroMark(film)?.end) || 90;
  };
  function skip(video) {
    if (!video || !Number.isFinite(video.duration)) return;
    const target = Math.min(introEnd(), Math.max(0, video.duration - 0.5));
    const id = video.closest?.('.jwplayer')?.id;
    const page = typeof unsafeWindow === 'undefined' ? window : unsafeWindow;
    try {
      const jw = id && typeof page.jwplayer === 'function' ? page.jwplayer(id) : null;
      if (typeof jw?.seek === 'function') {
        jw.seek(target);
        return;
      }
    } catch (_) {
      /* Player không phải JW hoặc đang được thay. */
    }
    video.currentTime = target;
  }
  return { introEnd, skip };
}

// Player documents hosted by Motchill sites themselves, e.g. /embed/4/274183,
// /tp?source=…, /api/player.html?url=…, and ad relays that hold #movie-frame.
const PLAYER_PATH = /^\/(?:embed\/[^/]+\/[^/]+|embed\/[a-f\d]{24}$|tp\/?$|api\/player\.html$)/;
const AD_RELAY_PATH = /\/(?:tvc-embed|embed-tvc)\.html$/i;
const FILM_PAGE_PATH = /^\/(?:$|(?:xem-phim|tap-phim|phim-le|phim|play)\/)/;

function isEmbeddedPlayer(sites) {
  if (window.top === window) return false;
  if (sites.embedHosts.has(location.hostname)) return true;
  const parent = sites.url(document.referrer);
  const holdsPlayer =
    (PLAYER_PATH.test(location.pathname) && !!document.querySelector('video,.jwplayer')) ||
    (AD_RELAY_PATH.test(location.pathname) && !!document.querySelector('#movie-container > iframe#movie-frame'));
  return (
    holdsPlayer &&
    sites.isMotchill(location.hostname) &&
    !!parent &&
    sites.isMotchill(parent.hostname) &&
    FILM_PAGE_PATH.test(parent.pathname)
  );
}

// Điều khiển chung; website adapter chọn tập, player bridge xử lý native/JW/iframe.
export function startMotchillPlayerController(sites) {
  const channel = 'motchill-player-controls-v2';
  let customUI = null,
    nativeNavigation = null;
  const bridge = createMotchillVideoBridge(sites, channel, {
    includePrepared: true,
    introSeconds: () => intro.introEnd(),
    customState: (video) => customUI?.localState(video),
    selectTrack: (video, group, id) => customUI?.commandTrack(video, group, id),
    onIntro: () => {
      if (media?.isConnected) intro.skip(media);
    },
    onHello: () => {
      if (window.top !== window) childMode();
    },
    onNext: () => {
      const hasNext = !!activePage()?.next;
      return Promise.resolve(nativeNavigation?.active ? nativeNavigation.goNext() : goNext('manual')).then((ok) =>
        ok ? 'navigating' : hasNext ? 'error' : 'missing',
      );
    },
    playAudible: (video) => customUI?.playAudible(video),
    initializePlayAudible: (video) => customUI?.initializePlayAudible(video),
    setMute: (video, value) => customUI?.setMute?.(video, value),
    restoreAudio: (video, value) => customUI?.restoreAudio(video, value),
    replaceMedia: (video, value, signal) => customUI?.replaceMedia(video, value, signal),
  });
  // Register at document-start. The site's own capture listener navigates
  // to a fixed URL before our first player poll can install a listener.
  window.addEventListener(
    'message',
    (event) => {
      if (!event.source || event.data?.tag) return;
      // Both the active and the warming player may send 'complete'. The
      // site's listener would navigate the whole tab even for the latter.
      const frame = [
        media?.frame,
        bridge.remote?.frame,
        ...(stage?.querySelectorAll('iframe[data-mc-managed]') || []),
      ].find((item) => item?.isConnected && item.contentWindow === event.source);
      if (!frame || sites.url(frame.src)?.origin !== event.origin || !sites.adapter().isCompletionMessage?.(event.data))
        return;
      event.stopImmediatePropagation();
    },
    true,
  );
  const players = createPlayerServers(sites);
  const skipPreferences = SharedPlayer.createSkipPreferences(window);
  // A page is controlled when its site is known, or when it is a player document
  // embedded by a Motchill page.
  const supported = () => sites.adapter().supported || isEmbeddedPlayer(sites);
  let shell = null,
    stage = null,
    baseHost = null,
    currentFrame = null,
    currentPage = null;
  let media = null,
    action = null,
    status = null,
    retry = null,
    back = null;
  let focusHost = null,
    lastActionAt = 0;
  let selectedServerKey = '',
    selectionVersion = 0,
    transitionTarget = null,
    lastPageIdentity = '';
  let retryAction = null;
  let initialNodes = [];
  const getDocument = () => {
    try {
      return currentFrame?.contentDocument || document;
    } catch (_) {
      return document;
    }
  };
  const activePage = () =>
    currentFrame
      ? bridge.getFrame(currentFrame)?.state?.page || currentPage
      : currentPage && currentPage.url === location.href
        ? currentPage
        : sites.read() || bridge.state()?.page || bridge.parentContext;
  const intro = createIntroSkipper(skipPreferences, activePage);
  customUI = createMotchillCustomPlayer(sites, bridge, {
    onNativeIntro: (video) => intro.skip(video),
    introSeconds: () => intro.introEnd(),
    onIntro: () => intro.skip(media),
    onNext: () => {
      const hasNext = !!activePage()?.next;
      return Promise.resolve(goNext('manual')).then((ok) => (ok ? 'navigating' : hasNext ? 'error' : 'missing'));
    },
    serverKey: () => (nativeNavigation?.active ? activePage()?.server : selectedServerKey),
    isFullscreen: () =>
      document.fullscreenElement === (nativeNavigation?.active ? nativeNavigation.shell : shell) &&
      !!document.fullscreenElement,
    onFullscreen: () => toggleFullscreen(),
  });
  customUI?.guard();
  const fullscreenManager = SharedPlayer.fullscreenController(window, { onChange: () => customUI?.refresh() });
  const style = document.createElement('style');
  style.dataset.mcPlayerStyle = '2';
  function ensureStyle() {
    if (style.isConnected) return;
    style.textContent = PLAYER_CSS + (sites.adapter().playerCss || '');
    (document.head || document.documentElement).append(style);
  }
  const screenLock = createScreenLock({
    getShell: () => shell,
    getDocument,
    isIdle: () => customUI?.active,
  });
  const gestures = createGestureLayer({
    // Child gestures run on the real player, without a parent shell/stage.
    tipHost: () =>
      shell ? stage : sites.findVideo()?.closest('.jwplayer,#player-wrap,.plyr,.video-js,.art-video-player'),
    isLocked: () => screenLock.locked,
    onLockedTap: () => screenLock.toggleIcon(),
  });
  document.addEventListener('fullscreenchange', () => {
    customUI.refresh();
    screenLock.release();
    gestures.cancel();
  });
  let lastActionKey = '';
  function childMode() {
    customUI?.guard();
    const local = sites.findVideo();
    if (customUI.nativeStartup(local)) {
      bridge.setNativeGestures(false);
      return;
    }
    if (customUI?.nativeRoot) {
      if (local && bridge.role === 'prepared') prepareMedia(local);
      if (local) customUI.enhanceLocal(local);
      else customUI.clearLocal?.();
      bridge.setNativeGestures?.(false);
      return;
    }
    const frame = bridge.remote?.frame || sites.playerFrames()[0];
    if (bridge.managed) {
      if (local && bridge.role === 'prepared') {
        // Allow muted provider initialization; stop after real first-frame
        // readiness. Pausing on its very first play can prevent buffering.
        prepareMedia(local);
      }
      // Revive's native video has its own sibling control bar in #player-wrap.
      // Keep that real player container visible when isolating a managed page.
      const nativeWrap =
        local?.matches('#video') && local.closest('#player-wrap')?.querySelector('#controls #fs-btn')
          ? local.closest('#player-wrap')
          : null;
      const host = local?.closest('.jwplayer,.art-video-player') || nativeWrap || local || frame;
      if (host && focusHost !== host) {
        document
          .querySelectorAll('.mc-managed-target,.mc-managed-path')
          .forEach((el) => el.classList.remove('mc-managed-target', 'mc-managed-path'));
        focusHost = host;
        host.classList.add('mc-managed-target');
        for (let node = host.parentElement; node; node = node.parentElement) node.classList.add('mc-managed-path');
        document.documentElement.classList.add('mc-managed-page');
      }
    }
    if (customUI?.localPresentation?.()) {
      if (local && bridge.role === 'prepared') prepareMedia(local);
      if (local) customUI.enhanceLocal(local);
      else customUI.clearLocal?.();
      bridge.setNativeGestures?.(false);
      return;
    }
    customUI?.clearLocal?.();
    // The child's real DOM owns its controls and coordinates. Parent overlays
    // cannot know where a letterboxed iframe puts its controls in fullscreen.
    // Delegate gestures here, including managed episodes, and tell the parent
    // to leave the real player pointer surface uncovered.
    if (local && bridge.role !== 'prepared') {
      gestures.wire(local.closest('.jwplayer,#player-wrap,.plyr,.video-js,.art-video-player') || local, () =>
        sites.findVideo(),
      );
      bridge.setNativeGestures?.(true);
    } else bridge.setNativeGestures?.(false);
  }
  function button(label, className, click) {
    const node = document.createElement('button');
    node.type = 'button';
    node.className = 'mc-player-ui ' + className;
    node.textContent = label;
    node.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      click();
    });
    stage.append(node);
    return node;
  }
  function toggleFullscreen() {
    if (nativeNavigation?.active) return nativeNavigation.toggleFullscreen();
    if (!shell?.isConnected) return Promise.resolve('unavailable');
    if (fullscreenManager) return fullscreenManager.toggle(shell);
    if (document.fullscreenElement) document.exitFullscreen?.();
    else shell.requestFullscreen?.().catch(() => gestures.tell('Trình duyệt chưa cho phép toàn màn hình'));
  }
  function mount(video) {
    const host = video?.frame || video?.closest?.('.jwplayer,.art-video-player') || video;
    if (!host?.parentElement || host.closest('.mc-shell')) return;
    // Reparenting a loaded iframe recreates its browsing context. Adopt its
    // existing wrapper (or JW root) so current playback and bridge nonce survive.
    if (host.matches?.('.jwplayer,.art-video-player') || host.tagName === 'IFRAME' || host.querySelector?.('iframe')) {
      const outerWrapper =
        host.matches?.('.jwplayer,.art-video-player') &&
        host.parentElement &&
        !/^(HTML|BODY|MAIN)$/.test(host.parentElement.tagName) &&
        host.parentElement.matches?.(
          '#player,#player-wrapper,#dooplay_player_response,.embed-responsive,.player-ratio,.player-box,.player-wrapper',
        )
          ? host.parentElement
          : null;
      shell = outerWrapper || (host.matches?.('.jwplayer,.art-video-player') ? host : host.parentElement);
      shell.classList.add('mc-shell');
      baseHost = host === shell ? null : host;
      // A bare iframe can live beside episode links/servers in main/body. Keep
      // its browsing context in place, but do not give the whole page a video
      // aspect ratio, overflow clipping, or retire its unrelated content.
      const hasFlowContent = [...shell.children].some(
        (node) =>
          node !== host &&
          !/^(SCRIPT|STYLE)$/.test(node.tagName) &&
          !node.matches('.rp-watch-loading') &&
          !['absolute', 'fixed'].includes(getComputedStyle(node).position),
      );
      // Poster/spinner overlays (including our loading panel) are siblings of
      // the absolute iframe in a media-only ratio wrapper. Treating that wrapper
      // as a page removes its aspect ratio and collapses every child to 0px.
      if (baseHost && (/^(HTML|BODY|MAIN)$/.test(shell.tagName) || hasFlowContent))
        shell.classList.add('mc-shell-page');
    } else {
      shell = document.createElement('div');
      shell.className = 'mc-shell';
      host.before(shell);
      shell.append(host);
      baseHost = host;
    }
    initialNodes = shell.classList.contains('mc-shell-page')
      ? [host]
      : [...shell.children].filter((node) => !/^(SCRIPT|STYLE)$/.test(node.tagName));
    if (baseHost) baseHost.classList.add('mc-media-host');
    stage = document.createElement('div');
    stage.className = 'mc-player-stage';
    shell.append(stage);
    lastActionKey = '';
    positionStage();
    action = button('Tập tiếp theo', 'mc-next-action', () => {
      if (Date.now() - lastActionAt < 600 || action.hidden || action.disabled) return;
      lastActionAt = Date.now();
      if (action.dataset.action === 'intro' && media) {
        intro.skip(media);
        gestures.tell('Đã bỏ qua giới thiệu');
      } else if (action.dataset.action === 'next' && !action.hidden) goNext('manual');
    });
    action.hidden = true;
    screenLock.attach(
      button('', 'mc-player-lock', () => {
        gestures.cancel();
        screenLock.toggle();
      }),
    );
    status = document.createElement('div');
    status.className = 'mc-player-ui mc-player-status';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    status.hidden = true;
    stage.append(status);
    retry = button('Thử lại', 'mc-player-retry', () => (retryAction ? retryAction() : machine.go('manual')));
    back = button('Ở lại tập này', 'mc-player-back', () => {
      machine.cancel();
      transitionTarget = null;
      selectionVersion++;
      restoringServer = null;
      retryAction = null;
      // Không tự thử ngay ở tick sau: người dùng đã chọn ở lại.
      autoSuppressed = true;
      showState({ phase: 'idle' });
    });
    retry.hidden = back.hidden = true;
    const surface = document.createElement('div');
    surface.className = 'mc-gesture-surface';
    stage.append(surface);
    gestures.wire(shell, () => media);
    // Chặn riêng nút fullscreen để browser fullscreen thuộc shell ổn định.
    shell.addEventListener(
      'click',
      (e) => {
        if (!e.target.closest?.('.jw-icon-fullscreen,.art-control-fullscreen')) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        toggleFullscreen();
      },
      true,
    );
  }
  function positionStage() {
    if (!stage || !baseHost || !shell?.classList.contains('mc-shell-page') || document.fullscreenElement === shell)
      return;
    // Preserve the last visible player slot after commit, when the original
    // iframe is retired. Its hidden box must not collapse the replacement.
    if (baseHost.hidden) return;
    const mediaBox = baseHost.getBoundingClientRect(),
      shellBox = shell.getBoundingClientRect();
    stage.style.left = mediaBox.left - shellBox.left + shell.scrollLeft - shell.clientLeft + 'px';
    stage.style.top = mediaBox.top - shellBox.top + shell.scrollTop - shell.clientTop + 'px';
    stage.style.width = mediaBox.width + 'px';
    stage.style.height = mediaBox.height + 'px';
  }
  function showState(value) {
    if (!status) return;
    const waiting = ['switching', 'refreshing'].includes(value.phase);
    status.textContent = value.message || '';
    status.hidden = (customUI?.active && waiting) || (!waiting && value.phase !== 'error');
    retry.hidden = back.hidden = value.phase !== 'error';
    if (waiting) {
      lastActionKey = '';
      action.hidden = false;
      action.disabled = true;
      action.textContent = value.message;
    } else action.disabled = false;
  }
  let autoSuppressed = false,
    switchedInPlace = false;
  function contextKey(info = activePage()) {
    return [info?.url, info?.language, selectedServerKey, selectionVersion].join('|');
  }
  function goNext(reason) {
    if (nativeNavigation?.active) return nativeNavigation.goNext(reason);
    if (!activePage()?.next) return Promise.resolve(false);
    retryAction = null;
    transitionTarget = null;
    machine.reset(contextKey(), activePage().next);
    return machine.go(reason);
  }
  function transitionTo(target, reason = 'manual') {
    if (nativeNavigation?.active) return nativeNavigation.transitionTo(target, reason);
    if (!target?.url || machine.busy) return Promise.resolve(false);
    retryAction = null;
    selectionVersion++;
    transitionTarget = target;
    machine.reset(contextKey(), target);
    return machine.go(reason);
  }
  function switchTarget(target, options = {}) {
    return transitionTo(
      {
        ...target,
        resume: options.resume || target.resume,
        serverKey: options.serverKey || target.serverKey || '',
        intent: options.reason || 'translation',
      },
      options.reason || 'translation',
    );
  }
  // Theme OPhim gắn sẵn "complete → location.href = tập kế" bằng link của lần tải
  // trang. Sau khi đổi tập trong cùng player, link đó trỏ về chính tập đang xem:
  // hết tập là tải lại từ đầu và đè lịch sử. Việc sang tập thuộc về controller.
  function releaseNativeCompletion() {
    sites.adapter().stopAutoNext?.(document);
    if (!switchedInPlace && !sites.adapter().nativeCompletion) return;
    const root = sites.findVideo()?.closest('.jwplayer');
    const pageWin = typeof unsafeWindow === 'undefined' ? window : unsafeWindow;
    try {
      if (root?.id) pageWin.jwplayer(root.id).off('complete');
    } catch (_) {
      /* player đang được thay */
    }
  }
  function hideAction() {
    lastActionKey = '';
    action.hidden = true;
    action.dataset.action = '';
    action.textContent = '';
  }
  /** Live view of this controller for the episode switching strategies. */
  const player = {
    sites,
    bridge,
    players,
    get media() {
      return media;
    },
    set media(value) {
      media = value;
    },
    get shell() {
      return shell;
    },
    get stage() {
      return stage;
    },
    get page() {
      return activePage();
    },
    get document() {
      return getDocument();
    },
    get currentFrame() {
      return currentFrame;
    },
    get selectedServer() {
      return selectedServerKey;
    },
    set switchedInPlace(value) {
      switchedInPlace = value;
    },
    /** Shows a prepared iframe instead of the current player; returns the frame it replaced. */
    showFrame(frame) {
      const previous = currentFrame;
      for (const retired of previous ? [previous] : initialNodes) {
        retired.dataset.mcRole = 'prepared';
        if (retired === baseHost && shell.classList.contains('mc-shell-page')) {
          // Retain the original responsive slot in the document flow. Removing
          // it would pull episode/server content underneath the new player.
          retired.style.setProperty('visibility', 'hidden', 'important');
          retired.style.setProperty('pointer-events', 'none', 'important');
        } else {
          retired.hidden = true;
          retired.style.setProperty('display', 'none', 'important');
        }
      }
      currentFrame = frame;
      return previous;
    },
    /**
     * Makes `page` the episode being watched. With `sourceDoc` the site did not
     * navigate by itself, so its address, title and controls are updated here.
     */
    adoptEpisode({ page, server, sourceDoc }) {
      currentPage = page;
      if (server !== undefined) selectedServerKey = server;
      // Đồng bộ trong lượt commit: cú click thứ hai ngay sau khi tải xong không
      // được dùng nút tập kế của tập cũ để bỏ qua thêm một tập nữa.
      hideAction();
      if (sourceDoc) {
        // Native history update avoids Next.js' patched pushState rerendering and
        // replacing the fullscreen shell.
        History.prototype.pushState.call(history, { ...history.state, mcEpisode: true }, '', page.url);
        document.title = page.title + ' · ' + page.episode;
      }
      document.dispatchEvent(new CustomEvent('mc-episode-changed', { detail: page }));
      if (sourceDoc)
        syncOuterControls(player, sourceDoc, page, { keepHandlers: currentFrame?.dataset.mcManaged !== 'episode' });
      transitionTarget = null;
      autoSuppressed = false;
      bridge.poll();
    },
  };
  const episodeSwitch = createEpisodeSwitch(player);
  let leaving = false;
  const keepFullscreen = () =>
    !!shell && document.fullscreenElement === shell && !!sites.adapter().shellEmbed?.(sites.url(media?.frame?.src));
  const machine = createMotchillEpisodeMachine({
    ...episodeSwitch,
    rollback(candidate) {
      leaving = episodeSwitch.rollback(candidate, keepFullscreen());
    },
    onState(state) {
      showState(state);
      if (state.phase === 'idle') episodeSwitch.forget();
      // Keep retry in the fullscreen shell even if the provider lost its bridge.
      if (state.phase !== 'error' || leaving || keepFullscreen()) return;
      const opensNext = ['ended', 'manual', 'auto'].includes(state.reason) && !transitionTarget;
      const target = opensNext ? activePage()?.next : sites.adapter().needsPageLoad && transitionTarget;
      const url = target && sites.url(target.url);
      if (url?.origin === location.origin && url.href !== location.href) location.assign(url.href);
    },
  });
  let lastPlayback = null;
  function poll() {
    if (!supported()) return;
    ensureStyle();
    const found = bridge.poll();
    releaseNativeCompletion();
    if (window.top !== window) {
      childMode();
      return;
    }
    if (nativeNavigation?.poll()) return;
    if (
      shell &&
      (!shell.isConnected || !stage?.isConnected || !shell.contains(stage) || !shell.classList.contains('mc-shell'))
    ) {
      // JW/server handlers may replace the player's innerHTML while retaining
      // its root element. A connected root alone does not mean our UI survived.
      machine.cancel();
      gestures.cancel();
      shell.classList.remove('mc-shell', 'mc-shell-page', 'mc-locked');
      stage?.remove();
      shell = null;
      stage = null;
      baseHost = null;
      currentFrame = null;
      currentPage = null;
      selectedServerKey = '';
      transitionTarget = null;
    }
    const selected = currentFrame ? bridge.getFrame(currentFrame) : found;
    if (!selected || !activePage()) {
      if (action) action.hidden = true;
      lastActionKey = '';
      const surface = stage?.querySelector('.mc-gesture-surface');
      if (surface) surface.hidden = true;
      if (customUI) {
        customUI.update(null, stage, null);
        if (stage) stage.dataset.mcCustom = '0';
      }
      return;
    }
    if (media && media !== selected) gestures.cancel();
    media = selected;
    if (!shell) mount(media);
    if (!shell) return;
    positionStage();
    if (keepFullscreen()) {
      if (lastPlayback?.media !== media || lastPlayback.paused !== media.paused) {
        fullscreenManager.retainPlayback(media.frame);
        lastPlayback = { media, paused: media.paused };
      }
    } else lastPlayback = null;
    if (customUI) {
      const nextCustom = customUI.update(media, stage, activePage()) ? '1' : '0';
      if (stage.dataset.mcCustom !== nextCustom) stage.dataset.mcCustom = nextCustom;
    }
    screenLock.setAvailable(
      document.fullscreenElement === shell &&
        players.canLock(getDocument(), sites.detect(getDocument(), activePage()?.url)),
    );
    const info = activePage();
    const pageIdentity = [info.url, info.language].join('|');
    if (lastPageIdentity && lastPageIdentity !== pageIdentity) autoSuppressed = false;
    lastPageIdentity = pageIdentity;
    const chosen = players.chosenServer(getDocument(), sites.detect(getDocument(), info.url), media);
    if (!restoringServer && chosen && chosen.key !== selectedServerKey) {
      selectedServerKey = chosen.key;
      autoSuppressed = false;
    }
    // Một website có thể thay video/iframe khi đổi server. Bỏ player cũ, giữ shell
    // nếu browser đang fullscreen; không lồng thêm một shell cho mỗi lần đổi.
    if (!currentFrame && !(media.frame || media)?.closest?.('.mc-shell')) {
      const host = media.frame || media.closest?.('.jwplayer,.art-video-player') || media;
      if (host?.isConnected && host !== shell) {
        if (host.tagName === 'IFRAME' || host.querySelector?.('iframe')) {
          // Site replaced the whole wrapper; adopting the new wrapper is safer
          // than reloading its newly selected iframe merely to keep old markup.
          const oldShell = shell;
          stage?.remove();
          oldShell.classList.remove('mc-shell', 'mc-shell-page');
          shell = null;
          stage = null;
          mount(media);
        } else {
          initialNodes.forEach((node) => {
            if (node.isConnected) node.remove();
          });
          shell.prepend(host);
          baseHost = host;
          host.classList.add('mc-media-host');
          initialNodes = [host];
        }
      }
    }
    const key = contextKey(info);
    const isAd = !!media.state?.ad || !!media.closest?.('.jw-flag-ads,[data-ad]');
    // JW and lazy iframe players can require their own first play click to
    // obtain a source. A transparent gesture layer must not consume that
    // initialization click and call play() on an empty video instead.
    const surface = stage?.querySelector('.mc-gesture-surface');
    const gestureReady = !isAd && Number.isFinite(media.duration) && media.duration > 0 && media.readyState >= 1;
    if (surface) {
      const hideSurface =
        !gestureReady || (!screenLock.locked && (!media.frame || media.state?.nativeGestures === true));
      if (surface.hidden !== hideSurface) surface.hidden = hideSurface;
    }
    if (!gestureReady) {
      gestures.cancel();
    }
    if (restoringServer) return; // Không dùng thời gian/ended của server cũ để tự chuyển.
    machine.tick(
      {
        currentTime: media.currentTime,
        duration: media.duration,
        paused: media.paused || autoSuppressed,
        ended: media.ended && !autoSuppressed,
        ad: isAd,
      },
      key,
      transitionTarget || info.next,
      outroOptions(skipPreferences, info),
    );
    if (!machine.busy && machine.state.phase !== 'error') {
      const left = media.duration - media.currentTime;
      const nextVisible =
        !!info.next && Number.isFinite(media.duration) && media.duration > 0 && left <= 180 && left >= 0;
      const introVisible = media.currentTime < intro.introEnd() - 5 && media.duration >= 600;
      const shouldHide = isAd || (!nextVisible && !introVisible);
      const nextKind = nextVisible ? 'next' : 'intro';
      const bar =
        shouldHide || customUI?.active
          ? null
          : media.closest?.('.jwplayer,.art-video-player')?.querySelector('.jw-controlbar,.art-bottom') ||
            getDocument().querySelector('.jw-controlbar,.art-bottom');
      const bottomPx = Math.max(64, bar ? bar.offsetHeight + 4 : 0) + 'px';
      const keyStr = `${shouldHide ? 1 : 0}|${nextKind}|${bottomPx}`;
      if (keyStr !== lastActionKey) {
        lastActionKey = keyStr;
        action.hidden = shouldHide;
        action.dataset.action = nextKind;
        action.innerHTML = nextVisible ? 'Tập tiếp theo ' + icons.next : 'Bỏ qua giới thiệu ' + icons.forward;
        action.style.bottom = bottomPx;
      }
    }
  }
  // Server click được website thực hiện, controller chỉ giữ tiến độ sau khi
  // player mới sẵn sàng và thời lượng tương thích. Mirror sau chuyển tập được
  // chuyển tiếp vào nút thật trong iframe cùng origin.
  let restoringServer = null;
  const providerSignature = (value) =>
    [value?.frame?.src || '', value?.state?.direct ? 'direct' : '', ...(value?.state?.sourceFrames || [])].join('|');
  document.addEventListener(
    'click',
    (e) => {
      if (nativeNavigation?.active) return;
      const mirror = currentFrame?.dataset.mcManaged === 'episode' && e.target.closest?.('[data-mc-server-key]');
      if (mirror) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
      const choice = mirror
        ? { key: mirror.dataset.mcServerKey }
        : players.serverChoices(document).find((item) => item.node === e.target || item.node.contains(e.target));
      if (!choice || !media || !activePage()) return;
      // History owns the saved target-language position for this explicit
      // restoration. Let the real site button run without a competing old-time
      // restore from the controller's independent polling interval.
      if (choice.node?.dataset.mcHistoryResume === '1' || e.target.closest?.('[data-mc-history-resume="1"]')) return;
      const current = players.chosenServer(getDocument(), sites.detect(getDocument(), activePage().url), media);
      if (!retryAction && current?.key === choice.key) return;
      document.dispatchEvent(new Event('mc-before-server-change'));
      const pageInfo = activePage();
      const expected = mirror
        ? players
            .serverChoices(getDocument(), sites.detect(getDocument(), pageInfo.url))
            .find((item) => item.key === choice.key)
        : choice;
      const targetLang = sites.translationKey(expected?.label || '');
      const languageChanged = !!targetLang && !!pageInfo.language && targetLang !== pageInfo.language;
      const pendingRestore = {
        position: media.currentTime,
        duration: media.duration,
        paused: media.paused !== false,
        until: Date.now() + 20000,
        key: choice.key,
        expected,
        provider: providerSignature(media),
        previous: media.state?.mediaId || media.currentSrc || media.src || media,
        lookupPending: languageChanged,
      };
      restoringServer = pendingRestore;
      if (pendingRestore.lookupPending) {
        lookupMotchillHistoryProgress({ ...pageInfo, language: targetLang })
          .then((stored) => {
            if (restoringServer !== pendingRestore) return;
            if (stored?.status === 'found' && stored.value) {
              pendingRestore.position = stored.value.position;
              pendingRestore.duration = stored.value.duration;
            }
            pendingRestore.lookupPending = false;
          })
          .catch(() => {
            if (restoringServer === pendingRestore) pendingRestore.lookupPending = false;
          });
      }
      machine.cancel();
      selectionVersion++;
      transitionTarget = null;
      autoSuppressed = false;
      selectedServerKey = choice.key;
      const serverButton = mirror || choice.node;
      retryAction = () => serverButton?.isConnected && serverButton.click();
      showState({ phase: 'switching', message: 'Đang đổi server…' });
      if (mirror) {
        e.preventDefault();
        e.stopImmediatePropagation();
        const selected = players.selectServer(
          choice.key,
          getDocument(),
          sites.detect(getDocument(), activePage().url),
          true,
        );
        if (!selected) {
          restoringServer = null;
          showState({ phase: 'error', message: 'Không tìm thấy server này cho tập đang xem.' });
        }
      }
    },
    true,
  );
  setInterval(() => {
    if (!restoringServer || !media) return;
    const pending = restoringServer;
    const identity = media.state?.mediaId || media.currentSrc || media.src || media;
    if (Date.now() > pending.until) {
      restoringServer = null;
      showState({ phase: 'error', message: 'Server chưa sẵn sàng. Hãy thử chọn lại server.' });
      return;
    }
    if (pending.lookupPending) return;
    // The iframe load event replaces the bridge session. A pre-load receiver
    // still reports a duration, but can no longer deliver seek/pause commands.
    if (media.frame && bridge.getFrame(media.frame) !== media) return;
    if (
      (identity === pending.previous && providerSignature(media) === pending.provider) ||
      media.readyState < 1 ||
      !Number.isFinite(media.duration)
    )
      return;
    const actualMedia = media.frame ? media : { state: bridge.state(), currentSrc: media.currentSrc, src: media.src };
    if (pending.expected?.source && !players.sourceProven(pending.expected, actualMedia)) return;
    if (Math.abs(media.duration - pending.duration) <= Math.max(30, pending.duration * 0.03))
      media.currentTime = Math.min(pending.position, Math.max(0, media.duration - 1));
    if (pending.paused) media.pause();
    restoringServer = null;
    retryAction = null;
    showState({ phase: 'idle' });
    if (currentFrame?.dataset.mcManaged === 'episode')
      syncOuterControls(player, getDocument(), activePage(), { keepHandlers: false });
  }, 250);
  addEventListener('popstate', () => {
    if (currentFrame || switchedInPlace) location.reload();
  });
  addEventListener('pagehide', (event) => {
    machine.cancel();
    gestures.cancel();
    if (!event.persisted) {
      customUI?.dispose();
      fullscreenManager?.dispose();
    }
  });
  const guardPreparedPlayback = (e) => {
    if (window.top === window) return;
    const isHiddenPrepared = (bridge.managed && bridge.role === 'prepared') || bridge.parentPresented === false;
    if (!isHiddenPrepared) return;
    const video = e?.target?.tagName === 'VIDEO' ? e.target : sites.findVideo();
    if (!video) return;
    if (!video.muted) video.muted = true;
    if (
      bridge.role === 'prepared' &&
      video.readyState >= 2 &&
      Number.isFinite(video.duration) &&
      video.duration > 0 &&
      !video.paused
    )
      video.pause();
  };
  for (const event of ['play', 'playing', 'volumechange', 'loadedmetadata', 'loadeddata', 'canplay', 'timeupdate'])
    document.addEventListener(event, guardPreparedPlayback, true);
  document.addEventListener('mc-player-role', (event) => {
    guardPreparedPlayback(event);
    if (customUI?.nativeRoot || customUI?.localPresentation?.()) {
      const video = sites.findVideo();
      if (video) customUI.enhanceLocal(video);
      else customUI.clearLocal?.();
    }
  });
  document.addEventListener('mc-reveal-controls', () => {
    const video = sites.findVideo();
    const host = video?.closest('.jwplayer,#player-wrap,.art-video-player') || video;
    if (!host) return;
    // Reveal existing controls through movement; never synthesize a play/pause
    // click on an iframe's native player as a substitute for a first tap.
    host.dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
    host.classList.remove('jw-flag-user-inactive', 'idle');
    if (host.matches('.art-video-player')) {
      host.classList.add('art-control-show');
      host.classList.remove('art-hide-cursor');
    }
  });
  document.addEventListener('mc-fullscreen-request', () => {
    if (window.top === window) toggleFullscreen();
  });
  document.addEventListener(
    'click',
    (e) => {
      if (window.top === window || !bridge.requestFullscreen || bridge.role === 'prepared') return;
      if (
        !e.target.closest?.(
          '.jw-icon-fullscreen,[data-plyr="fullscreen"],.vjs-fullscreen-control,#player-wrap #controls #fs-btn,.art-control-fullscreen,#rp-player .item-max,#rp-player .item-min',
        )
      )
        return;
      e.preventDefault();
      e.stopImmediatePropagation();
      bridge.requestFullscreen();
    },
    true,
  );
  if (window.top === window)
    nativeNavigation = createMotchillNextProviderNavigation(sites, bridge, players, fullscreenManager, {
      poll: (value) => {
        media = value;
        customUI?.update(value, nativeNavigation.shell, activePage());
      },
    });
  setInterval(poll, 250);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', poll, { once: true });
  else poll();
  return {
    poll,
    machine,
    get activeMachine() {
      return nativeNavigation?.active ? nativeNavigation.machine : machine;
    },
    bridge,
    players,
    transitionTo,
    switchTarget,
    goNext,
    getDocument,
    get page() {
      return activePage();
    },
    get media() {
      return nativeNavigation?.active ? nativeNavigation.media : media;
    },
    get shell() {
      return nativeNavigation?.active ? nativeNavigation.shell : shell;
    },
  };
}
