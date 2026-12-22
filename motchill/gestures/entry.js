import { runFamily } from '../../shared/bridge/ownership.js';
import { observeHlsOwners } from '../../shared/engines/hls-access.js';
import { ownership } from '../lib/ownership.js';
import { startMotchillPlayerController } from '../lib/player-controller.js';
import { createMotchillSites } from '../lib/sites/index.js';
import { startMotchillTranslations } from '../lib/translations.js';

const WATCH_PATH = /^\/(?:xem-phim|xem|phim|tap-phim|phim-le|play)\//;

const sites = createMotchillSites();
runFamily(window, ownership(sites, 'gestures'), () => {
  const page = typeof unsafeWindow === 'undefined' ? window : unsafeWindow;
  // Before the site creates its HLS engine; the DOM may not identify the site yet.
  if (window.parent !== window || sites.route(location.href) || WATCH_PATH.test(location.pathname))
    observeHlsOwners(page);
  sites.runWhenAllowed(() => {
    const controller = startMotchillPlayerController(sites);
    startMotchillTranslations(sites, controller);
  });
});
