// Fullscreen touch lock for the fallback controls.
const ICON_VISIBLE = 2500;
const BODY = '<rect x="5" y="11" width="14" height="10" rx="2"/>';
const LOCKED = BODY + '<path d="M8 11V7a4 4 0 0 1 8 0v4"/>';
const UNLOCKED = BODY + '<path d="M8 11V7a4 4 0 0 1 7.5-2"/>';

/** @param isIdle  True while the custom player owns the lock instead of this button. */
export function createScreenLock({ getShell, getDocument, isIdle }) {
  let button = null,
    locked = false,
    painted = '',
    iconTimer = null;

  function isIconVisible(shell) {
    if (locked) return shell.classList.contains('mc-show-lock');
    const jw = shell.matches('.jwplayer') ? shell : getDocument().querySelector('.jwplayer');
    return !!jw && (!jw.classList.contains('jw-flag-user-inactive') || jw.classList.contains('jw-state-paused'));
  }
  function update() {
    const shell = getShell();
    if (!button || !shell || (isIdle() && button.hidden)) return;
    const visible = isIconVisible(shell);
    const state = `${visible}|${locked}`;
    if (state === painted) return;
    painted = state;
    button.classList.toggle('mc-lock-visible', visible);
    button.setAttribute('aria-label', locked ? 'Mở khóa màn hình' : 'Khóa màn hình');
    button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${locked ? LOCKED : UNLOCKED}</svg>`;
  }
  function hideIcon() {
    clearTimeout(iconTimer);
    getShell()?.classList.remove('mc-show-lock');
    update();
  }
  function showIcon() {
    getShell()?.classList.add('mc-show-lock');
    update();
    clearTimeout(iconTimer);
    iconTimer = setTimeout(hideIcon, ICON_VISIBLE);
  }
  return {
    get locked() {
      return locked;
    },
    update,
    toggleIcon: () => (getShell()?.classList.contains('mc-show-lock') ? hideIcon() : showIcon()),
    toggle() {
      locked = !locked;
      getShell()?.classList.toggle('mc-locked', locked);
      if (locked) showIcon();
      else hideIcon();
    },
    /** Unlocks and hides the button, e.g. when fullscreen ends. */
    release() {
      locked = false;
      getShell()?.classList.remove('mc-locked');
      if (button) button.hidden = true;
    },
    attach(node) {
      button = node;
      button.hidden = true;
      painted = '';
    },
    setAvailable(available) {
      if (!available && locked) {
        locked = false;
        getShell()?.classList.remove('mc-locked');
      }
      if (button && button.hidden === available) button.hidden = !available;
      update();
    },
  };
}
