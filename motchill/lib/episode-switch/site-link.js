// The site's own episode link swaps the player without a page load, keeping server and fullscreen.
import { keepStartMark } from './player-frame.js';
import { continuesEpisode, pressPlay, waitFor } from './support.js';

export async function prepareSiteLink(player, { target, url, episode }) {
  const { sites, bridge } = player;
  const { spaEpisodeLinks, episodeLinks } = sites.adapter();
  if (!spaEpisodeLinks || player.currentFrame || continuesEpisode(target)) return null;
  const link = [...document.querySelectorAll(episodeLinks)].find(
    (a) => !a.closest('.mh-continue') && sites.url(a.getAttribute('href'))?.href === url.href,
  );
  if (!link) return null;
  const previous = player.media?.frame?.src || sites.playerFrames()[0]?.src || '';
  const currentRemote = () => {
    const frame = sites.playerFrames()[0];
    return frame && bridge.getFrame(frame);
  };
  const resumePlayback = (remote, before) => {
    remote.muted = before.muted;
    if (!before.paused) remote.play()?.catch?.(() => {});
  };
  return {
    validate() {
      if (!player.shell?.isConnected || !link.isConnected) throw new Error('Khung phát hoặc nút tập đã thay đổi');
    },
    async activate(signal, before) {
      const oldFrame = sites.playerFrames()[0];
      if (oldFrame) oldFrame.dataset.mcStartZero = '1';
      const previousMedia = player.media?.state?.mediaId;
      link.click();
      await waitFor(() => {
        bridge.poll();
        // The frame may change its address, or answer from its old document, before
        // the site has moved to the requested episode.
        const page = sites.read();
        if (!page || !sites.sameEpisode(episode, page)) return false;
        const remote = currentRemote();
        if (previousMedia && remote?.state?.mediaId === previousMedia) return false;
        const replaced = !previous || (remote?.frame.src && remote.frame.src !== previous);
        if (!remote) pressPlay(sites.adapter(), document);
        if (!remote || !replaced || remote.state?.error || remote.state?.ad) return false;
        if (remote.readyState >= 1 && Number.isFinite(remote.duration) && remote.duration > 0) {
          resumePlayback(remote, before);
          return true;
        }
        if (remote.state?.initializable) remote.command('initialize-play-audible');
        return false;
      }, signal);
      return { playing: true, startedAt: 0, resumedTo: 0 };
    },
    commit(before) {
      const remote = currentRemote();
      if (remote) {
        player.media = remote;
        resumePlayback(remote, before);
        keepStartMark(remote.frame);
      }
      // The site already updated the address and its own controls.
      player.adoptEpisode({ page: sites.read() || { ...player.page, url: target.url } });
    },
  };
}
