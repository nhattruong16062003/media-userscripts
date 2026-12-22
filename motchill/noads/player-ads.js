// Quảng cáo nằm trong trình phát: TVC trước phim, VAST của JW và player Motchill tự host.

// Khung trung gian phát một video quảng cáo rồi mới mở phim. Kết thúc quảng cáo bằng
// chính sự kiện `ended` của nó để trang tự mở phim như bình thường.
const AD_RELAYS = [
  {
    // DooPlay: motchillkd.online/wp-content/ADS/embed-tvc.html?embed=… (trước 2026-12-22: /tvc-embed.html).
    path: /\/(?:tvc-embed|embed-tvc)\.html$/i,
    ad: '#tvc-container > video#tvc-video[src*="/wp-content/ADS/"]',
    movie: '#movie-container > iframe#movie-frame',
    isTrusted(sites) {
      const embed = sites.url(new URLSearchParams(location.search).get('embed'));
      return !!embed && (sites.embedHosts.has(embed.hostname) || sites.isMotchill(embed.hostname));
    },
  },
  {
    // motchillhd.io: api.phimhay.lat/player.
    path: /^\/player\/?$/,
    ad: '#tvc-embed > video#tvc-video',
    movie: 'iframe#embed-frame',
    isTrusted: () => location.hostname === 'api.phimhay.lat',
  },
];

function skipRelayAd(sites) {
  const relay = AD_RELAYS.find(({ path, isTrusted }) => path.test(location.pathname) && isTrusted(sites));
  if (!relay) return;
  const finished = new WeakSet();
  const skip = () => {
    const ad = document.querySelector(relay.ad);
    if (!ad || finished.has(ad) || !document.querySelector(relay.movie)) return;
    finished.add(ad);
    const silence = () => {
      ad.muted = true;
      ad.pause();
    };
    silence();
    ad.addEventListener('play', silence);
    ad.dispatchEvent(new Event('ended'));
  };
  // Trang gắn xử lý `ended` khi DOM xong; quảng cáo có thể được tạo sau đó.
  const watch = () => {
    skip();
    new MutationObserver(skip).observe(document.documentElement, { childList: true, subtree: true });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch, { once: true });
  else watch();
}

export function blockKnownEmbedAds(sites, { addStyle, blockVideoAds }) {
  if (blockVideoAds) skipRelayAd(sites);
  // Player source đã đọc 2026-11-13: https://a.motchill68.tv/embed/4/274183.
  // Nhận diện bằng route + schema __EMBED_DATA__ + API pathname, không domain.
  // Player bỏ riêng ads IIFE nếu endpoint rỗng; video/token/availability vẫn nguyên.
  // Không đặt types=[]: source coi mảng rỗng là cho phép MỌI loại quảng cáo.
  const match = location.pathname.match(/^\/embed\/(\d+)\/(\d+)\/?$/);
  if (!match) return;
  const descriptor = Object.getOwnPropertyDescriptor(window, '__EMBED_DATA__');
  if (descriptor && (!descriptor.configurable || descriptor.get || descriptor.set)) return;
  function sanitize(value) {
    const endpoint = sites.url(value?.ads?.endpoint);
    if (
      !value ||
      Number(value.siteId) !== Number(match[1]) ||
      Number(value.videoSourceId) !== Number(match[2]) ||
      typeof value.embedToken !== 'string' ||
      !value.embedToken ||
      !value.availability ||
      !Array.isArray(value.ads?.types) ||
      endpoint?.pathname !== '/api/v1/public/normal-ads'
    )
      return value;
    // Giữ cùng object để website và các script khác dùng đúng movie metadata.
    try {
      if (blockVideoAds || !value.ads.types.includes('tvc_mp4')) value.ads.endpoint = '';
      else value.ads.types = ['tvc_mp4']; // Tuỳ chọn cho phép video ad, vẫn bỏ poster/popup/click redirect.
    } catch (e) {
      return value;
    }
    // Chỉ các ID source đã xác minh. Không ẩn video chính, play/next overlay
    // hoặc TVC đang phát (ẩn riêng TVC có thể để phim mắc ở trạng thái pause).
    addStyle('#ad-poster,#ad-pause,#ad-overlay,#ad-watermark,#ad-textlink { display: none !important; }');
    return value;
  }
  let data = sanitize(descriptor?.value);
  Object.defineProperty(window, '__EMBED_DATA__', {
    configurable: true,
    enumerable: descriptor?.enumerable ?? true,
    get() {
      return data;
    },
    set(value) {
      data = sanitize(value);
    },
  });
}

// Trang gán thư viện JW Player sau khi script chạy: bỏ VAST trước mỗi setup.
export function disableVideoAds() {
  const wrappedApis = new WeakSet();
  function wrap(fn) {
    if (typeof fn !== 'function') return fn;
    return new Proxy(fn, {
      apply(target, thisArg, args) {
        const api = Reflect.apply(target, thisArg, args);
        if (api && typeof api.setup === 'function' && !wrappedApis.has(api)) {
          const setup = api.setup;
          api.setup = function (config, ...rest) {
            if (config) delete config.advertising;
            return setup.call(this, config, ...rest);
          };
          wrappedApis.add(api);
        }
        return api;
      },
    });
  }

  let jw = wrap(window.jwplayer);
  Object.defineProperty(window, 'jwplayer', {
    configurable: true,
    get() {
      return jw;
    },
    set(value) {
      jw = wrap(value);
    },
  });
}
