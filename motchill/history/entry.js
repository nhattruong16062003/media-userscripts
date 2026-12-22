import { runFamily } from '../../shared/bridge/ownership.js';
import { createMotchillSites } from '../lib/sites/index.js';
import { createMotchillVideoBridge } from '../lib/video-bridge.js';
import { createFilmFinder } from './finder.js';
import { createHomeSection } from './home-section.js';
import { clearLegacyPosition, watchLegacyPosition } from './legacy-position.js';
import { answerProgressRequests } from './progress-requests.js';
import { createProgressRecorder } from './recorder.js';
import { createHistoryStore } from './store.js';
import { createTranslationResume } from './translation-resume.js';
import { ownership } from '../lib/ownership.js';

const sites = createMotchillSites();
runFamily(window, ownership(sites, 'history'), () => sites.runWhenAllowed(start));

function start() {
  const bridge = createMotchillVideoBridge(sites, 'motchill-history-video-v1');
  watchLegacyPosition(sites);
  // Iframe chỉ báo trạng thái video. DB luôn do trang phim cha quản lý.
  if (window.top !== window) {
    setInterval(() => bridge.poll(), 1000);
    bridge.poll();
    return;
  }
  startHistory(bridge);
}

function startHistory(bridge) {
  let resume = null,
    home = null;
  const finder = createFilmFinder(sites);
  const store = createHistoryStore(sites, { onChange: () => home.render() });
  const recorder = createProgressRecorder(sites, bridge, store, {
    isBlocked() {
      resume.dropStale();
      return resume.isSelecting;
    },
  });
  resume = createTranslationResume(sites, bridge, finder, { recorder });
  home = createHomeSection(sites, store, finder, resume);
  answerProgressRequests(sites, store, recorder);

  function refresh() {
    // Một trang đọc lỗi không được làm dừng việc ghi tiến độ.
    try {
      resume.check();
    } catch (error) {
      console.warn('[Motchill history] Không khôi phục được bản dịch đã lưu.', error);
    }
    recorder.poll();
    clearLegacyPosition(sites);
    home.render();
    home.addMenu();
  }
  let repairQueued = false;
  function repair() {
    if (repairQueued) return;
    repairQueued = true;
    queueMicrotask(() => {
      repairQueued = false;
      home.ensureStyle();
      refresh();
    });
  }
  async function ready() {
    home.ensureStyle();
    await store.ready;
    refresh();
    new MutationObserver(() => {
      if (home.needsRepair || resume.isPending) repair();
    }).observe(document.documentElement, { childList: true, subtree: true });
    window.addEventListener('popstate', repair);
    window.addEventListener('resize', home.realign);
    setInterval(refresh, 1000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready, { once: true });
  else ready();

  // Another tab or domain may have saved progress meanwhile.
  async function reload() {
    await store.ready;
    try {
      await store.reload();
      home.render();
    } catch (error) {
      console.warn('[Motchill history] Không đọc được cập nhật từ tab khác.', error);
    }
  }
  window.addEventListener('pageshow', reload);
  window.addEventListener('focus', reload);
  setInterval(reload, 15000);
}
