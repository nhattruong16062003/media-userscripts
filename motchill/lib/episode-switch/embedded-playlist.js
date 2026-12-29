// A mobile JW frame owns fullscreen. Keep its document alive and use only
// the verified playlist and server controls from the prepared episode.
import { keepStartMark } from './player-frame.js';
import { continuesEpisode } from './support.js';

export function embeddedPlaylist(player, request, { page, server, validate, sourceDoc }) {
  const { sites, bridge, media } = player;
  const { target, preferredServer } = request;
  const supports = sites.adapter().persistentEmbed;
  if (
    !supports ||
    player.currentFrame ||
    !media?.state?.localPresentation ||
    !supports(sites.url(media.frame.src)) ||
    continuesEpisode(target) ||
    target.url !== player.page.next?.url
  )
    return null;

  const state = validate();
  const previous = media.state.playlist?.file;
  const playlist = state.playlist;
  if (
    !previous ||
    !preferredServer ||
    !playlist ||
    state.role !== 'prepared' ||
    playlist.file === previous ||
    !sourceDoc ||
    !supports(sites.url(server?.source)) ||
    !state.sourceFrames?.includes(server.source) ||
    !page.language ||
    page.language !== player.page.language
  )
    throw new Error('Chưa xác nhận được nguồn của tập tiếp theo');

  // The hidden page must not keep playing, navigating or handling completion
  // during a long warmup. Only inert markup is needed for syncOuterControls.
  const controls = sourceDoc.cloneNode(true);
  const current = () =>
    player.media === media &&
    bridge.getFrame(media.frame) === media &&
    player.page?.next?.url === target.url &&
    player.selectedServer === preferredServer;
  return {
    validate() {
      if (!current() || media.state.playlist?.file !== previous || media.state.ad || media.state.changing)
        throw new Error('Nguồn đang phát đã thay đổi');
    },
    activate: () => ({ deferred: 'persistent' }),
    async commit(before, { signal, isCurrent }) {
      document.dispatchEvent(new Event('mc-before-server-change'));
      media.frame.dataset.mcChanging = '1';
      try {
        await media.replaceMedia(
          {
            playlist,
            nextUrl: target.url,
            position: 0,
            paused: false,
            muted: before.muted,
            volume: media.volume ?? 1,
          },
          signal,
        );
        if (signal.aborted || !isCurrent() || !current() || media.state.playlist?.file !== playlist.file)
          throw new Error('Không xác nhận được tập mới');
        media.frame.dataset.mcStartZero = '1';
        keepStartMark(media.frame);
        player.switchedInPlace = true;
        player.adoptEpisode({ page: { ...page, url: target.url }, server: preferredServer, sourceDoc: controls });
        return { confirmed: true };
      } finally {
        delete media.frame.dataset.mcChanging;
      }
    },
  };
}
