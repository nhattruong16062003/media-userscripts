// The site's player iframe loads the next episode by changing `src`: frame and fullscreen survive.
import { commitInPlace, continuesEpisode, readEpisodeSource, resumePosition, waitFor } from './support.js';

const START_MARK_LIFETIME = 4000; // Long enough for history to attach and skip its own resume.

export function keepStartMark(frame) {
  setTimeout(() => {
    delete frame.dataset.mcStartZero;
  }, START_MARK_LIFETIME);
}

export async function preparePlayerFrame(player, request) {
  const { sites, bridge } = player;
  const selector = sites.adapter().embedFrame;
  const frame = !player.currentFrame && player.media?.frame;
  if (!selector || !frame?.matches?.(selector)) return null;
  const isPlayer = ({ kind, source }) => kind === 'embed' && !!source && sites.knownEmbedPage(source);
  const source = await readEpisodeSource(player, request, isPlayer);
  if (!source) return null;
  const { target } = request;
  return {
    replacesSource: true,
    validate() {
      if (!player.shell?.isConnected || !frame.isConnected) throw new Error('Khung phát trực tiếp đã thay đổi');
    },
    async activate(signal, before) {
      const previousMedia = player.media?.state?.mediaId;
      frame.dataset.mcStartZero = '1';
      frame.src = source.server.source;
      const media = await waitFor(() => {
        bridge.poll();
        const remote = bridge.getFrame(frame);
        // Trang cũ cùng host còn sống tới khi điều hướng xong và vẫn trả lời thay trang mới.
        if (!remote || (previousMedia && remote.state.mediaId === previousMedia)) return null;
        if (remote.state.error) throw new Error('Server của tập mới bị lỗi');
        if (remote.state.ad) return null;
        if (remote.duration > 0) return remote;
        if (remote.state.initializable) remote.command('initialize-play-audible');
        return null;
      }, signal);
      player.media = media;
      const position = resumePosition(target, media.duration);
      if (position) media.currentTime = position;
      media.muted = before.muted;
      if (continuesEpisode(target) && before.paused) media.pause();
      else media.play();
      return { playing: true, startedAt: 0, resumedTo: position };
    },
    commit() {
      keepStartMark(frame);
      commitInPlace(player, source, target);
    },
  };
}
