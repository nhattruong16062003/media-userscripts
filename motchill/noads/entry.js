import { runFamily } from '../../shared/bridge/ownership.js';
import { installNavigationGuard } from '../../shared/navigation/guard.js';
import { ownership } from '../lib/ownership.js';
import { createMotchillSites } from '../lib/sites/index.js';
import { blockKnownEmbedAds, disableVideoAds } from './player-ads.js';

// true  = phim chỉ tải từ máy chủ, máy bạn không phải tải lên cho người xem khác.
// false = để nguyên cơ chế P2P (chia sẻ qua lại giữa người xem) của trang.
const DISABLE_P2P = true;
// true  = bỏ quảng cáo video trước phim trong trình phát.
// false = để trang phát quảng cáo video như bình thường (vẫn chặn banner, popup).
const BLOCK_VIDEO_ADS = true;
// Mốc thời gian ở tương lai xa: trang tưởng quảng cáo "vừa hiện xong" nên không hiện nữa.
const FUTURE = '9999999999999';

const sites = createMotchillSites();
runFamily(window, ownership(sites, 'noads'), () => sites.runWhenAllowed(start));

function start() {
  installNavigationGuard(window, window, { isMediaFrame: (frame) => sites.knownEmbedPage(frame.src) });
  // Trước mọi script của trang: chỉ đặt cờ/hook quảng cáo đã biết. Một biến toàn cục
  // bị trang khoá không được làm dừng các bộ chặn còn lại.
  const steps = [
    primeAdState,
    () => blockKnownEmbedAds(sites, { addStyle, blockVideoAds: BLOCK_VIDEO_ADS }),
    BLOCK_VIDEO_ADS && disableVideoAds,
    DISABLE_P2P && disableP2P,
  ];
  for (const step of steps.filter(Boolean)) {
    try {
      step();
    } catch (e) {
      /* Global bị trang khóa. */
    }
  }
  hideSiteAds();
}

/** CSS riêng của từng trang nằm trong adapter và chỉ áp dụng khi đã nhận diện được. */
function hideSiteAds() {
  const applied = new Set();
  const apply = () => {
    const { id, ads } = sites.adapter();
    if (applied.has(id)) return;
    applied.add(id);
    ads.prepare?.();
    if (ads.css) addStyle(ads.css);
  };
  apply();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', apply, { once: true });
  new MutationObserver(apply).observe(document, { childList: true, subtree: true });
}

function primeAdState() {
  function set(area, key, value) {
    try {
      window[area].setItem(key, value);
    } catch (e) {}
  }
  // Captured Next config exports a shared ad gate: now - last < 1000.
  // Prime it before page JS installs capture listeners; stopping propagation
  // at a custom button is too late to stop a document capture popunder.
  for (const key of [
    'mobile_pageVisitedTime',
    'desktop_pageVisitedTime',
    'vast_ad_last_shown',
    'popup-ads-last-shown-ts',
    'click_last_ad',
    'ad-per-click-lock',
  ])
    set('sessionStorage', key, FUTURE);
  // Captured lazy PopupAd reads these before its 1500ms banner timer.
  for (const key of ['motchill-hide-all-ads', 'motchill-popup-ads-hidden']) set('sessionStorage', key, '1');
  for (const key of ['popup-ads-init-count']) set('sessionStorage', key, '999');
  set('localStorage', 'plp_day', new Date().toISOString().slice(0, 10));
  for (const key of ['plp_windowStart', 'lastPopupTime', 'shopeeLastShown']) set('localStorage', key, FUTURE);
  set('localStorage', 'plp_windowCount', '999');
  set('localStorage', 'popupShown', 'true');
  // Stream Panel R25 (/assets/ads.*.js on embed*.streamc.xyz) exits on line 1 when streamAdsLoaded is truthy.
  try {
    window.streamAdsLoaded = true;
  } catch (e) {}
  try {
    document.cookie = 'popup_last_shown=' + FUTURE + '; path=/';
  } catch (e) {}
}

// Trang dùng p2p-media-loader: phần lớn đoạn phim được tải từ máy của người xem khác, và
// máy bạn cũng tải lên cho họ. Trang chỉ bật P2P khi Engine.isSupported() trả về true;
// nếu là false, trang tự phát thẳng từ máy chủ (nhánh dự phòng có sẵn của trang).
function disableP2P() {
  let p2pml = window.p2pml;
  Object.defineProperty(window, 'p2pml', {
    configurable: true,
    get() {
      const engine = p2pml && p2pml.hlsjs && p2pml.hlsjs.Engine;
      if (engine) engine.isSupported = () => false;
      return p2pml;
    },
    set(value) {
      p2pml = value;
    },
  });
}

// Thêm CSS càng sớm càng tốt: chưa có <head> thì gắn vào <html>, chưa có cả <html> thì đợi.
function addStyle(css) {
  const add = () => {
    const style = document.createElement('style');
    style.textContent = css;
    (document.head || document.documentElement).appendChild(style);
  };
  if (document.documentElement) add();
  else document.addEventListener('DOMContentLoaded', add);
}
