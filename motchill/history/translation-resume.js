// Reopening a film must also reselect the saved translation. The request survives one
// page load in sessionStorage; the matching server button is then clicked and verified.
import { loadCount, mediaIdentity } from './media-identity.js';

const PENDING_KEY = 'motchill-history-pending-v1';
const MIN_DURATION = 120;
const SELECT_TIMEOUT = 20000;

export function createTranslationResume(sites, bridge, finder, { recorder }) {
  let selection = null;
  let notice = null;

  function clear() {
    try {
      sessionStorage.removeItem(PENDING_KEY);
    } catch (_) {}
    if (selection?.node) delete selection.node.dataset.mcHistoryResume;
    selection = null;
    notice?.remove();
    notice = null;
  }

  function showNotice(node, text, retry) {
    if (!node?.isConnected) node = sites.translationServers(document, sites.detect())[0]?.node;
    if (!notice?.isConnected) {
      notice = document.createElement('div');
      notice.className = 'mh-resume-selection';
      notice.setAttribute('role', 'status');
      notice.style.cssText = 'padding:8px 12px;margin:8px 0;background:#242424;color:white;font:14px sans-serif';
      (
        node?.closest('.tip-change-server,#playeroptions,.apx-flat-subtabs,.player-controls') || node?.parentElement
      )?.after(notice);
    }
    notice.replaceChildren(document.createTextNode(text));
    if (retry) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = 'Thử lại';
      button.addEventListener('click', retry);
      notice.append(' ', button);
    }
  }

  function verifiedMediaSource(video, target) {
    if (!target) return false;
    const lineage = Array.isArray(video?.state?.sourceFrames) ? video.state.sourceFrames : [];
    // Remote proof is authenticated by the bridge. For a local JW blob, read
    // that same selected video's bridge state, whose playlist API is bound to
    // its exact player root; a server button's data-link is never actual proof.
    const proof = video?.state || (video?.tagName === 'VIDEO' && sites.findVideo() === video ? bridge.state() : null);
    const source = proof?.mediaId === mediaIdentity(video) ? proof.mediaSource : '';
    // A persistent engine keeps its iframe URL while loading a verified new
    // playlist. The provider assignment alone is insufficient: require the
    // history bridge's actual current playlist to match the committed file.
    const provider = sites.nextProviderState();
    if (
      provider &&
      provider.frame === video?.frame &&
      provider.frame.dataset.mcProviderFile &&
      sites.mediaSourceMatches(source, provider.frame.dataset.mcProviderFile) &&
      sites.mediaSourceMatches(new URL('/embed/' + provider.episode.id, provider.source).href, target)
    )
      return true;
    // A newly navigated embed is different from a persistent playlist change.
    // Its authenticated session URL proves the selected provider, even when
    // the reported mediaId/mediaSource is the provider's direct CDN playlist.
    if (video?.frame && video.frame.src === video.session?.src && sites.mediaSourceMatches(video.frame.src, target))
      return true;
    return [source, mediaIdentity(video), ...lineage].some((value) => sites.mediaSourceMatches(value, target));
  }

  function request(show, detailUrl) {
    try {
      sessionStorage.setItem(
        PENDING_KEY,
        JSON.stringify({
          origin: location.origin,
          detailUrl,
          expiresAt: Date.now() + 60000,
          show: {
            slug: show.slug,
            film: show.film,
            title: show.title,
            originalTitle: show.originalTitle,
            year: show.year,
            season: show.season,
            externalIds: show.externalIds,
            aliases: show.aliases,
            episodeKey: show.episodeKey,
            language: show.language,
          },
        }),
      );
    } catch (e) {}
  }

  function readRequest() {
    try {
      return JSON.parse(sessionStorage.getItem(PENDING_KEY) || 'null');
    } catch (e) {
      return null;
    }
  }

  /** Runs on every poll until the saved episode plays in the saved translation. */
  function check() {
    if (window.top !== window || location.pathname === '/') return;
    const pending = readRequest();
    if (!pending) return;
    const expired = !selection && (pending.expiresAt || 0) <= Date.now();
    if (pending.origin !== location.origin || expired) {
      clear();
      return;
    }
    const { show } = pending;
    const detail = sites.readDetail(document, location.href);
    if (!detail || !finder.verifiedSameFilm(show, detail)) return;
    const current = sites.read();
    // A preferred server may change the episode id on every page load.
    // Reopening the grid URL again would loop despite the correct translation.
    if (
      !selection &&
      current &&
      show.language &&
      current.language === show.language &&
      current.episodeKey === show.episodeKey &&
      sites.adapter().servers.areRoutes
    ) {
      clear();
      return;
    }
    const episode = finder.pickEpisode(detail.episodes, show);
    if (!episode) {
      if (detail.episodes.length) clear();
      return;
    }
    const target = sites.url(episode.url);
    if (!target || target.origin !== location.origin) return;
    if (target.pathname !== location.pathname || target.search !== location.search) {
      openEpisode(target, show);
      return;
    }
    if (!current || current.episodeKey !== show.episodeKey) return;
    if (selection) superviseSelection(current, show);
    else if (!show.language || current.language === show.language) clear();
    else selectTranslation(current, show);
  }

  function openEpisode(target, show) {
    if (sites.adapter().episodeInQuery && target.pathname === location.pathname) {
      const link = [...document.querySelectorAll(sites.adapter().episodeLinks || ':not(*)')].find(
        (a) => !a.closest('.mh-continue') && sites.url(a.getAttribute('href'))?.href === target.href,
      );
      if (link) {
        if (!show.language || sites.read()?.language === show.language) clear();
        link.click();
        return;
      }
    }
    if (!show.language) clear();
    location.assign(target.href);
  }

  const declaredSource = (choice) =>
    sites.url(choice.source || choice.node.dataset.link || choice.node.dataset.src)?.href || '';
  const savedChoices = (show, siteId) =>
    sites.translationServers(document, siteId).filter((choice) => choice.language === show.language);
  const loadCountOf = (media) => (media?.tagName === 'VIDEO' ? loadCount(media) : null);

  /** Clicks the site's own button and remembers what was playing before. */
  function clickServer(choice, media) {
    selection = {
      node: choice.node,
      previous: mediaIdentity(media),
      epoch: loadCountOf(media),
      expectedSource: declaredSource(choice),
      until: Date.now() + SELECT_TIMEOUT,
      failed: false,
      pageUrl: location.href,
    };
    choice.node.dataset.mcHistoryResume = '1';
    showNotice(choice.node, 'Đang mở bản dịch đã lưu…');
    choice.node.click();
  }

  function selectTranslation(current, show) {
    const media = bridge.poll();
    const choices = savedChoices(show, current.family);
    const choice = choices.find((item) => item.selected) || choices[0];
    if (!choice || (!mediaIdentity(media) && !declaredSource(choice))) return;
    recorder.release();
    clickServer(choice, media);
  }

  function superviseSelection(current, show) {
    const media = bridge.poll();
    const changed =
      mediaIdentity(media) !== selection.previous ||
      (selection.epoch != null && media?.tagName === 'VIDEO' && loadCount(media) !== selection.epoch);
    const confirmed = !selection.expectedSource || verifiedMediaSource(media, selection.expectedSource);
    const playable = media?.readyState >= 1 && Number.isFinite(media.duration) && media.duration >= MIN_DURATION;
    if (current.language === show.language && mediaIdentity(media) && changed && confirmed && playable) {
      clear();
      return;
    }
    if (selection.failed || Date.now() <= selection.until) return;
    selection.failed = true;
    showNotice(selection.node, 'Chưa tải được bản dịch đã lưu. Hãy thử lại hoặc chọn server khác.', () => {
      const [choice] = savedChoices(show);
      if (!choice) {
        showNotice(selection.node, 'Trang hiện chưa có server của bản dịch đã lưu. Hãy chọn server khác.');
        return;
      }
      delete selection.node.dataset.mcHistoryResume;
      clickServer(choice, bridge.poll());
    });
  }

  document.addEventListener(
    'click',
    (event) => {
      if (!selection) return;
      const differentServer = sites
        .translationServers(document, sites.detect())
        .some((choice) => choice.node !== selection.node && choice.node.contains(event.target));
      if (differentServer) clear();
    },
    true,
  );

  /** Drops a selection made on a page the user has since left. */
  function dropStale() {
    if (!selection || selection.pageUrl === location.href) return;
    const sameFilmPage = sites.adapter().episodeInQuery && sites.url(selection.pageUrl)?.pathname === location.pathname;
    if (!sameFilmPage) clear();
  }
  return {
    request,
    check,
    dropStale,
    get isSelecting() {
      return !!selection;
    },
    get isPending() {
      try {
        return !!sessionStorage.getItem(PENDING_KEY);
      } catch (_) {
        return false;
      }
    },
  };
}
