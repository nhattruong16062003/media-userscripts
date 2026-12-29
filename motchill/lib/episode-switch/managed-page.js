// Works for every known site: the next episode's whole page loads in a hidden iframe, which
// replaces the visible player once it really plays the requested episode and server.
import { embeddedPlaylist } from './embedded-playlist.js';
import { continuesEpisode, pressPlay, resumePosition, waitFor } from './support.js';

/** A hidden iframe our bridge recognises as "next episode, muted, start at zero". */
function createHiddenFrame(src) {
  const frame = document.createElement('iframe');
  Object.assign(frame.dataset, { mcManaged: 'episode', mcRole: 'prepared', mcStartZero: '1' });
  frame.className = 'mc-prepared';
  frame.title = 'Chuẩn bị tập tiếp theo';
  frame.allow = 'autoplay; fullscreen; picture-in-picture';
  frame.allowFullscreen = true;
  frame.src = src;
  return frame;
}

export async function prepareManagedPage(player, request) {
  const { sites, bridge, players } = player;
  if (sites.adapter().needsPageLoad) return null;
  const { target, url, episode, preferredServer, signal } = request;
  const frame = createHiddenFrame(url.href);
  player.stage.append(frame);
  let committed = false,
    remote = null,
    page = null,
    server = null; // { source, kind, switchedFrom } once the preferred server is applied

  const childDocument = () => {
    try {
      return frame.contentDocument;
    } catch (_) {
      return null;
    }
  };
  const isPreferredServer = (doc, media) =>
    !preferredServer ||
    !doc ||
    players.chosenServer(doc, sites.detect(doc, target.url), media)?.key === preferredServer;
  const provesServer = (media) => !server?.source || players.sourceProven(server, media);

  // Chọn cùng server thật trong trang kế sau hydration. Không tự rơi về server
  // mặc định khi server cũ không còn trên tập mới.
  function applyServer(doc, state) {
    if (!doc || doc.readyState === 'loading') return;
    const choices = players.serverChoices(doc, sites.detect(doc, target.url));
    if (!choices.length) return;
    const choice = choices.find(({ key }) => key === preferredServer);
    if (!choice) throw new Error('Tập mới chưa có server đang chọn');
    const { source = '', kind = '', selected, node } = choice;
    if (selected) {
      server = { source, kind, switchedFrom: null };
      return;
    }
    // Observe the initial source before switching. A selected CSS class can
    // update while server 1 is still the ready media.
    if (!state?.mediaId && !source) return;
    server = { source, kind, switchedFrom: state?.mediaId || '' };
    node.click();
  }
  // A broken default need not play before choosing a working server. Then only a
  // changed media identity proves the switch, never the newly selected button alone.
  const stillOldServer = (state) =>
    server &&
    server.switchedFrom !== null &&
    !server.source &&
    (!server.switchedFrom || state?.mediaId === server.switchedFrom);

  function readyEpisode() {
    bridge.poll();
    const candidate = bridge.getFrame(frame);
    const state = candidate?.state;
    const doc = childDocument();
    if (!candidate) pressPlay(sites.adapter(), doc);
    if (preferredServer && !server) applyServer(doc, state);
    if (preferredServer && !server) return false;
    if (!provesServer(candidate) || stillOldServer(state)) return false;
    if (state?.error) throw new Error('Nguồn phát bị lỗi');
    if (!state?.managed || !state.page || !state.duration || state.readyState < 2 || state.ad) return false;
    if (!sites.sameEpisode(episode, state.page)) throw new Error('Nguồn chuẩn bị không khớp phim/tập/bản dịch');
    if (!isPreferredServer(doc, candidate)) return false;
    remote = candidate;
    page = state.page;
    remote.muted = true;
    remote.pause();
    return true;
  }

  function validate() {
    const current = frame.isConnected && bridge.getFrame(frame);
    const state = current?.state;
    if (!current || current !== remote || !state?.managed || !state.page || !sites.sameEpisode(page, state.page))
      throw new Error('Nguồn chuẩn bị đã đổi phim/tập hoặc kết nối');
    if (state.error || state.ad) throw new Error('Nguồn chuẩn bị đã lỗi hoặc đổi sang quảng cáo');
    if (!provesServer(current)) throw new Error('Nguồn chuẩn bị không còn đúng server đã chọn');
    if (!isPreferredServer(childDocument(), current)) throw new Error('Server chuẩn bị đã thay đổi');
    return state;
  }

  try {
    await waitFor(readyEpisode, signal);
    const persistent = embeddedPlaylist(player, request, { page, server, validate, sourceDoc: childDocument() });
    if (persistent) {
      frame.remove();
      return persistent;
    }
  } catch (error) {
    frame.remove();
    throw error;
  }
  return {
    validate,
    async activate(activeSignal) {
      bridge.setRole(frame, 'current');
      remote.command('start-zero');
      await waitFor(() => {
        bridge.poll();
        const state = validate();
        return state.startedAtZero && !state.paused && !state.ad;
      }, activeSignal);
      const position = resumePosition(target, remote.duration);
      if (position) {
        remote.currentTime = position;
        await waitFor(() => {
          bridge.poll();
          const state = validate();
          return Math.abs(state.position - position) < 3 && !state.paused;
        }, activeSignal);
      }
      return { playing: true, startedAt: 0, resumedTo: position };
    },
    commit(before) {
      document.dispatchEvent(new Event('mc-before-server-change'));
      before.media?.pause?.();
      committed = true;
      frame.dataset.mcPage = JSON.stringify(page);
      frame.dataset.mcRole = 'current';
      frame.classList.remove('mc-prepared');
      bridge.setRole(frame, 'current');
      const previous = player.showFrame(frame);
      player.media = remote;
      remote.muted = before.muted;
      if (continuesEpisode(target) && before.paused) remote.pause();
      player.adoptEpisode({
        page: { ...page, url: target.url },
        server: preferredServer,
        sourceDoc: childDocument() || document,
      });
      previous?.remove();
    },
    discard() {
      if (committed) return;
      try {
        remote.muted = true;
        remote.pause();
      } catch (_) {
        /* Khung đã bị gỡ. */
      }
      frame.remove();
    },
  };
}
