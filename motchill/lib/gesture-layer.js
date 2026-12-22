// Double-tap seek and hold-to-2x on players our custom controls cannot attach to.
const DOUBLE_TAP = 300;
const HOLD_DELAY = 450;

const svg = (paths, size = 16) =>
  `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
export const icons = {
  back: svg('<path d="M11 7l-5 5 5 5"/><path d="M17 7l-5 5 5 5"/>'),
  forward: svg('<path d="M7 7l5 5-5 5"/><path d="M13 7l5 5-5 5"/>'),
  next: svg('<path d="M6 6l9 6-9 6z"/><path d="M18 6v12"/>'),
  triangle:
    '<svg viewBox="0 0 10 12" width="9" height="12" aria-hidden="true"><path d="M0 0L10 6L0 12z" fill="currentColor"/></svg>',
};

/**
 * @param tipHost  Element that shows feedback, or null.
 * @param onLockedTap  A single tap while the screen is locked.
 */
export function createGestureLayer({ tipHost, isLocked, onLockedTap }) {
  let down = null,
    lastTap = null,
    timer = null,
    held = null,
    originalRate = 1,
    holdTip = null,
    tipTimer = null,
    lockedTapTimer = null;

  function tell(text, keep = false, options = {}) {
    // Child gestures run on the real player, without a parent shell/stage.
    // Restore the same feedback inside that verified native container.
    const host = tipHost();
    if (!host) return;
    let tip = host.querySelector('.mc-player-tip');
    if (!tip) {
      tip = document.createElement('div');
      tip.className = 'mc-player-ui mc-player-tip';
      host.append(tip);
    }
    tip.className = 'mc-player-ui mc-player-tip ' + (options.kind || '');
    tip.style.left = options.left || '50%';
    tip.style.top = options.top || '50%';
    tip.textContent = text;
    if (options.icon) tip.insertAdjacentHTML(options.before ? 'afterbegin' : 'beforeend', options.icon);
    tip.hidden = false;
    void tip.offsetWidth;
    tip.classList.add('mc-tip-on');
    clearTimeout(tipTimer);
    if (!keep)
      tipTimer = setTimeout(() => {
        tip.hidden = true;
      }, 700);
    return tip;
  }
  function stopHold() {
    clearTimeout(timer);
    timer = null;
    if (held) {
      held.playbackRate = originalRate;
      held = null;
      if (holdTip?.classList.contains('mc-fast')) holdTip.hidden = true;
      holdTip = null;
    }
  }
  function cancel() {
    down = null;
    stopHold();
  }
  function wire(target, getMedia) {
    if (target.dataset.mcGesturesBound) return;
    target.dataset.mcGesturesBound = '1';
    let blockFollow = false,
      gestureTarget = null,
      pressedButton = null;
    const stop = (e) => {
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    for (const event of ['touchstart', 'touchend', 'mousedown', 'mouseup', 'click', 'dblclick'])
      target.addEventListener(
        event,
        (e) => {
          const button = e.target.closest?.('.mc-player-ui');
          if (button && !blockFollow) {
            // A native tap may reveal the lock under the lifting finger. Only a
            // real press which started on that button may activate it.
            if (e.type === 'click' && e.detail > 0 && pressedButton !== button) stop(e);
            return;
          }
          if (
            isLocked() ||
            e.target.closest?.('.mc-gesture-surface') ||
            (blockFollow && (e.target === gestureTarget || gestureTarget?.contains?.(e.target)))
          )
            stop(e);
        },
        { capture: true, passive: false },
      );
    const control = (e) =>
      e.target.closest?.(
        '[data-rp-ui],button,a,input,select,textarea,.jw-controlbar,.jw-settings-menu,.jw-plugin,.jw-rightclick,.jw-info-overlay,.jw-shortcuts-tooltip,#controls,[data-plyr],.vjs-control-bar,.art-bottom,.art-controls,.art-progress,.art-control,.art-settings,.art-contextmenus,.mc-player-ui',
      );
    target.addEventListener(
      'pointerdown',
      (e) => {
        const elapsed = lastTap ? Date.now() - lastTap.at : Infinity;
        const repeat = lastTap?.target === target && elapsed >= 0 && elapsed <= DOUBLE_TAP;
        if (e.button > 0 || e.isPrimary === false) return;
        pressedButton = e.target.closest?.('.mc-player-ui');
        if (pressedButton && !repeat) {
          blockFollow = false;
          return;
        }
        if (control(e) && !repeat && !isLocked()) {
          blockFollow = false;
          return;
        }
        gestureTarget = e.target;
        stopHold();
        const video = getMedia();
        if (!video) return;
        blockFollow = !!repeat || isLocked();
        down = {
          pointer: e.pointerId,
          x: e.clientX,
          y: e.clientY,
          at: Date.now(),
          target,
          held: false,
          repeat,
        };
        if (blockFollow) stop(e);
        if (repeat) return;
        timer = setTimeout(() => {
          if (!down || video.paused) return;
          down.held = true;
          held = video;
          originalRate = video.playbackRate || 1;
          blockFollow = true;
          video.playbackRate = 2;
          holdTip = tell('2x', true, {
            kind: 'mc-fast',
            left: '50%',
            top: '12%',
            icon: '<span class="mc-chevrons">' + icons.triangle.repeat(3) + '</span>',
          });
        }, HOLD_DELAY);
      },
      true,
    );
    target.addEventListener(
      'pointerup',
      (e) => {
        if (!down || down.pointer !== e.pointerId || down.target !== target) return;
        const press = down;
        down = null;
        stopHold();
        if (press.held) {
          stop(e);
          lastTap = null;
          return;
        }
        if (press.repeat) {
          clearTimeout(lockedTapTimer);
          const bounds = (e.target.closest?.('.mc-gesture-surface') || target).getBoundingClientRect();
          const fraction = (e.clientX - bounds.left) / bounds.width;
          const side = fraction < 0.4 ? -1 : fraction > 0.6 ? 1 : 0;
          const video = getMedia();
          if (side && video && Number.isFinite(video.duration)) {
            video.currentTime = Math.max(0, Math.min(video.duration - 0.1, video.currentTime + side * 10));
            tell('10s', false, {
              kind: 'mc-skip ' + (side > 0 ? 'mc-forward' : 'mc-back'),
              left: side > 0 ? '78%' : '22%',
              top: '40%',
              icon: side > 0 ? icons.forward : icons.back,
              before: side < 0,
            });
          }
          stop(e);
        } else {
          if (isLocked()) {
            stop(e);
            clearTimeout(lockedTapTimer);
            lockedTapTimer = setTimeout(onLockedTap, DOUBLE_TAP);
          } else if (e.target.closest?.('.mc-gesture-surface')) getMedia()?.command?.('reveal-controls');
        }
        lastTap = { target, at: Date.now() };
      },
      true,
    );
    target.addEventListener(
      'pointercancel',
      () => {
        down = null;
        stopHold();
      },
      true,
    );
    target.addEventListener(
      'dblclick',
      (e) => {
        if (!control(e)) stop(e);
      },
      true,
    );
    target.addEventListener(
      'contextmenu',
      (e) => {
        if (!control(e)) {
          e.preventDefault();
          e.stopImmediatePropagation();
        }
      },
      true,
    );
  }
  // Mouse pointers do not receive touch's implicit capture. Release outside
  // the player must still end a hold, while releases inside continue through
  // the normal gesture handler (including native first-tap pass-through).
  for (const event of ['pointerup', 'pointercancel'])
    addEventListener(
      event,
      (e) => {
        if (!down || e.pointerId !== down.pointer) return;
        if (event === 'pointerup' && down.target.contains(e.target)) return;
        down = null;
        lastTap = null;
        stopHold();
      },
      true,
    );
  addEventListener('blur', cancel);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) cancel();
  });
  return { wire, cancel, tell };
}
