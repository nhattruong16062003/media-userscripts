export function installGestures(win, player, notify = () => {}, options = {}) {
  const { video } = player,
    root = options.surface || player.root,
    doc = win.document;
  const interactive = (target) =>
    options.surface?.contains(target)
      ? false
      : options.isInteractive?.(target) ||
        !!target?.closest?.(
          '[data-rp-ui],a,button,input,select,textarea,[contenteditable="true"],[role="slider"],[role="button"],.jw-controlbar,.jw-settings-menu,.jw-rightclick,.art-controls,.art-settings,.art-contextmenus',
        );
  let press = null,
    lastTap = null,
    holdTimer = 0,
    tapTimer = 0,
    suppressUntil = 0;
  const source = () => player.fingerprint?.() || video.currentSrc || video.src;
  const consume = (e) => {
    if (options.exclusive) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  };
  function restore() {
    win.clearTimeout(holdTimer);
    holdTimer = 0;
    const previous = press;
    press = null;
    // Clear the press first: releasing capture can synchronously dispatch
    // lostpointercapture, and must not cancel a completed tap a second time.
    if (previous)
      try {
        if (root.hasPointerCapture?.(previous.id)) root.releasePointerCapture(previous.id);
      } catch {
        /* optional browser API */
      }
    const shouldRestoreRate =
      previous?.held &&
      (video.nodeType === 1
        ? video.playbackRate === 2
        : video.playbackRate === 2 || video.playbackRate === previous.rate);
    if (shouldRestoreRate) {
      // A source swap may reuse this video while the old adapter is already
      // unready. Release our temporary rate on that element as well, without
      // commanding a new playlist item or overwriting an independent change.
      let restored = false;
      try {
        if (previous.source === source()) restored = player.command('rate', previous.rate);
      } catch {
        /* stale API */
      }
      if (!restored && video.nodeType === 1)
        try {
          video.playbackRate = previous.rate;
        } catch {
          /* disposed media */
        }
    }
    if (previous?.held) options.onHoldChange?.(false);
  }
  function cancel() {
    restore();
    lastTap = null;
    win.clearTimeout(tapTimer);
    tapTimer = 0;
  }
  const pointerCancel = (e) => {
    if (e.pointerId == null || press?.id === e.pointerId) cancel();
  };
  // Touch browsers release their implicit capture after pointerup as part of
  // normal completion. Only a capture lost during an active press cancels it;
  // a completed tap must keep its single/double-tap decision timer.
  const lostCapture = (e) => {
    if (press && e.pointerId === press.id) cancel();
  };
  const point = (event) => {
    const box = player.bounds?.() || video.getBoundingClientRect();
    if (
      box.width <= 0 ||
      box.height <= 0 ||
      event.clientX < box.left ||
      event.clientX > box.right ||
      event.clientY < box.top ||
      event.clientY > box.bottom - (options.surface ? 0 : 60)
    )
      return null;
    const ratio = (event.clientX - box.left) / box.width;
    return ratio < 0.4 ? -1 : ratio > 0.6 ? 1 : 0;
  };
  const down = (e) => {
    if (e.isPrimary === false) {
      cancel();
      return;
    }
    const st = player.state(),
      isLocked = !!options.isLocked?.();
    if (interactive(e.target) || e.button !== 0 || (!st.ready && !(isLocked && st.initializable))) return;
    const side = point(e);
    if (side === null) return;
    consume(e);
    restore();
    press = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      side,
      at: Date.now(),
      source: source(),
      rate: st.rate,
      held: false,
      moved: false,
      locked: isLocked,
    };
    try {
      root.setPointerCapture?.(e.pointerId);
    } catch {
      /* window listeners remain the fallback */
    }
    if (!st.ready || (press.locked && !options.allowLockedMediaGestures) || st.paused) return;
    holdTimer = win.setTimeout(() => {
      if (
        !press ||
        !player.state().ready ||
        player.state().paused ||
        (options.isLocked?.() && !options.allowLockedMediaGestures) ||
        source() !== press.source
      )
        return cancel();
      if (player.command('rate', 2)) {
        press.held = true;
        lastTap = null;
        win.clearTimeout(tapTimer);
        options.onHoldChange?.(true);
        notify('Giữ 2×');
      }
    }, 450);
  };
  const move = (e) => {
    if (!press || e.pointerId !== press.id) return;
    consume(e);
    if (point(e) === null) return cancel();
    // A finger can drift while held for many seconds. Distance only disqualifies
    // a tap; it must never end a hold while the contact stays inside the video.
    if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > 30) press.moved = true;
  };
  const up = (e) => {
    if (!press || e.pointerId !== press.id) return;
    const p = press,
      now = Date.now();
    restore();
    consume(e);
    const locked = p.locked || !!options.isLocked?.();
    if (locked && !options.allowLockedMediaGestures) {
      lastTap = null;
      win.clearTimeout(tapTimer);
      if (p.locked && !p.moved && now - p.at <= 350 && source() === p.source) options.onLockedTap?.();
      return;
    }
    if (p.held) {
      suppressUntil = now + 400;
      notify('Đã khôi phục tốc độ');
      e.preventDefault();
      e.stopImmediatePropagation();
      return;
    }
    if (p.moved || point(e) === null || Math.hypot(e.clientX - p.x, e.clientY - p.y) > 30) {
      lastTap = null;
      win.clearTimeout(tapTimer);
      tapTimer = 0;
      return;
    }
    if (now - p.at > 350 || source() !== p.source) return;
    const st = player.state();
    if (!st.ready) {
      if (locked && st.initializable) options.onLockedTap?.();
      return;
    }
    const onTap = locked ? options.onLockedTap : options.onTap;
    if (!p.side) {
      win.clearTimeout(tapTimer);
      tapTimer = 0;
      lastTap = null;
      onTap?.();
      return;
    }
    if (
      lastTap &&
      now - lastTap.at < 320 &&
      p.side === lastTap.side &&
      Math.hypot(p.x - lastTap.x, p.y - lastTap.y) < 48
    ) {
      win.clearTimeout(tapTimer);
      if (player.command('seek', player.state().time + p.side * 10)) {
        options.onSeek?.(p.side);
        notify(p.side > 0 ? '+10 giây' : '−10 giây');
      }
      lastTap = null;
      suppressUntil = now + 400;
      e.preventDefault();
      e.stopImmediatePropagation();
    } else {
      lastTap = { ...p, at: now };
      if (onTap) {
        win.clearTimeout(tapTimer);
        tapTimer = win.setTimeout(() => {
          lastTap = null;
          onTap();
        }, 320);
      }
    }
  };
  const click = (e) => {
    if (!interactive(e.target) && (options.exclusive || Date.now() < suppressUntil)) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  };
  const menu = (e) => {
    if (!interactive(e.target) && (options.exclusive || press?.held)) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  };
  const touch = (e) => {
    if (!interactive(e.target)) consume(e);
  };
  const visibility = () => {
    if (doc.hidden) cancel();
  };
  for (const [name, fn] of [
    ['pointerdown', down],
    ['pointermove', move],
    ['pointerup', up],
    ['pointercancel', pointerCancel],
    ['lostpointercapture', lostCapture],
    ['click', click],
    ['dblclick', click],
    ['contextmenu', menu],
  ])
    root.addEventListener(name, fn, true);
  if (options.exclusive)
    for (const name of ['touchstart', 'touchmove', 'touchend', 'touchcancel'])
      root.addEventListener(name, touch, { passive: false });
  win.addEventListener('blur', cancel);
  win.addEventListener('pointerup', up, true);
  win.addEventListener('pointermove', move, true);
  win.addEventListener('pointercancel', pointerCancel, true);
  doc.addEventListener('visibilitychange', visibility);
  video.addEventListener('emptied', cancel);
  video.addEventListener('loadstart', cancel);
  return () => {
    cancel();
    for (const [name, fn] of [
      ['pointerdown', down],
      ['pointermove', move],
      ['pointerup', up],
      ['pointercancel', pointerCancel],
      ['lostpointercapture', lostCapture],
      ['click', click],
      ['dblclick', click],
      ['contextmenu', menu],
    ])
      root.removeEventListener(name, fn, true);
    for (const name of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) root.removeEventListener(name, touch);
    win.removeEventListener('blur', cancel);
    win.removeEventListener('pointerup', up, true);
    win.removeEventListener('pointermove', move, true);
    win.removeEventListener('pointercancel', pointerCancel, true);
    doc.removeEventListener('visibilitychange', visibility);
    video.removeEventListener('emptied', cancel);
    video.removeEventListener('loadstart', cancel);
  };
}
