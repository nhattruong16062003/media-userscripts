// The page's own JWPlayer loads the next episode's playlist: same <video>, fullscreen intact.
import { commitInPlace, continuesEpisode, readEpisodeSource, resumePosition, waitFor } from './support.js';

const ERROR_GRACE = 1000; // JW still reports the previous source's error right after load().
const isPlaylist = ({ kind, source = '' }) =>
  /^https:\/\//i.test(source) && (kind === 'm3u8' || /\.m3u8(?:[?#]|$)/i.test(source));
const quietly = (action, fallback) => {
  try {
    action();
  } catch (_) {
    fallback?.();
  }
};

function pagePlayer(media) {
  const id = media?.closest?.('.jwplayer')?.id;
  const page = typeof unsafeWindow === 'undefined' ? window : unsafeWindow;
  try {
    const api = id && typeof page.jwplayer === 'function' ? page.jwplayer(id) : null;
    return typeof api?.load === 'function' ? api : null;
  } catch (_) {
    return null;
  }
}

export async function prepareJwPlaylist(player, request) {
  const jw = !player.currentFrame && !player.media?.frame && pagePlayer(player.media);
  const source = jw && (await readEpisodeSource(player, request, isPlaylist));
  if (!source) return null;
  const { target } = request;
  const { source: file, subtitle } = source.server;
  const validate = () => {
    if (!player.shell?.isConnected || !player.media?.isConnected) throw new Error('Khung phát trực tiếp đã thay đổi');
  };
  return {
    replacesSource: true,
    validate,
    async activate(signal, before) {
      const { media } = player;
      const sourceOf = () => media.currentSrc || media.src || '';
      const previous = sourceOf();
      const startedAt = Date.now();
      const tracks = subtitle && [{ file: subtitle, label: 'Tiếng Việt', kind: 'captions', default: true }];
      quietly(() => jw.off('error')); // Handler lỗi của trang mở server dự phòng theo ID tập cũ.
      jw.load([tracks ? { file, tracks } : { file }]);
      quietly(() => {
        jw.setMute?.(true);
        jw.play?.(true)?.catch?.(() => {});
      });
      await waitFor(() => {
        validate();
        if (Date.now() - startedAt > ERROR_GRACE && jw.getState?.() === 'error')
          throw new Error('Server của tập mới bị lỗi');
        const replaced = !previous || (sourceOf() && sourceOf() !== previous) || media.currentTime < 5;
        const ready = media.readyState >= 2 && Number.isFinite(media.duration) && media.duration > 0;
        return replaced && ready && jw.getPlaylistItem?.()?.file === file;
      }, signal);
      const position = resumePosition(target, media.duration);
      quietly(
        () => jw.seek?.(position),
        () => (media.currentTime = position),
      );
      quietly(
        () => jw.setMute?.(before.muted),
        () => (media.muted = before.muted),
      );
      if (continuesEpisode(target) && before.paused)
        quietly(
          () => jw.pause?.(true),
          () => media.pause(),
        );
      else
        quietly(
          () => jw.play?.(true)?.catch?.(() => {}),
          () => media.play()?.catch?.(() => {}),
        );
      return { playing: true, startedAt: 0, resumedTo: position };
    },
    commit: () => commitInPlace(player, source, target),
  };
}
