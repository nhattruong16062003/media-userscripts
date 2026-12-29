// Ways to move the player to another episode, server or translation, least disruptive first.
// A strategy returns null when it does not apply, or a candidate:
//   { validate(), activate(signal, before), commit(before), discard?(), replacesSource? }
import { prepareJwPlaylist } from './jw-playlist.js';
import { prepareManagedPage } from './managed-page.js';
import { preparePlayerFrame } from './player-frame.js';
import { prepareSiteLink } from './site-link.js';

const STRATEGIES = [prepareJwPlaylist, preparePlayerFrame, prepareSiteLink, prepareManagedPage];

/** @param player  Live view of the controller's state; see `player` in player-controller.js. */
export function createEpisodeSwitch(player) {
  const { sites, players } = player;
  let before = null; // Playback state to restore, captured once per switch.

  function describe(target, { signal, fresh }) {
    const url = sites.url(target.url);
    if (!url || url.origin !== location.origin || !sites.route(url.href))
      throw new Error('Không có đường dẫn tập hợp lệ trên web này');
    if (!player.shell?.isConnected) throw new Error('Khung phát đã thay đổi');
    // Cache-busting chỉ trang tập để lấy token nguồn mới; không sửa token stream.
    if (fresh) url.searchParams.set('_mc_refresh', String(Date.now()));
    const { page } = player;
    const changesLanguage = target.language && page.language && target.language !== page.language;
    const doc = player.document;
    const currentServer = () =>
      player.selectedServer || players.chosenServer(doc, sites.detect(doc, page.url), player.media)?.key || '';
    return {
      target,
      url,
      episode: { ...page, ...target },
      preferredServer: target.serverKey || (changesLanguage ? '' : currentServer()),
      fresh,
      signal,
    };
  }
  return {
    async prepare(target, options) {
      const request = describe(target, options);
      for (const prepare of STRATEGIES) {
        const candidate = await prepare(player, request);
        if (candidate) return Object.assign(candidate, { target, committed: false });
      }
      throw new Error('Trang này chỉ chuyển tập được bằng cách tải trang mới');
    },
    activate(candidate, _target, { signal }) {
      candidate.validate();
      // Lần thử thứ hai không được ghi nhận trạng thái tắt tiếng tạm của lần đầu.
      const { media } = player;
      before ||= { media, muted: !!media?.muted, paused: media?.paused !== false };
      return candidate.activate(signal, before);
    },
    async commit(candidate, _target, result, { signal, isCurrent }) {
      if (signal.aborted || !isCurrent()) throw Object.assign(new Error('Tác vụ đã thay đổi'), { name: 'AbortError' });
      candidate.validate();
      if (result?.deferred !== 'persistent') candidate.committed = true;
      const saved = before;
      const committed = await candidate.commit(saved, { signal, isCurrent });
      if (saved === before) before = null;
      return committed;
    },
    /** @returns true when the page is being left for the target episode. */
    rollback(candidate) {
      const old = before;
      before = null;
      // Player đã bỏ nguồn cũ: mở hẳn trang tập mới để trang tự chọn server dự phòng.
      if (candidate?.replacesSource || candidate?.committed) {
        location.assign(candidate.target.url);
        return true;
      }
      if (old?.media) {
        old.media.muted = old.muted;
        if (!old.paused) old.media.play()?.catch(() => {});
      }
      return false;
    },
    discard: (candidate) => candidate.discard?.(),
    forget() {
      before = null;
    },
  };
}
