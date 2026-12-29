// Attaches to the playing video, resumes its saved position once, then records progress.
import { loadCount, mediaIdentity } from './media-identity.js';

const MIN_SECONDS = 10;
const MIN_DURATION = 120;

// Mốc theo phim do script Thao tác trình phát ghi (bản sao trong localStorage của trang).
function skipPreferences(info) {
  try {
    return JSON.parse(localStorage.getItem('media.skip.prefs.v1'))?.films?.[info.film] || {};
  } catch (_) {
    return {};
  }
}

/** @param isBlocked  True while a saved translation is still being selected. */
export function createProgressRecorder(sites, bridge, store, { isBlocked }) {
  let attached = null;
  let activeKey = '';
  let currentInfo = null;
  let nativeBinding = null;
  let switchedEpisode = false;
  let detach = () => {};

  function release() {
    if (!attached) return;
    detach();
    attached = null;
    activeKey = '';
    currentInfo = null;
  }

  function poll() {
    const media = bridge.poll();
    // A server can change its selected CSS before the old stream is replaced.
    // Do not resume or record target-language progress on that old stream.
    if (isBlocked()) return;
    if (sites.isPrepared(media) || media?.frame?.dataset.mcChanging === '1') {
      release();
      return;
    }
    let info = sites.read();
    // The top document retains its old framework data while a managed page owns
    // playback. Prefer the live bridge metadata only for the current exact route.
    const remoteInfo = media?.state?.page;
    const remoteUrl = sites.url(remoteInfo?.url);
    const remoteRoute = remoteUrl && remoteInfo && sites.route(remoteUrl.href, remoteInfo.family);
    const outerRoute = remoteInfo && sites.route(location.href, remoteInfo.family);
    const epMatch = (infoKey, parsedRoute, family) => {
      const routeKey = parsedRoute && sites.episodeKey(parsedRoute.episode);
      return (
        infoKey === routeKey || (sites.adapter(family).fullIsFirstEpisode && infoKey === 'full' && routeKey === 'ep:1')
      );
    };
    if (
      media?.frame?.dataset.mcManaged === 'episode' &&
      media.frame.dataset.mcRole === 'current' &&
      remoteUrl?.origin === location.origin &&
      remoteUrl.pathname === location.pathname &&
      remoteRoute &&
      outerRoute &&
      epMatch(remoteInfo.episodeKey, remoteRoute, remoteInfo.family) &&
      epMatch(remoteInfo.episodeKey, outerRoute, remoteInfo.family)
    )
      info = { ...remoteInfo, url: location.href };
    if (!info && sites.adapter().wrapper && bridge.state()?.direct) info = bridge.state().page;
    if (info && media?.state?.page && !sites.sameEpisode(info, media.state.page)) info = null;
    if (!info || !media || !sites.url(info.url) || !sites.isMotchill(sites.url(info.url).hostname)) {
      release();
      return;
    }
    // Wrapper/frame chỉ có một chủ sở hữu lịch sử: top lưu, frame gửi về top.
    if (window.top !== window) return;
    if (media.tagName === 'VIDEO') {
      const source = mediaIdentity(media);
      const epoch = loadCount(media);
      if (
        nativeBinding?.video === media &&
        !sites.sameEpisode(nativeBinding.info, info) &&
        ((source === nativeBinding.source && epoch === nativeBinding.epoch) || media.readyState < 1)
      ) {
        // SPA hydration may change the route before replacing a reused video's
        // source. Preserve old provenance until that actual media changes.
        release();
        return;
      }
      nativeBinding = { video: media, source, info, epoch };
    } else nativeBinding = null;
    const source = mediaIdentity(media);
    const key = [location.href, info.film, info.episodeKey, info.language, source].join('|');
    if (media === attached && key === activeKey) return;
    detach();
    attached = media;
    activeKey = key;
    currentInfo = info;
    const watchUrl = location.href;
    detach = watch(
      media,
      info,
      () =>
        attached === media &&
        activeKey === key &&
        location.href === watchUrl &&
        mediaIdentity(media) === source &&
        media.isConnected &&
        media.frame?.dataset.mcChanging !== '1' &&
        !sites.isPrepared(media) &&
        !bridge.state()?.ad &&
        // A persistent provider publishes a new server before history's next
        // interval. Old media listeners cannot seek/save that new translation.
        (!sites.nextProviderState() || sites.sameEpisode(info, sites.read())),
    );
  }

  function watch(video, info, isActive) {
    let ready = false;
    let lastSave = 0;
    let restored = false;
    let awaitingSeek = null;
    const events = [];
    const listen = (target, event, fn) => {
      target.addEventListener(event, fn);
      events.push(() => target.removeEventListener(event, fn));
    };
    const isAd = () => !!video.closest?.('.jw-flag-ads,[data-ad]') || !!video.state?.ad;
    const isPrepared = () => sites.isPrepared(video);
    const startsFromZero = () =>
      video.frame?.dataset.mcStartZero === '1' || video.closest?.('[data-mc-start-zero="1"]');
    function start() {
      if (
        ready ||
        !isActive() ||
        isAd() ||
        isPrepared() ||
        !Number.isFinite(video.duration) ||
        video.duration < MIN_DURATION
      )
        return;
      ready = true;
      const saved = store.savedEpisode(info);
      const prefs = skipPreferences(info);
      // Mở lại ngay trong đoạn cuối sẽ bị "tự bỏ qua cuối video" đẩy sang tập khác.
      const tail = Math.max(MIN_SECONDS, prefs.autoSkipOutro === true ? (Number(prefs.outroRemaining) || 0) + 15 : 0);
      const similarDuration =
        !saved?.duration || Math.abs(saved.duration - video.duration) <= Math.max(30, video.duration * 0.03);
      if (
        !startsFromZero() &&
        saved &&
        similarDuration &&
        saved.position > MIN_SECONDS &&
        saved.position < (info.next && !switchedEpisode ? video.duration - tail : video.duration * 0.95)
      ) {
        restored = true;
        awaitingSeek = {
          target: saved.position,
          retryAt: Date.now() + 3000,
          until: Date.now() + 8000,
          startZone: Math.max(90, Number(prefs.introMark?.end) || 0) + 15,
        };
        video.currentTime = saved.position;
        // Restoring a position must preserve an explicit Pause. The engine or
        // custom Play owns playback/autoplay; history only owns the seek.
      }
    }
    function save() {
      start();
      if (
        !ready ||
        !isActive() ||
        isAd() ||
        isPrepared() ||
        !Number.isFinite(video.duration) ||
        video.duration < MIN_DURATION
      )
        return;
      const position = Math.floor(video.currentTime);
      if (!Number.isFinite(position)) return;
      // Chờ iframe xác nhận đã tua; bản tin cũ có thể vẫn mang vị trí trước seek.
      // Cho phép lệch nhẹ theo keyframe HLS (±12s) hoặc hết cửa sổ chờ nếu đã qua MIN_SECONDS.
      if (awaitingSeek !== null) {
        const matched = video.readyState >= 3 && Math.abs(position - awaitingSeek.target) <= 12;
        // Engine khởi động chậm hoặc "tự bỏ qua giới thiệu" có thể đè lệnh tua: tua lại một lần.
        if (
          !matched &&
          awaitingSeek.retryAt &&
          Date.now() > awaitingSeek.retryAt &&
          video.readyState >= 3 &&
          position < Math.min(awaitingSeek.startZone, awaitingSeek.target)
        ) {
          awaitingSeek.retryAt = 0;
          awaitingSeek.until = Date.now() + 8000;
          video.currentTime = awaitingSeek.target;
          return;
        }
        // Chưa về được mốc cũ thì giữ mốc đó, tới khi người dùng thật sự xem tiếp 2 phút.
        const expired =
          Date.now() > awaitingSeek.until + (position < awaitingSeek.target ? 120000 : 0) && position > MIN_SECONDS;
        if (!matched && !expired) return;
        awaitingSeek = null;
      }
      // Remote iframe xác nhận seek ở bản tin sau; không ghi vị trí 0 đè dữ liệu trước đó.
      if (restored && position <= MIN_SECONDS) return;
      if (position < MIN_SECONDS) return;
      lastSave = Date.now();
      if (position >= video.duration * 0.95) {
        // Only actual playback creates an episode record. Preloading or reaching
        // the credits must never mark an unchosen next episode as watched.
        store.save({ ...info, finished: !info.next }, position, Math.floor(video.duration));
      } else store.save({ ...info, finished: false }, position, Math.floor(video.duration));
    }
    listen(video, 'loadedmetadata', start);
    listen(video, 'emptied', () => {
      ready = false;
      restored = false;
      awaitingSeek = null;
    });
    listen(video, 'timeupdate', () => {
      if (Date.now() - lastSave >= 5000) save();
    });
    listen(video, 'pause', save);
    listen(video, 'ended', save);
    listen(window, 'pagehide', save);
    listen(document, 'mc-before-server-change', save);
    listen(document, 'visibilitychange', () => {
      if (document.hidden) save();
    });
    start();
    return () => {
      events.forEach((off) => off());
    };
  }

  // Player đã xác nhận nguồn mới trước khi đổi URL. Không báo thì poll rơi vào giữa
  // hai bước đó sẽ coi nguồn mới là của tập cũ và không bao giờ lưu tập mới.
  document.addEventListener('mc-episode-changed', () => {
    nativeBinding = null;
    switchedEpisode = true;
    poll();
  });
  return {
    poll,
    release,
    get info() {
      return currentInfo;
    },
    get media() {
      return attached;
    },
  };
}
