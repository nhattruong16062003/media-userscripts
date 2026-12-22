const REFRESH_INTERVAL = 100;

/** Resolves with the first truthy result; rejects when `check` throws or the task is aborted. */
export function waitFor(check, signal) {
  return new Promise((resolve, reject) => {
    let timer = null,
      settled = false;
    const finish = (settle, value) => {
      if (settled) return;
      settled = true;
      clearInterval(timer);
      signal?.removeEventListener('abort', abort);
      settle(value);
    };
    const abort = () => finish(reject, Object.assign(new Error('Đã hủy tải tập'), { name: 'AbortError' }));
    const tick = () => {
      if (settled) return;
      if (signal?.aborted) return abort();
      try {
        const value = check();
        if (value) finish(resolve, value);
      } catch (error) {
        finish(reject, error);
      }
    };
    signal?.addEventListener('abort', abort, { once: true });
    timer = setInterval(tick, REFRESH_INTERVAL);
    tick();
  });
}

/** Changing server/translation continues the same episode; anything else starts a new one. */
export const continuesEpisode = (target) => ['server', 'translation'].includes(target.intent);

/** Where to continue in the new source, or 0 when its length proves it is a different cut. */
export function resumePosition(target, duration) {
  const { resume } = target;
  if (!continuesEpisode(target) || !(resume?.position > 0) || !Number.isFinite(resume.duration)) return 0;
  if (Math.abs(duration - resume.duration) > Math.max(30, duration * 0.03)) return 0;
  return Math.min(resume.position, Math.max(0, duration - 1));
}

const pressed = new WeakMap();
const PRESS_INTERVAL = 2000;

/** Clicks the poster of sites whose player exists only after a click. */
export function pressPlay(adapter, doc) {
  const button = adapter.playButton && doc?.querySelector(adapter.playButton);
  if (!button || Date.now() - (pressed.get(button) || 0) < PRESS_INTERVAL) return;
  pressed.set(button, Date.now());
  button.click();
}

const MAX_PAGE_SIZE = 2_500_000;

/**
 * Reads the target episode's page and picks its media, keeping the current server.
 * Returns null when this page cannot be switched to in place.
 */
export async function readEpisodeSource({ sites, players }, request, isPlayable) {
  const { url, episode, preferredServer, fresh, signal } = request;
  if (!sites.fetch) return null;
  try {
    const response = await sites.fetch(url.href, { credentials: 'same-origin', signal });
    const html = response.ok ? await response.text() : '';
    if (!html || html.length > MAX_PAGE_SIZE) return null;
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const page = sites.read(doc, url.href);
    if (!page || !sites.sameEpisode(episode, page)) return null;
    const choices = players.serverChoices(doc, page.family);
    let server = preferredServer
      ? choices.find((choice) => choice.key === preferredServer)
      : choices.find((choice) => choice.selected) || choices[0];
    if (server && !server.source) server = choices.find(isPlayable) || server;
    // Lần thử lại: server đang chọn vừa lỗi, dùng luồng cùng loại khác của đúng tập này.
    if (fresh) server = choices.find((choice) => isPlayable(choice) && choice.key !== server?.key) || server;
    return server && isPlayable(server) ? { doc, page, server } : null;
  } catch (error) {
    if (error?.name === 'AbortError') throw error;
    return null; // Chiến lược khác vẫn có thể chuyển được.
  }
}

/** Finishes an in-place switch: the page keeps its document, so its own controls must be updated. */
export function commitInPlace(player, { doc, page, server }, target) {
  // HTML gốc chưa đánh dấu server nào; nút sáng phải là luồng vừa xác nhận.
  player.players
    .serverChoices(doc, page.family)
    .find((choice) => choice.key === server.key)
    ?.node.classList.add('btn-success');
  player.switchedInPlace = true;
  player.adoptEpisode({ page: { ...page, url: target.url }, server: server.key, sourceDoc: doc });
}
