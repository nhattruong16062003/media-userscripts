// ==UserScript==
// @name         Motchill - lịch sử xem
// @namespace    motchill-history
// @version      6.0.32
// @author       zic
// @homepageURL  https://github.com/nhattruong16062003/media-userscripts/tree/main/motchill
// @updateURL    https://raw.githubusercontent.com/nhattruong16062003/media-userscripts/refs/heads/main/motchill/history/motchill-history.user.js
// @downloadURL  https://raw.githubusercontent.com/nhattruong16062003/media-userscripts/refs/heads/main/motchill/history/motchill-history.user.js
// @description  Nhớ chỗ đang xem của từng phim trên Motchill (mọi tên miền): mở lại là tự tua về chỗ cũ, trang chủ có hàng "Đang xem dở".
// @match        https://motchillsa.com/*
// @match        https://motchilltu.com/*
// @match        https://fcloud.live/cinema/*
// @match        https://player.phimapi.com/player/*
// @match        https://maztoycdn.xyz/watch/*
// @match        https://player.cbplay.cc/embed/*
// @match        https://player.cloudbeta.win/embed/*
// @match        https://cdn.loadvid.com/videos/play/*
// @match        https://embed13.streamc.xyz/*
// @match        https://embed.streamc.xyz/embed.php*
// @match        https://embed1.streamc.xyz/embed.php*
// @match        https://embed12.streamc.xyz/embed.php*
// @match        https://embed2.streamc.xyz/embed.php*
// @match        https://embed11.streamc.xyz/embed.php*
// @match        https://embed10.streamc.xyz/embed.php*
// @match        https://embed14.streamc.xyz/embed.php*
// @match        https://embed15.streamc.xyz/embed.php*
// @match        https://embed18.streamc.xyz/embed.php*
// @match        https://v2.streamvsmov.com/video/*
// @match        https://v3.streamvsmov.com/video/*
// @match        https://v4.streamvsmov.com/video/*
// @match        https://v6.streamvsmov.com/video/*
// @match        https://v8.streamvsmov.com/video/*
// @match        https://v9.streamvsmov.com/video/*
// @match        https://v10.streamvsmov.com/video/*
// @match        https://v11.streamvsmov.com/video/*
// @match        https://v12.streamvsmov.com/video/*
// @match        https://v13.streamvsmov.com/video/*
// @match        https://v14.streamvsmov.com/video/*
// @match        https://v15.streamvsmov.com/video/*
// @include      /^https?:\/\/[^\/?#]*motchill[^\/?#]*\//
// @match        https://api.clubc.live/embed/*
// @run-at       document-start
// @grant        GM.getValue
// @grant        GM.setValue
// @grant        GM.listValues
// ==/UserScript==

(() => {
  'use strict';

  var MediaSiteOwner = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // shared/bridge/ownership.js
  var ownership_exports = {};
  __export(ownership_exports, {
    runFamily: () => runFamily
  });
  function runFamily(win, { family, feature, isSiteURL, isFrameURL, isFrameOrigin = () => false }, start) {
    const tag = "media-userscripts-owner-v1";
    let active = false, disposed = false, timer = 0, blankTimer = 0, blankTicks = 0;
    const challenge = Array.from(win.crypto.getRandomValues(new Uint32Array(4)), (value) => value.toString(16).padStart(8, "0")).join("");
    const allowed = (value) => {
      try {
        return !!(isSiteURL(value) || isFrameURL(value));
      } catch {
        return false;
      }
    };
    const parentOrigin = () => {
      try {
        return win.document.referrer ? new URL(win.document.referrer).origin : null;
      } catch {
        return null;
      }
    };
    const ask = () => {
      if (!active && !disposed) win.parent.postMessage({ tag, type: "ready", family, feature, challenge }, parentOrigin() || "*");
    };
    const stopBlank = () => {
      if (blankTimer) {
        win.clearInterval(blankTimer);
        blankTimer = 0;
      }
      win.removeEventListener("DOMContentLoaded", checkLocation);
      win.removeEventListener("load", checkLocation);
    };
    const activate = () => {
      if (active || disposed) return;
      active = true;
      stopBlank();
      win.clearInterval(timer);
      for (const frame of win.document.querySelectorAll("iframe[src]")) if (allowed(frame.src)) frame.contentWindow?.postMessage({ tag, type: "probe", family, feature }, new URL(frame.src).origin);
      start();
    };
    const checkLocation = () => {
      if (active || disposed) return stopBlank();
      let detached = false;
      try {
        detached = !!(win.closed || win.frameElement && !win.frameElement.isConnected);
      } catch {
      }
      if (detached) return dispose();
      const href = win.location.href;
      if (href === "about:blank") {
        if (++blankTicks >= 200) dispose();
        return;
      }
      stopBlank();
      if (isSiteURL(href)) activate();
      else if (win.parent !== win && isFrameURL(href) && !timer) {
        timer = win.setInterval(ask, 1e3);
        ask();
      }
    };
    const receive = (event) => {
      const data = event.data;
      if (disposed || data?.tag !== tag || data.family !== family || data.feature !== feature) return;
      const expectedParent = parentOrigin();
      const fromParent = win.parent !== win && event.source === win.parent && (isSiteURL(event.origin) || isFrameOrigin(event.origin)) && (!expectedParent || expectedParent === event.origin);
      const frameReady = isFrameURL(win.location.href);
      if (data.type === "probe" && !active && fromParent && frameReady) {
        ask();
        return;
      }
      if (typeof data.challenge !== "string" || !/^[a-f0-9]{32}$/.test(data.challenge)) return;
      if (data.type === "ready" && active) {
        const frame = [...win.document.querySelectorAll("iframe[src]")].find((node) => node.isConnected && node.contentWindow === event.source);
        if (!frame || !allowed(frame.src)) return;
        let origin;
        try {
          origin = new URL(frame.src).origin;
        } catch {
          return;
        }
        if (event.origin !== origin) return;
        frame.contentWindow.postMessage({ tag, type: "owner", family, feature, challenge: data.challenge }, origin);
        return;
      }
      if (data.type === "owner" && !active && data.challenge === challenge && fromParent && frameReady) activate();
    };
    win.addEventListener("message", receive);
    if (isSiteURL(win.location.href)) activate();
    else if (win.parent !== win && isFrameURL(win.location.href)) {
      timer = win.setInterval(ask, 1e3);
      ask();
    } else if (win.parent !== win && win.location.href === "about:blank") {
      win.addEventListener("DOMContentLoaded", checkLocation);
      win.addEventListener("load", checkLocation);
      blankTimer = win.setInterval(checkLocation, 50);
    }
    const dispose = () => {
      disposed = true;
      stopBlank();
      win.clearInterval(timer);
      win.removeEventListener("message", receive);
      win.removeEventListener("pagehide", hide);
    };
    const hide = (event) => {
      if (event.persisted) return;
      if (!active && blankTimer && win.location.href === "about:blank") {
        queueMicrotask(checkLocation);
        return;
      }
      dispose();
    };
    win.addEventListener("pagehide", hide);
    return { get active() {
      return active;
    }, dispose };
  }
  return __toCommonJS(ownership_exports);
})();
// BEGIN MOTCHILL SITES (generated)
// ---- lib/sites.js ----
// Site permissions and source-contract dispatcher. Root scripts/build.mjs embeds this in four Motchill userscripts.
// Không sửa các bản sao giữa BEGIN/END MOTCHILL SITES trong file cài đặt.
function createMotchillSites() {
  const families = Object.freeze({
    CLASSIC: 'ophim-classic', OPHIM: 'ophim', NEXT: 'nextjs', NEXT_REVIVE: 'next-revive',
    APIPHIM: 'apiphim', DOO: 'dooplay', MYUI: 'myui', CHIBIFLIX: 'chibiflix', WRAPPER: 'iframe-wrapper', UNKNOWN: 'unknown',
  });
  // Phạm vi player iframe đã khảo sát, KHÔNG phải bảng domain -> version.
  // Website đổi domain vẫn được detect() bằng DOM/asset; host player mới cần xác minh.
  // VIP3 live evidence: motchillcu.mx → https://v8.streamvsmov.com/video/dab93816-bb48-4c62-891a-ad946b509ae5 (JWPlayer, 2026-11-13).
  // motchillf.im sv-1/sv-2 (2026-11-13) declares the exact NC embed.php hosts
  // below; NC currently returns a Cloudflare challenge. VSM v9 was HTTP200,
  // with the same JW player/origin.js schema as the verified v8 player.
  // Tập 35 sv-1 do người dùng cung cấp (2026-11-14) khai báo embed11.
  // motchillv.online sv-2 (2026-11-21): player.cloudbeta.win/embed/... (JW 8.38.8).
  // motchillfv.help (2026-11-21): embed10/15/18.streamc.xyz/embed.php (Stream Panel R25 JW 8.51.3).
  // motchillkd.online / motchillkd.net / motchillv.online / motchillfv.help (2026-11-22):
  // live HTTP 200 verified shards: embed14.streamc.xyz (Stream Panel R25 JW)
  // and v2/v3/v4/v6/v10/v11/v12/v14/v15.streamvsmov.com/video/* (JW + origin.js).
  // Quyền origin riêng; không coi hostname là bằng chứng về engine bên trong.
  const embedHosts = new Set(['api.clubc.live', 'fcloud.live', 'player.phimapi.com', 'maztoycdn.xyz', 'player.cbplay.cc', 'player.cloudbeta.win', 'cdn.loadvid.com', 'embed.streamc.xyz', 'embed13.streamc.xyz', 'embed1.streamc.xyz', 'embed12.streamc.xyz', 'embed2.streamc.xyz', 'embed11.streamc.xyz', 'embed10.streamc.xyz', 'embed14.streamc.xyz', 'embed15.streamc.xyz', 'embed18.streamc.xyz', 'v2.streamvsmov.com', 'v3.streamvsmov.com', 'v4.streamvsmov.com', 'v6.streamvsmov.com', 'v8.streamvsmov.com', 'v9.streamvsmov.com', 'v10.streamvsmov.com', 'v11.streamvsmov.com', 'v12.streamvsmov.com', 'v13.streamvsmov.com', 'v14.streamvsmov.com', 'v15.streamvsmov.com']);
  const ROLE_ATTR = 'data-mc-role';
  const ROLES = Object.freeze({ CURRENT: 'current', PREPARED: 'prepared' });
  // Giới hạn website/iframe được trao đổi dữ liệu; không dùng để chọn family.
  const isMotchill = (host) => /(^|\.)[^.]*motchill[^.]*\./i.test(host);
  const text = (node) => node ? node.textContent.trim() : '';
  const normalize = (value) => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const translationKey = (value) => {
    const languages = [...new Set((normalize(value).match(/thuyet-minh|long-tieng|vietsub|phu-de/g) || []).map(key=>key==='phu-de'?'vietsub':key))];
    return languages.length === 1 ? languages[0] : '';
  };
  const cleanOriginal = (value) => String(value || '').replace(/\s+/g, ' ').replace(/\s*\(\s*(?:19|20)\d{2}\s*\)\s*$/, '').trim();
  const extractTitleYear = (...values) => {
    for (const v of values) {
      const m = String(v || '').match(/\(\s*(19\d{2}|20\d{2})\s*\)/);
      if (m) return m[1];
    }
    return '';
  };
  const extractSeason = (...values) => {
    const joined = normalize(values.filter(Boolean).join(' '));
    return joined.match(/(?:^|-)(?:phan|season|part)-(\d{1,3})(?:-|$)/)?.[1] || '';
  };
  const safeDecode = (value) => { try { return decodeURIComponent(value); } catch (_) { return value; } };
  function isPrepared(el) {
    if (!el) return false;
    if (el.state?.prepared || el.state?.role === ROLES.PREPARED) return true;
    const node = el.frame || el;
    return !!(typeof node.closest === 'function' && node.closest(`[${ROLE_ATTR}="${ROLES.PREPARED}"]`));
  }
  function url(value, base = location.href) {
    if (value == null || String(value).trim() === '') return null;
    try { const result = new URL(value, base); return /^https?:$/.test(result.protocol) ? result : null; }
    catch (e) { return null; }
  }
  let authorizedParentOrigin = '';
  const trustedParent = (value) => {
    const parsed = url(value);
    return parsed && !parsed.username && !parsed.password
      && (isMotchill(parsed.hostname) || embedHosts.has(parsed.hostname)) ? parsed.origin : '';
  };
  // Live NEXT chain: fcloud.live/cinema/... -> player.phimapi.com/player/...
  // sets referrerpolicy="no-referrer". Only these observed player routes may
  // wait for parent authorization; a top-level external player stays disabled.
  function knownEmbedPage(value = location.href) {
    const parsed = url(value);
    if (!parsed || parsed.username || parsed.password) return false;
    const paths = {
      'fcloud.live': /^\/cinema\//, 'player.phimapi.com': /^\/player\/?$/,
      'maztoycdn.xyz': /^\/watch\//, 'player.cbplay.cc': /^\/embed\//, 'player.cloudbeta.win': /^\/embed\//,
      'cdn.loadvid.com': /^\/videos\/play\//, 'embed13.streamc.xyz': /^\/.+/,
      'embed.streamc.xyz': /^\/embed\.php$/, 'embed1.streamc.xyz': /^\/embed\.php$/, 'embed12.streamc.xyz': /^\/embed\.php$/, 'embed2.streamc.xyz': /^\/embed\.php$/,
      'embed11.streamc.xyz': /^\/embed\.php$/, 'embed10.streamc.xyz': /^\/embed\.php$/, 'embed14.streamc.xyz': /^\/embed\.php$/, 'embed15.streamc.xyz': /^\/embed\.php$/, 'embed18.streamc.xyz': /^\/embed\.php$/,
      'v2.streamvsmov.com': /^\/video\//, 'v3.streamvsmov.com': /^\/video\//, 'v4.streamvsmov.com': /^\/video\//, 'v6.streamvsmov.com': /^\/video\//,
      'v8.streamvsmov.com': /^\/video\//, 'v9.streamvsmov.com': /^\/video\//, 'v10.streamvsmov.com': /^\/video\//, 'v11.streamvsmov.com': /^\/video\//,
      'v12.streamvsmov.com': /^\/video\//, 'v13.streamvsmov.com': /^\/video\//, 'v14.streamvsmov.com': /^\/video\//, 'v15.streamvsmov.com': /^\/video\//,
      'api.clubc.live': /^\/embed\/[1-9]\d*\/?$/,
    };
    return !!paths[parsed.hostname]?.test(parsed.pathname);
  }
  function mediaSourceMatches(actual, expected) {
    const source = url(actual), target = url(expected);
    if (!source || !target || source.username || source.password || target.username || target.password) return false;
    if (source.href === target.href) return true;
    // Signed first-party Motchill embeds (e.g. a.motchill.rip/embed/4/239784?ts=...&sig=...)
    // rotate their HMAC timestamp query; identity is origin + /embed/<sv>/<id>.
    if (source.origin === target.origin && source.pathname === target.pathname
      && isMotchill(source.hostname) && /^\/embed\/\d+\/\d+\/?$/.test(source.pathname)) return true;
    // Captured fcloud -> phimapi wrapper declares the exact m3u8 in one `url`
    // parameter while JW exposes a blob currentSrc. No generic query decoding,
    // substring checks, repeated params or unrelated player hosts are evidence.
    if (source.origin !== 'https://player.phimapi.com' || !/^\/player\/?$/.test(source.pathname)
      || source.searchParams.getAll('url').length !== 1) return false;
    const declared = url(source.searchParams.get('url'));
    return !!declared && !declared.username && !declared.password && declared.href === target.href;
  }
  function parentOrigin() { return authorizedParentOrigin || trustedParent(document.referrer); }
  function allowedContext() {
    if (isMotchill(location.hostname)) return true;
    return window.top !== window && embedHosts.has(location.hostname) && !!parentOrigin();
  }
  function runWhenAllowed(start) {
    const tag = 'motchill-context-v1';
    let started = false, pending = '', retry = null;
    const begin = () => {
      if (started) return;
      started = true; clearInterval(retry); pending = '';
      start();
    };
    // This responder is dormant until this very document has been authorized.
    // An arbitrary window or a changed/non-player iframe cannot authorize a child.
    window.addEventListener('message', (event) => {
      const data = event.data;
      if (!data || data.tag !== tag || typeof data.token !== 'string' || !/^[a-f0-9-]{16,100}$/.test(data.token)) return;
      if (data.type === 'ready' && allowedContext()) {
        const frame = [...document.querySelectorAll('iframe[src]')].find((node) => node.contentWindow === event.source);
        const target = frame && url(frame.getAttribute('src'));
        if (!frame?.isConnected || !target || !knownEmbedPage(target.href) || target.origin !== event.origin) return;
        frame.contentWindow.postMessage({ tag, type: 'hello', token: data.token }, target.origin);
      } else if (data.type === 'hello' && !started && pending && data.token === pending
        && window.top !== window && event.source === window.parent && !document.referrer
        && knownEmbedPage() && trustedParent(event.origin)) {
        authorizedParentOrigin = event.origin;
        begin();
      }
    });
    if (allowedContext()) { begin(); return; }
    if (window.top === window || document.referrer || !knownEmbedPage()) return;
    pending = Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => n.toString(16)).join('-');
    const ask = () => window.parent.postMessage({ tag, type: 'ready', token: pending }, '*');
    retry = setInterval(ask, 1000); ask();
  }
  function detect(doc = document, pageUrl = location.href) {
    const path = url(pageUrl)?.pathname || '';
    // Chỉ đọc pathname của asset: host có thể đổi hoặc chuyển sang CDN.
    // Host/query chứa tên framework không phải bằng chứng source.
    const sources = [...doc.querySelectorAll('script[src],link[href]')]
      .map((el) => url(el.getAttribute('src') || el.getAttribute('href'), pageUrl)?.pathname || '').join('\n');
    const episodeLinks = [...doc.querySelectorAll('.list-episode a[href]')]
      .map((el) => url(el.getAttribute('href'), pageUrl)?.pathname || '');
    // Dẫn chứng live 2026-11-12: https://motchill.garden/intro/quan-an-dem-nhung-cau-chuyen-o-tokyo-phan-3/
    if (/\/plugins\/apiphim\/|\/themes\/xemphim\//.test(sources) || doc.querySelector('.apx-site-header')) return families.APIPHIM;
    // Dẫn chứng live: https://motchillkd.net/phim-le/allen/ (theme motchill2, DooPlay).
    // https://motchillsc.mom/ + /phim-bo/… + /tap-phim/…-tap-1 (2026-11-21): the same DooPlay 2.5
    // under a renamed theme folder. Theme folder names are deployment choices; the
    // contract is DooPlay's own enqueue handle on its own asset path (pathname only).
    const dooAsset = [...doc.querySelectorAll('link#dooplay-css[href],script#dt_main_ajax-js[src]')].some((el) => {
      const asset = url(el.getAttribute('href') || el.getAttribute('src'), pageUrl)?.pathname || '';
      return el.id === 'dooplay-css' ? /\/themes\/[^/]+\/assets\/css\/front\.style\.min\.css$/.test(asset)
        : /\/themes\/[^/]+\/assets\/js\/front\.ajax\.min\.js$/.test(asset);
    });
    if (/\/themes\/motchill2\//.test(sources) || dooAsset || doc.querySelector('.dooplay_player,#dooplay_player_response')) return families.DOO;
    // Dẫn chứng live: https://motchillv.fun/phim/thuong-cong-chua/tap-1 (Yii + MyUI).
    if (/\/themes\/motchill\/.*yii\.js/.test(sources) || doc.querySelector('.myui-header__top')) return families.MYUI;
    // Dẫn chứng live 2026-11-21: https://motchillfv.help/ + /phim/100-ngay-lua-doi/ + /xem-phim/100-ngay-lua-doi-tap-1/?sv=vietsub-1 (theme chibiflix).
    if (/\/themes\/chibiflix\//.test(sources) || doc.body?.classList.contains('wp-theme-chibiflix')) return families.CHIBIFLIX;
    // Dẫn chứng live: https://motchille.com.mx/phim/thuong-cong-chua-1792794601/k-tap-01
    // Domain cũ trong README: https://motchilln.fm/, https://motchillt.app/ (hiện lỗi DNS).
    const nextRuntime = /\/_next\//.test(sources) || !!doc.querySelector('#__NEXT_DATA__');
    // https://motchill68.tv/ + /xem-phim/thuong-cong-chua?tap=1 (2026-11-13).
    // Durable application shell; the same framework has a different episode schema/route.
    if (nextRuntime && doc.querySelector('#site-root.site-with-catfish')) return families.NEXT_REVIVE;
    // Next.js dùng cho nhiều website. Kết hợp runtime với nhận dạng ứng dụng,
    // layout phim hoặc schema RSC mà adapter thực sự đọc; không dùng domain.
    const nextApp = [...doc.querySelectorAll('meta[name="application-name"],meta[property="og:site_name"]')]
      .some((el) => /^motchill/i.test(normalize(el.getAttribute('content'))));
    const nextLayout = doc.querySelector('main#main-content') && [...doc.querySelectorAll('a[href]')]
      .some((el) => /^\/phim\/[^/]+(?:\/[^/]+)?\/?$/.test(url(el.getAttribute('href'), pageUrl)?.pathname || ''));
    if (nextRuntime && (nextApp || nextLayout || nextData(doc, pageUrl)
      .some((data) => data.movie?.slug && (Array.isArray(data.episodeVariants) || Array.isArray(data.serverEpisodes))))) return families.NEXT;
    // Dẫn chứng lưu trong source/README: https://motchillsa.com/xem-phim/thuong-cong-chua/tap-01-sv-0/
    // Domain đã ngừng DNS khi khảo sát 2026-11-12; giữ adapter hồi quy, không ghi là test live.
    if (/^\/xem-phim\/[^/]+\/[^/]+\/?$/.test(path)
      && episodeLinks.some((entry) => /^\/xem-phim\/[^/]+\/[^/]+\/?$/.test(entry))) return families.CLASSIC;
    // Dẫn chứng live: https://motchillcu.mx/phim/thuong-cong-chua/tap-1-sv-0
    // Cùng source: https://motchillt.si/, https://motchillr.biz/, https://motchillnn.com/ (MotchillTV).
    if (/\/themes\/ophim-theme-motchill[^/]*\//.test(sources)
      || (/\/themes\/motchill\//.test(sources) && (doc.querySelector('.streaming-server,#player-video,.list-episode,.list-films') || episodeLinks.some((entry) => /^\/[^/]+\/tap-[^/]+\/?$/i.test(entry))))
      || (doc.querySelector('.tip-change-server,.server-episode-block,.phoneContent')
        && episodeLinks.some((entry) => /^\/(?:phim\/)?[^/]+\/[^/]+\/?$/.test(entry)))) return families.OPHIM;
    // Wrapper là kiểu nhúng, không phải một framework. Chỉ nhận iframe trang Motchill,
    // không coi iframe quảng cáo/YouTube/trình phát m3u8 là bản web gốc.
    if ([...doc.querySelectorAll('iframe[src]')].some((el) => {
      const target = url(el.getAttribute('src'), pageUrl);
      return target && isMotchill(target.hostname) && /\/(?:xem-phim|phim|play)\//.test(target.pathname);
    })) return families.WRAPPER;
    return families.UNKNOWN;
  }
  function adapter(family, doc = document, pageUrl = location.href) {
    const resolved = family || detect(doc, pageUrl);
    switch (resolved) {
      // Mỗi case có URL dẫn chứng ở detector phía trên; thêm family mới tại đây.
      case families.CLASSIC: return ophimAdapter(resolved, doc, pageUrl); // motchillsa.com (source cũ)
      case families.OPHIM: return ophimAdapter(resolved, doc, pageUrl); // motchillcu.mx, motchillt.si
      case families.NEXT: return nextAdapter(doc, pageUrl); // motchille.com.mx
      case families.NEXT_REVIVE: return reviveAdapter(doc, pageUrl); // motchill68.tv; route/schema, never hostname
      case families.APIPHIM: return apiPhimAdapter(doc, pageUrl); // motchill.garden
      case families.DOO: return dooAdapter(doc, pageUrl); // motchillkd.net, motchillsc.mom
      case families.MYUI: return myuiAdapter(doc, pageUrl); // motchillv.fun
      case families.CHIBIFLIX: return chibiflixAdapter(doc, pageUrl); // motchillfv.help
      case families.WRAPPER: return baseAdapter(resolved, [{ selector: 'main', position: 'prepend' }, { selector: 'body', position: 'prepend' }], '', doc, pageUrl); // iframe Motchill được xác minh
      default: return baseAdapter(families.UNKNOWN, [{ selector: 'main', position: 'prepend' }, { selector: 'body', position: 'prepend' }], '', doc, pageUrl); // Không đoán source chưa biết
    }
  }
  function baseAdapter(id, homeSteps, episodes, doc = document, pageUrl = location.href) {
    const home = homeSteps.map((s) => s.selector).join(',');
    return { id, home, homeSteps, episodes, gestures: false, seamlessNext: false,
      read: (d = doc, u = pageUrl) => readPage(id, episodes, d, u),
      detail: (d = doc, u = pageUrl) => readDetail(id, episodes, d, u),
      catalog: (d = doc, u = pageUrl) => readCatalog(id, d, u),
      video: (d = doc) => findVideo(d),
      frames: (d = doc, u = pageUrl) => playerFrames(d, u),
    };
  }
/* adapter:ophim.js */
  function ophimAdapter(id, doc, pageUrl) {
    return { ...baseAdapter(id, [
      { selector: '.list-films', position: 'before' },
      { selector: '.film-moi', position: 'before' },
      { selector: '#content', position: 'prepend' },
      { selector: 'main', position: 'prepend' },
      { selector: 'body', position: 'prepend' },
    ], '.list-episode a[href]', doc, pageUrl),
      gestures: true, seamlessNext: id === families.CLASSIC,
    };
  }


/* adapter:nextjs.js */
  function nextAdapter(doc, pageUrl) {
    // Khảo sát next-home-current.html: header fixed top-0 z-50; nội dung nằm trong main#main-content > div.pt-11 > .container.
    return baseAdapter(families.NEXT, [
      { selector: 'main#main-content > div > .container', position: 'prepend' },
      { selector: 'main#main-content > div[class*="pt-"]', position: 'prepend' },
      { selector: 'main#main-content', position: 'prepend' },
      { selector: 'main', position: 'prepend' },
      { selector: 'body', position: 'prepend' },
    ], 'a[href*="/phim/"]', doc, pageUrl);
  }
  // React Flight framing, data only (never evaluated): `<hexId>:<tag><payload>`.
  // Text (T) and binary tags carry `<hexByteLength>,` and exactly that many
  // UTF-8 BYTES with no trailing newline; every other row ends at '\n'. Live
  // motchill68.tv: `22:T789,<JSON-LD with Vietnamese>9:[...episodes]`. String
  // indices are UTF-16 units, so framing is done on bytes, never on split('\n').
  const FLIGHT_LENGTH_TAGS = new Set([84, 65, 79, 111, 85, 83, 115, 76, 108, 71, 103, 77, 109, 86]);
  function utf8Encode(value, out) {
    for (let i = 0; i < value.length; i++) {
      let c = value.charCodeAt(i);
      if (c >= 0xd800 && c < 0xdc00 && i + 1 < value.length) {
        const low = value.charCodeAt(i + 1);
        if (low >= 0xdc00 && low < 0xe000) { c = 0x10000 + ((c - 0xd800) << 10) + (low - 0xdc00); i++; }
      }
      if (c >= 0xd800 && c < 0xe000) c = 0xfffd; // lone surrogate, as TextEncoder
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xc0 | c >> 6, 0x80 | c & 63);
      else if (c < 0x10000) out.push(0xe0 | c >> 12, 0x80 | c >> 6 & 63, 0x80 | c & 63);
      else out.push(0xf0 | c >> 18, 0x80 | c >> 12 & 63, 0x80 | c >> 6 & 63, 0x80 | c & 63);
    }
  }
  function utf8Decode(bytes, start, end) {
    const cont = (i) => i < end && (bytes[i] & 0xc0) === 0x80;
    let out = '', codes = [];
    for (let i = start; i < end;) {
      const b = bytes[i];
      let c = 0xfffd, size = 1;
      if (b < 0x80) c = b;
      else if (b >= 0xc2 && b < 0xe0 && cont(i + 1)) { c = (b & 31) << 6 | bytes[i + 1] & 63; size = 2; }
      else if (b >= 0xe0 && b < 0xf0 && cont(i + 1) && cont(i + 2)) {
        c = (b & 15) << 12 | (bytes[i + 1] & 63) << 6 | bytes[i + 2] & 63; size = 3;
        if (c < 0x800 || c >= 0xd800 && c < 0xe000) c = 0xfffd;
      } else if (b >= 0xf0 && b < 0xf5 && cont(i + 1) && cont(i + 2) && cont(i + 3)) {
        c = (b & 7) << 18 | (bytes[i + 1] & 63) << 12 | (bytes[i + 2] & 63) << 6 | bytes[i + 3] & 63; size = 4;
        if (c < 0x10000 || c > 0x10ffff) c = 0xfffd;
      }
      codes.push(c); i += size;
      if (codes.length >= 4096) { out += String.fromCodePoint(...codes); codes = []; }
    }
    return out + String.fromCodePoint(...codes);
  }
  function flightRows(bytes) {
    const rows = new Map(), n = bytes.length;
    const hex = (b) => b >= 48 && b <= 57 || b >= 97 && b <= 102 || b >= 65 && b <= 70;
    const lineEnd = (from) => { let i = from; while (i < n && bytes[i] !== 10) i++; return i; };
    let pos = 0;
    while (pos < n) {
      let colon = pos;
      while (colon < n && colon - pos < 16 && hex(bytes[colon])) colon++;
      if (colon === pos || bytes[colon] !== 58) { pos = lineEnd(pos) + 1; continue; }
      const id = String.fromCharCode(...bytes.slice(pos, colon)), tag = bytes[colon + 1];
      if (FLIGHT_LENGTH_TAGS.has(tag)) {
        let cursor = colon + 2, length = 0;
        while (cursor < n && cursor - colon - 2 < 8 && hex(bytes[cursor])) length = length * 16 + parseInt(String.fromCharCode(bytes[cursor++]), 16);
        // Malformed header: resynchronise at the next newline like the old reader.
        if (cursor === colon + 2 || bytes[cursor] !== 44) { pos = lineEnd(colon) + 1; continue; }
        const start = cursor + 1, end = start + length;
        // Incomplete record: the remaining bytes are its payload, never new rows.
        if (end > n) break;
        if (tag === 84) rows.set(id, utf8Decode(bytes, start, end));
        pos = end; continue;
      }
      const end = lineEnd(colon + 1);
      try { rows.set(id, JSON.parse(utf8Decode(bytes, colon + 1, end))); } catch { /* tagged/non-JSON Flight record */ }
      pos = end + 1;
    }
    return rows;
  }
  function nextData(doc = document, pageUrl = location.href) {
    const scripts = [...doc.querySelectorAll('script')].filter((s) => s.textContent.trim().startsWith('self.__next_f.push('));
    const parsedPage = url(pageUrl);
    const path = parsedPage ? parsedPage.pathname + parsedPage.search : '';
    const cacheKey = path + ':' + scripts.length + ':' + (scripts.at(-1)?.textContent.length || 0);
    const cached = flightCache.get(doc);
    if (cached?.key === cacheKey) return cached.pages;
    const pages = [], bytes = [];
    for (const script of scripts) {
      try {
        const arg = script.textContent.trim().slice('self.__next_f.push('.length).replace(/\);?\s*$/, '');
        const entry = JSON.parse(arg);
        // Next.js inline RSC: [1,text] and [3,base64 bytes] are parts of ONE byte
        // stream; [0] bootstrap and [2] form state are not Flight rows.
        if (!Array.isArray(entry) || typeof entry[1] !== 'string') continue;
        if (entry[0] === 1) utf8Encode(entry[1], bytes);
        else if (entry[0] === 3) { const binary = atob(entry[1]); for (let i = 0; i < binary.length; i++) bytes.push(binary.charCodeAt(i)); }
      } catch (e) { /* script khác */ }
    }
    const rows = flightRows(bytes);
    // Flight references are data paths, never JavaScript. Resolve only existing
    // own properties, with cycle/depth and work bounds for malformed streams.
    let budget=100000;
    const resolve=(value,depth=0,chain=new Set())=>{
      if(depth>60 || --budget<0)return null;
      if(typeof value==='string' && /^\$[a-f\d]+(?::[^:]+)*$/i.test(value)){
        if(chain.has(value))return null;
        const [id,...path]=value.slice(1).split(':');let target=rows.get(id);
        for(const key of path){
          if(key==='props' && Array.isArray(target) && target[0]==='$' && target.length===4){target=target[3];continue;}
          if(['__proto__','prototype','constructor'].includes(key) || target==null || !Object.hasOwn(target,key))return null;target=target[key];
        }
        if(target===undefined)return value;
        return resolve(target,depth+1,new Set([...chain,value]));
      }
      if(Array.isArray(value))return value.map(item=>resolve(item,depth+1,chain));
      if(value && typeof value==='object')return Object.fromEntries(Object.entries(value).map(([key,item])=>[key,resolve(item,depth+1,chain)]));
      return value;
    };
    for(const raw of rows.values()){
          try {
            const value = resolve(raw);
            const visit = (v, depth = 0) => {
              if (!v || typeof v !== 'object' || depth > 40) return;
              if (v.movie && typeof v.movie === 'object' && v.movie.slug
                || typeof v.movieSlug === 'string' && Array.isArray(v.episodes)
                || typeof v.slug === 'string' && (Array.isArray(v.episodes) || v.initialDigits != null && v.name)) pages.push(v);
              Object.values(v).forEach((x) => visit(x, depth + 1));
            };
            visit(value);
          } catch (e) { /* chunk text hoặc tham chiếu RSC */ }
    }
    flightCache.set(doc, { key: cacheKey, pages });
    return pages;
  }
  function nextProviderState(doc=document,pageUrl=doc.URL || location.href){
    const parsed=route(pageUrl,families.NEXT),data=parsed && nextData(doc,pageUrl).find(entry=>entry.movie?.slug===parsed.slug);
    if(!Array.isArray(data?.movie?.episodes) || !data.movie.episodes.length)return null;
    const frames=[...doc.querySelectorAll('.player-frame-stable iframe.player-frame-content')].filter(frame=>!isPrepared(frame));
    if(frames.length!==1)return null;
    const frame=frames[0],source=url(frame.getAttribute('src'),pageUrl);
    // A persistent engine can change resource without navigating its iframe.
    // The assignment is valid only for this exact document source AND route.
    const assignment=frame.dataset.mcProviderSource===source?.href && frame.dataset.mcProviderPath===parsed.path ? frame.dataset.mcProviderId:null;
    const id=assignment || source?.pathname.match(/^\/embed\/([1-9]\d*)\/?$/)?.[1];
    if(!id || !knownEmbedPage(source.href))return null;
    const matches=data.movie.episodes.filter(ep=>ep && String(ep.id)===id && ep.slug===parsed.episode && ep.type==='m3u8');
    if(matches.length!==1 || !translationKey(matches[0].server))return null;
    return {frame,data,episode:matches[0],source};
  }
  function nextProviderButtons(doc=document,pageUrl=doc.URL || location.href){
    const state=nextProviderState(doc,pageUrl);if(!state)return [];
    const labels=new Set(state.data.movie.episodes.filter(ep=>ep && ep.slug===state.episode.slug && ep.type==='m3u8').map(ep=>ep.server));
    return [...doc.querySelectorAll('button')].filter(node=>!node.closest('.mc-translations,[data-rp-ui]') && labels.has(node.dataset.mcNativeLabel || text(node)));
  }


/* adapter:next-revive.js */
  function reviveAdapter(doc, pageUrl) {
    return { ...baseAdapter(families.NEXT_REVIVE, [
      { selector: 'main#main-content .site-main-rails__center', position: 'prepend' },
      { selector: 'main#main-content', position: 'prepend' },
      { selector: 'main', position: 'prepend' },
    ], 'a[href*="/xem-phim/"]', doc, pageUrl),
    read: (d = doc, u = pageUrl) => readRevivePage(d, u),
    detail: (d = doc, u = pageUrl) => readReviveDetail(d, u) };
  }
  function reviveServerNodes(doc = document) {
    const mirror = doc.querySelector('[data-mc-server-container="next-revive"]');
    if (mirror) return [...mirror.querySelectorAll('[data-mc-server-key]')];
    const heading = [...doc.querySelectorAll('p')].find((node) => normalize(text(node)) === 'chon-server');
    return heading ? [...heading.parentElement.querySelectorAll(':scope > div > button')] : [];
  }
  function reviveData(doc = document, pageUrl = location.href) {
    const target = url(pageUrl);
    const match = target?.pathname.match(/^\/(?:phim|xem-phim)\/([^/]+)\/?$/);
    if (!match) return null;
    const slug = safeDecode(match[1]);
    const data = nextData(doc, pageUrl).filter((entry) => entry.slug === slug);
    const identity = data.find((entry) => entry.name && entry.initialDigits != null) || {};
    const episodes = data.find((entry) => Array.isArray(entry.episodes)) || {};
    return { ...identity, ...episodes, slug, episodes: (episodes.episodes || []).filter((ep) => ep && typeof ep.slug === 'string' && typeof ep.server === 'string' && url(ep.link, pageUrl)) };
  }
  function reviveNumber(ep) {
    // /xem-phim/su-thi-odyssey: initialDigits=1 and series=true even though
    // every actual entry is tap-full-* / label Full. Trust the entry schema.
    if (reviveFull(ep)) return 1;
    const label = normalize(ep?.label);
    return Number(label.match(/^(?:tap-)?0*(\d+)$/)?.[1] || normalize(ep?.slug).match(/^tap-0*(\d+)(?:-|$)/)?.[1]) || 0;
  }
  function reviveFull(ep) {
    return normalize(ep?.label) === 'full' || /^tap-full(?:-|$)/.test(normalize(ep?.slug));
  }
  function reviveSelected(node) {
    return node.getAttribute('aria-pressed') === 'true' || node.getAttribute('aria-selected') === 'true'
      || node.classList.contains('text-[#39FF89]') || node.classList.contains('shadow-[0_0_8px_0_rgba(108,254,0,1)]');
  }
  function reviveSameEmbed(a, b, base) {
    const ua = url(a, base), ub = url(b, base);
    if (!ua || !ub) return false;
    if (ua.href === ub.href) return true;
    return ua.origin === ub.origin && ua.pathname === ub.pathname && /^\/embed\/\d+\/\d+\/?$/.test(ua.pathname);
  }
  function reviveLanguage(doc, data, number, pageUrl) {
    const chosen = reviveServerNodes(doc).filter(reviveSelected);
    if (chosen.length === 1) return translationKey(text(chosen[0]));
    const frames = playerFrames(doc, pageUrl);
    const exact = data.episodes.filter((ep) => reviveNumber(ep) === number && frames.some((frame) => reviveSameEmbed(frame.getAttribute('src'), ep.link, pageUrl)));
    const matched = [...new Set(exact.map((ep) => translationKey(ep.server)).filter(Boolean))];
    if (matched.length === 1) return matched[0];
    // initialLane conflates Lồng Tiếng and Thuyết Minh in the observed source.
    const initial = data.episodes.filter((ep) => reviveNumber(ep) === number && ep.lane === data.initialLane);
    const initialLanguages = [...new Set(initial.map((ep) => translationKey(ep.server)).filter(Boolean))];
    return initialLanguages.length === 1 ? initialLanguages[0] : '';
  }
  function reviveMeta(doc, pageUrl, data) {
    const parsed = route(pageUrl, families.NEXT_REVIVE) || detailRoute(pageUrl, families.NEXT_REVIVE);
    if (!parsed) return null;
    const meta = extractMeta(families.NEXT_REVIVE, parsed.slug, doc, pageUrl);
    return { ...meta, slug: parsed.slug, film: filmSlug(parsed.slug), family: families.NEXT_REVIVE,
      title: data.name || data.movieTitle || meta.title,
      originalTitle: cleanOriginal(data.origin || meta.originalTitle),
      year: String(data.year || meta.year || extractTitleYear(text(doc.querySelector('h1')), doc.title) || ''),
      poster: data.posterSrc || meta.poster,
    };
  }
  function reviveEpisodeUrl(pageUrl, slug, number) {
    const target = new URL('/xem-phim/' + encodeURIComponent(slug), url(pageUrl).origin);
    target.searchParams.set('tap', String(number));
    return target.href;
  }
  function readRevivePage(doc = document, pageUrl = location.href) {
    const parsed = route(pageUrl, families.NEXT_REVIVE);
    if (!parsed) return null;
    const data = reviveData(doc, pageUrl);
    const meta = reviveMeta(doc, pageUrl, data);
    const number = Number(parsed.episode.slice(4));
    const language = reviveLanguage(doc, data, number, pageUrl);
    const current = data.episodes.find((ep) => reviveNumber(ep) === number && (!language || translationKey(ep.server) === language));
    const full = reviveFull(current);
    const next = !full && language && data.episodes.find((ep) => !reviveFull(ep) && reviveNumber(ep) === number + 1 && translationKey(ep.server) === language);
    // A query may update before new RSC hydration. Do not assign old playback
    // metadata to a new query while the initial props still name another episode.
    const initial = Number(data.initialDigits);
    const selectedEpisode = [...doc.querySelectorAll('a[aria-current="page"],button[aria-current="page"],a[href*="/xem-phim/"]')].find((el) => {
      const isSelected = el.getAttribute('aria-current') === 'page' || el.classList.contains('bg-[#C58560]');
      return isSelected && reviveNumber({ label: text(el) }) > 0;
    });
    const visibleNumber = selectedEpisode ? reviveNumber({ label: text(selectedEpisode) }) : initial;
    if (visibleNumber && visibleNumber !== number && !playerFrames(doc, pageUrl).some((frame) => data.episodes.some((ep) => reviveNumber(ep) === number && reviveSameEmbed(frame.getAttribute('src'), ep.link, pageUrl)))) return null;
    return { ...meta, ...parsed, episodeKey: full ? 'full' : 'ep:' + number, episode: current?.label || 'Tập ' + number, language,
      url: url(pageUrl).href, next: next ? { url: reviveEpisodeUrl(pageUrl, parsed.slug, number + 1),
        path: '/xem-phim/' + encodeURIComponent(parsed.slug) + '?tap=' + (number + 1), episode: next.label, episodeKey: 'ep:' + (number + 1), language } : null };
  }
  function readReviveDetail(doc = document, pageUrl = location.href) {
    const data = reviveData(doc, pageUrl);
    if (!data) return null;
    const meta = reviveMeta(doc, pageUrl, data);
    if (!meta) return null;
    const episodes = [];
    const seen = new Set();
    for (const entry of data.episodes) {
      const number = reviveNumber(entry), language = translationKey(entry.server), full = reviveFull(entry);
      const slot = number + '|' + language;
      if (!number || !language || seen.has(slot)) continue;
      seen.add(slot);
      const target = full ? new URL('/xem-phim/' + encodeURIComponent(data.slug), url(pageUrl).origin).href : reviveEpisodeUrl(pageUrl, data.slug, number);
      episodes.push({ url: target, path: new URL(target).pathname + new URL(target).search, episode: entry.label,
        episodeKey: full ? 'full' : 'ep:' + number, language });
    }
    if (!episodes.length) for (const link of doc.querySelectorAll('a[href*="/xem-phim/"]')) {
      const target = url(link.getAttribute('href'), pageUrl);
      const watch = target && route(target.href, families.NEXT_REVIVE);
      if (target?.origin !== url(pageUrl).origin || watch?.slug !== data.slug) continue;
      episodes.push({ url: target.href, path: watch.path, episode: watch.episode, episodeKey: episodeKey(watch.episode), language: '' });
      break;
    }
    return { ...meta, url: url(pageUrl).href, path: url(pageUrl).pathname, isWatch: !!route(pageUrl, families.NEXT_REVIVE), episodes };
  }


/* adapter:apiphim.js */
  function apiPhimAdapter(doc, pageUrl) {
    return baseAdapter(families.APIPHIM, [
      { selector: '.topmovie-wrapper', position: 'before' },
      { selector: '.apx-home-discovery', position: 'before' },
      { selector: '.home-sections-layout', position: 'before' },
      { selector: 'main', position: 'prepend' },
      { selector: '.apx-main', position: 'prepend' },
      { selector: 'body', position: 'prepend' },
    ], 'a[href*="/play/"]', doc, pageUrl);
  }


/* adapter:dooplay.js */
  function dooAdapter(doc, pageUrl) {
    return baseAdapter(families.DOO, [
      { selector: '#contenedor .module', position: 'before' },
      { selector: '#contenedor .content', position: 'prepend' },
      { selector: '#contenedor', position: 'prepend' },
      { selector: 'main', position: 'prepend' },
      { selector: 'body', position: 'prepend' },
    ], '.episodiotitle a[href],.episodios a[href],a[href*="/xem-phim/"],a[href*="/tap-phim/"],a[href*="/episodes/"]', doc, pageUrl);
  }


/* adapter:myui.js */
  function myuiAdapter(doc, pageUrl) {
    return baseAdapter(families.MYUI, [
      { selector: 'body > .container > .row', position: 'before' },
      { selector: 'body > .container', position: 'prepend' },
      { selector: '.myui-panel', position: 'before', exclude: 'header,.myui-sidebar' },
      { selector: 'main', position: 'prepend' },
      { selector: 'body', position: 'prepend' },
    ], '#servers-container .tab-pane.active a[href],.myui-content__list a[href]', doc, pageUrl);
  }


/* adapter:chibiflix.js */
  function chibiflixAdapter(doc, pageUrl) {
    // Live 2026-11-21: https://motchillfv.help/ + /phim/100-ngay-lua-doi/ + /xem-phim/100-ngay-lua-doi-tap-1/?sv=vietsub-1
    return baseAdapter(families.CHIBIFLIX, [
      { selector: '#wrapper .row-content', position: 'before' },
      { selector: '#wrapper .fluid-gap', position: 'prepend' },
      { selector: '#wrapper', position: 'prepend' },
      { selector: 'main', position: 'prepend' },
      { selector: 'body', position: 'prepend' },
    ], '#episodes-list .de-eps[data-server] a.item[href],#episodes-list .de-type a.item[href],.de-eps[data-server] a.item[href],.de-type a.item[href]', doc, pageUrl);
  }
  function chibiflixServers(doc = document, pageUrl = url(doc.URL)?.href || location.href) {
    const page = url(pageUrl, location.href);
    const currentRoute = page ? route(page.href, families.CHIBIFLIX, page.href) : null;
    const currentKey = currentRoute ? episodeKey(currentRoute.episode) : '';
    const activeSv = page?.searchParams.get('sv') || '';
    const boxes = [...doc.querySelectorAll('.de-eps[data-server]')];
    if (boxes.length) {
      const items = boxes.map((box) => {
        const serverId = box.getAttribute('data-server') || '';
        const tab = [...doc.querySelectorAll('.v-tabs-min .nav-link[data-server]')].find((el) => el.getAttribute('data-server') === serverId);
        const links = [...box.querySelectorAll('a.item[href]')];
        const epLink = (currentKey && links.find((a) => {
          const target = url(a.getAttribute('href'), page?.href);
          const parsed = target && route(target.href, families.CHIBIFLIX, page?.href);
          return parsed && parsed.slug === currentRoute.slug && episodeKey(parsed.episode) === currentKey;
        })) || links.find((a) => a.classList.contains('on-air') || a.classList.contains('active')) || null;
        const label = text(tab) || serverId;
        const language = translationKey(label) || translationKey(serverId);
        return { node: epLink || tab || box, serverId, tab, epLink, label, language, source: '' };
      }).filter((entry) => entry.language);
      const hasSvMatch = !!activeSv && items.some((entry) => entry.serverId === activeSv);
      const hasOnAir = items.some((entry) => entry.epLink?.classList.contains('on-air') || entry.epLink?.classList.contains('active'));
      return items.map(({ node, serverId, tab, epLink, label, language, source }) => ({
        node, label, language, source,
        selected: hasSvMatch ? serverId === activeSv
          : hasOnAir ? !!(epLink?.classList.contains('on-air') || epLink?.classList.contains('active'))
          : !!tab?.classList.contains('active'),
      }));
    }
    const movies = [...doc.querySelectorAll('#episodes-list .de-type a.item[href],.de-type a.item[href]')].map((a) => {
      const target = url(a.getAttribute('href'), page?.href);
      const sv = target?.searchParams.get('sv') || '';
      const label = text(a.querySelector('.ver')) || sv || text(a);
      const language = translationKey(label) || translationKey(sv);
      return { node: a, sv, label, language, source: '' };
    }).filter((entry) => entry.language);
    const hasSvMatch = !!activeSv && movies.some((entry) => entry.sv === activeSv);
    return movies.map(({ node, sv, label, language, source }) => ({
      node, label, language, source,
      selected: hasSvMatch ? sv === activeSv : node.classList.contains('active') || node.classList.contains('on-air'),
    }));
  }


  function structured(doc = document) {
    const nodes = [];
    function collect(value) {
      if (!value || typeof value !== 'object') return;
      if (Array.isArray(value)) return value.forEach(collect);
      nodes.push(value);
      if (value['@graph']) collect(value['@graph']);
    }
    for (const el of doc.querySelectorAll('script[type="application/ld+json"]')) {
      try { collect(JSON.parse(el.textContent)); } catch (e) { /* JSON-LD lỗi của trang */ }
    }
    return nodes;
  }
  // Đọc dữ liệu RSC đã có trong DOM, không eval mã của website và không tải API riêng.
  const flightCache = new WeakMap();

  function route(value, family, base = location.href) {
    const target = url(value, base);
    if (!target) return null;
    const resolved = family || detect();
    const path = target.pathname;
    let match;
    switch (resolved) {
      case families.NEXT_REVIVE: {
        match = path.match(/^\/xem-phim\/([^/]+)\/?$/);
        const number = target.searchParams.has('tap') ? target.searchParams.get('tap') : '1';
        if (!match || !/^\d{1,5}$/.test(number) || Number(number) < 1 || /\.trailer$/i.test(match[1])) return null;
        return { slug: safeDecode(match[1]), episode: 'tap-' + Number(number), path: path + target.search };
      }
      case families.CLASSIC:
        match = path.match(/^\/xem-phim\/([^/]+)\/([^/]+)\/?$/); break;
      case families.OPHIM:
        match = path.match(/^\/(?:phim|xem-phim)\/([^/]+)\/([^/]+)\/?$/)
          || path.match(/^\/(?!(?:danh-sach|the-loai|quoc-gia|nam|tim-kiem|phim|xem-phim)\/)([^/]+)\/(tap-[^/]+)\/?$/i);
        break;
      case families.NEXT: case families.MYUI:
        match = path.match(/^\/phim\/([^/]+)\/([^/]+)\/?$/); break;
      case families.APIPHIM:
        match = path.match(/^\/play\/([^/]+)\/([^/]+)\/?$/); break;
      case families.DOO:
        match = path.match(/^\/(?:phim-le|movies)\/([^/]+)\/?$/);
        if (match) return { slug: match[1], episode: 'full', path };
        // Live: https://motchillkd.net/xem-phim/tam-sinh-tam-the-thap-ly-dao-hoa-tap-1/
        // Live: https://motchillsc.mom/tap-phim/hom-nay-troi-do-mua-bong-may-tap-1 (DooPlay episodes post type).
        // Live: https://motchilltv.cab/movies/... & /tvshows/... & /episodes/... (English DooPlay 2.5.5).
        match = path.match(/^\/(?:xem-phim|tap-phim|episodes)\/(.+)-(?:tap-|episode-|\d+x)(\d+)\/?$/i);
        if (match) return { slug: match[1], episode: 'tap-' + match[2], path };
        return null;
      case families.CHIBIFLIX:
        // Live: https://motchillfv.help/xem-phim/100-ngay-lua-doi-tap-1/?sv=vietsub-1
        match = path.match(/^\/xem-phim\/(.+)-tap-(\d+|full)\/?$/i);
        if (!match) return null;
        return { slug: match[1], episode: match[2].toLowerCase() === 'full' ? 'full' : 'tap-' + match[2], path: path + target.search };
      default: return null;
    }
    return match ? { slug: match[1], episode: match[2], path } : null;
  }
  function detailRoute(value, family, base = location.href) {
    const target = url(value, base);
    if (!target) return null;
    const resolved = family || detect();
    const path = target.pathname;
    let match;
    switch (resolved) {
      case families.CLASSIC:
        match = path.match(/^\/(?:xem-phim|phim)\/([^/]+)\/?$/);
        return match ? { slug: match[1], path, isWatch: false } : null;
      case families.OPHIM:
        match = path.match(/^\/phim\/([^/]+)\/?$/)
          || path.match(/^\/(?!(?:danh-sach|the-loai|quoc-gia|nam|tim-kiem)\/)([a-z0-9-]+)-\d{3,}\/?$/i);
        return match ? { slug: match[1], path, isWatch: false } : null;
      case families.NEXT: case families.NEXT_REVIVE: case families.MYUI: case families.CHIBIFLIX:
        match = path.match(/^\/phim\/([^/]+)\/?$/);
        return match ? { slug: match[1], path, isWatch: false } : null;
      case families.APIPHIM:
        match = path.match(/^\/intro\/([^/]+)\/?$/);
        return match ? { slug: match[1], path, isWatch: false } : null;
      case families.DOO:
        match = path.match(/^\/(?:phim-bo|tvshows)\/([^/]+)\/?$/);
        if (match) return { slug: match[1], path, isWatch: false };
        match = path.match(/^\/(?:phim-le|movies)\/([^/]+)\/?$/);
        return match ? { slug: match[1], path, isWatch: true } : null;
      default: return null;
    }
  }
  function searchUrl(query, family, pageUrl = location.href, doc = document) {
    const q = String(query || '').trim();
    const base = url(pageUrl);
    if (!q || !base) return null;
    const d = doc || document;
    for (const form of d.querySelectorAll('form')) {
      const input = form.querySelector('input[name="s"],input[name="search"],input[name="q"],input[name="keyword"]');
      if (!input) continue;
      const action = url(form.getAttribute('action') || '/', base.href);
      if (action && action.origin === base.origin) {
        const out = new URL(action.href);
        out.searchParams.set(input.getAttribute('name'), q);
        return out.href;
      }
    }
    const resolved = family || detect(d, base.href);
    switch (resolved) {
      case families.NEXT_REVIVE: {
        const out = new URL('/tim-kiem', base.origin);
        out.searchParams.set('q', q);
        return out.href;
      }
      case families.NEXT: {
        const out = new URL('/search', base.origin);
        out.searchParams.set('q', q);
        return out.href;
      }
      case families.MYUI: {
        const out = new URL('/', base.origin);
        out.searchParams.set('search', q);
        return out.href;
      }
      case families.CLASSIC: case families.OPHIM: case families.APIPHIM: case families.DOO: case families.CHIBIFLIX: {
        const out = new URL('/', base.origin);
        out.searchParams.set('s', q);
        return out.href;
      }
      default: return null;
    }
  }
  function episodeKey(value) {
    const normalized = normalize(value);
    if (/^(?:(?:[a-z]+-)?(?:tap|episode|ep)-|[a-z]-)?(?:full|full-hd|hoan-tat|movie)(?:-(?:sv|src)-.*|-\d{4,})?$/.test(normalized)) return 'full';
    const match = normalized.match(/^(?:(?:[a-z]+-)?(?:tap|episode|ep)-|[a-z]-)?0*(\d+)(?:-(?:sv|src)-.*|-\d{4,})?$/);
    return match ? 'ep:' + Number(match[1]) : 'special:' + normalized;
  }










  function filmSlug(value) {
    // Chỉ bỏ timestamp 10/13 chữ số của Next.js, không bỏ năm/số phần ở slug.
    return normalize(value).replace(/-(?:thuyet-minh|long-tieng|vietsub)$/, '').replace(/-\d{10}(?:\d{3})?$/, '');
  }
  function extractMeta(family, slug, doc = document, pageUrl = location.href) {
    const schema = structured(doc);
    const movie = schema.find((n) => ['Movie', 'TVSeries'].includes(n['@type'])) || {};
    const pages = family === families.NEXT ? nextData(doc, pageUrl) : [];
    const watchRsc = pages.find((p) => p.movie?.slug === slug);
    // Detail uses a different component: movieSlug binds its real server
    // entries to this film. Never collect recommended films' bare episodes.
    const detailRsc = pages.find((p) => p.movieSlug === slug && Array.isArray(p.episodes));
    const rsc = watchRsc || (detailRsc ? { movie: {}, serverEpisodes: detailRsc.episodes } : null);
    const data = rsc?.movie || {};
    let rawTitle = data.name || movie.name || text(doc.querySelector('h1.movie-identity__title,h1.epih1,h1.title:not(:empty),.sheader .data h1,.movie-title,.title-1,.media-name')) || text(doc.querySelector('h1:not(.apiphim-ads-text):not(:empty)')) || doc.title;
    let rawOriginal = data.origin_name || movie.alternateName || text(doc.querySelector('.movie-identity__origin,h2.real-name,h2.origtitle,h2.title2,.sheader .extra .tagline,.alias-name')) || '';
    if (family === families.OPHIM || family === families.CLASSIC) {
      // Live motchillf.im: JSON-LD appends " Motchill" to both movie names,
      // while the actual film heading/original-name link supplies clean names.
      // Require that independent heading to corroborate the exact stripped name;
      // never remove a word merely because it appears inside a real movie title.
      const heading = doc.querySelector('h1[itemprop="name"] a[title],h1 [itemprop="name"]');
      const original = doc.querySelector('h2.real-name a[title],h2 .real-name');
      const corroborated = (value, node) => {
        const clean = String(value).replace(/\s+Motchill\s*$/i, '').trim();
        const native = node?.getAttribute('title') || text(node);
        return clean !== value && normalize(clean) === normalize(native) ? native.trim() : value;
      };
      rawTitle = corroborated(rawTitle, heading);
      rawOriginal = corroborated(rawOriginal, original);
    }
    const originalTitle = cleanOriginal(rawOriginal);
    let cleanedTitle = rawTitle.replace(/\s+/g, ' ').replace(/^(?:Xem\s+)?Phim\s+/i, '')
      .replace(/\s+(?:[-–]\s*)?(?:Tập\s+\d+|Vietsub|HD|[-|]\s*Motchill).*$/i, '')
      .replace(/\s*\(\s*(?:19|20)\d{2}\s*\)\s*$/, '').replace(/\s*[-–|]\s*$/, '').trim();
    if (originalTitle && cleanedTitle.toLowerCase().endsWith(' - ' + originalTitle.toLowerCase())) {
      cleanedTitle = cleanedTitle.slice(0, -(' - ' + originalTitle).length).trim();
    }
    // datePublished/dateCreated thường là ngày đăng bài, KHÔNG phải năm phim.
    const nextProductionYear = family === families.NEXT ? [...doc.querySelectorAll('span')].map(text)
      .find((value) => /^Năm sản xuất:\s*(?:19|20)\d{2}$/i.test(value)) : '';
    const chibiflixYear = family === families.CHIBIFLIX ? [...doc.querySelectorAll('.detail-more .hl-tags .tag-classic span,.hl-tags .tag-classic span')].map(text)
      .find((value) => /^(?:19|20)\d{2}$/.test(value)) : '';
    const yearText = data.publish_year || data.year || text(doc.querySelector('.origyear,.movie-year,.movie-identity__year,.apx-hero-fact--year,.publish-year,.sheader .date')) || nextProductionYear || chibiflixYear;
    const year = String(yearText || '').match(/\b(?:19|20)\d{2}\b/)?.[0] || extractTitleYear(rawTitle, rawOriginal, doc.title);
    const season = extractSeason(cleanedTitle, originalTitle, slug);
    const externalIds = {};
    const refs = [movie.sameAs, movie.identifier,
      data.tmdb?.id && `https://www.themoviedb.org/${data.tmdb.type || 'tv'}/${data.tmdb.id}`,
      data.imdb?.id && `https://www.imdb.com/title/${data.imdb.id}`,
      ...[...doc.querySelectorAll('a[href*="imdb.com/title/"],a[href*="themoviedb.org/"]')].map((a) => a.getAttribute('href')),
    ].flat();
    for (const ref of refs) {
      if (typeof ref !== 'string') continue;
      const imdb = ref.match(/imdb\.com\/title\/(tt\d+)/);
      const tmdb = ref.match(/themoviedb\.org\/(tv|movie)\/(\d+)/);
      if (imdb) externalIds.imdb = imdb[1];
      if (tmdb) externalIds.tmdb = tmdb[1] + ':' + tmdb[2];
    }
    return { rsc, data, title: cleanedTitle, originalTitle, year, season, externalIds,
      film: filmSlug(slug), poster: doc.querySelector('meta[property="og:image"]')?.getAttribute('content') || '' };
  }
  function linkLanguage(linkEl, doc, variant, data, fallbackLabel = '') {
    const tab = linkEl?.closest?.('.tab-pane');
    const tabLabel = tab?.id && [...doc.querySelectorAll('a[href]')].find((a) => a.getAttribute('href') === '#' + tab.id);
    const groupHeading = linkEl?.closest?.('.episodes')?.previousElementSibling;
    const groupLabel = groupHeading?.matches?.('.server-episode-block') ? text(groupHeading) : '';
    const apxPanel = linkEl?.closest?.('.apx-server-panel[data-apx-server-panel]');
    const apxId = apxPanel?.getAttribute('data-apx-server-panel');
    const apxBtn = apxId != null ? doc.querySelector(`[data-apx-server-button="${apxId}"]`) : null;
    const apxLabel = apxBtn?.getAttribute('data-apx-translation-kind') || apxBtn?.getAttribute('data-apx-server-label') || text(apxBtn);
    const candidates = [linkEl?.closest?.('.control-box,.tab-pane,.de-eps')?.getAttribute('data-server'),
      text(linkEl?.querySelector?.('.ver')), url(linkEl?.getAttribute?.('href'), doc?.URL || location.href)?.searchParams.get('sv'),
      variant?.server, apxLabel, groupLabel, text(tabLabel), data?.lang, data?.language, fallbackLabel];
    return candidates.map(translationKey).find(Boolean) || '';
  }
  function translationServers(doc, family, pageUrl) {
    const resolvedUrl = pageUrl || url(doc.URL)?.href || url(doc.location?.href)?.href || location.href;
    if (family === families.CHIBIFLIX) return chibiflixServers(doc, resolvedUrl);
    if(family===families.NEXT){
      const state=nextProviderState(doc,resolvedUrl);
      if(state)return nextProviderButtons(doc,resolvedUrl).map(node=>{
        const label=node.dataset.mcNativeLabel || text(node),matches=state.data.movie.episodes.filter(ep=>ep && ep.slug===state.episode.slug && ep.server===label && ep.type==='m3u8');
        return {node,label,language:translationKey(label),selected:label===state.episode.server,
          source:matches.length===1?new URL('/embed/'+matches[0].id,state.source).href:''};
      }).filter((entry) => entry.language);
    }
    if (family === families.NEXT_REVIVE) {
      const page = url(resolvedUrl, location.href);
      const data = reviveData(doc, page?.href || location.href);
      const number = Number(page?.searchParams.get('tap') || data?.initialDigits || 1);
      return reviveServerNodes(doc).map((node) => {
        const label = text(node), language = translationKey(label);
        const ep = data?.episodes.find((entry) => reviveNumber(entry) === number && normalize(entry.server) === normalize(label));
        return { node, label, language, selected: reviveSelected(node), source: url(ep?.link, page?.href)?.href || '' };
      }).filter((entry) => entry.language);
    }
    let selector;
    switch (family) {
      case families.NEXT:
        selector = 'button[aria-pressed],[data-mc-server-key]'; break; // motchille.com.mx real Server K/V language row
      case families.CLASSIC: case families.OPHIM: case families.MYUI:
        selector = '.streaming-server'; break; // motchillcu.mx / motchillv.fun
      case families.APIPHIM:
        selector = '[data-apx-server-button]'; break; // motchill.garden
      case families.DOO:
        selector = '.dooplay_player_option'; break; // motchillkd.net
      default: return [];
    }
    return [...doc.querySelectorAll(selector)].filter((node) => !node.closest('.mc-translations')).map((node) => {
      const label = node.getAttribute('data-apx-translation-kind') || node.getAttribute('data-apx-server-label')
        || text(node.querySelector('.title')) || text(node);
      const language = translationKey(label);
      if (family === families.NEXT && !/^server\b/i.test(label)) return null;
      const selected = node.getAttribute('aria-selected') === 'true' || node.getAttribute('aria-pressed') === 'true'
        || ['btn-success', 'btn-active', 'active', 'is-active', 'on'].some((name) => node.classList.contains(name));
      let source = '';
      if (family === families.NEXT) {
        const parsed = route(resolvedUrl, family);
        const data = parsed && nextData(doc, resolvedUrl).find((entry) => entry.movie?.slug === parsed.slug);
        const matches = [...(data?.episodeVariants || []), ...(data?.movie?.episodes || [])].filter((ep) => ep && episodeKey(ep.slug) === episodeKey(parsed?.episode)
          && normalize(ep.server) === normalize(label.replace(/^server\s+/i, '')));
        const candidates = [...new Set(matches.filter((ep) => (ep.type || 'm3u8') === 'm3u8').map((ep) => url(ep.link, resolvedUrl)?.href).filter(Boolean))];
        if (candidates.length === 1) source = candidates[0];
      }
      return { language, label, selected, node, source };
    }).filter((entry) => entry?.language);
  }
  function currentServerLanguage(doc, family, pageUrl) {
    const choices = translationServers(doc, family, pageUrl);
    const selected = choices.filter((entry) => entry.selected);
    return selected.length === 1 ? selected[0].language : choices.length === 1 ? choices[0].language : '';
  }
  function readPage(family, selector, doc = document, pageUrl = location.href) {
    const page = url(pageUrl);
    if (!page) return null;
    const currentRoute = route(page.href, family, page.href);
    if (!currentRoute) return null;
    const meta = extractMeta(family, currentRoute.slug, doc, page.href);
    const currentPath = page.pathname.replace(/\/$/, '');
    const allSelectorLinks = [...doc.querySelectorAll(selector || ':not(*)')];
    const current = allSelectorLinks.find((a) => {
      const target = url(a.getAttribute('href'), page.href);
      return target && target.pathname.replace(/\/$/, '') === currentPath && target.search === page.search;
    }) || allSelectorLinks.find((a) => {
      const target = url(a.getAttribute('href'), page.href);
      return target && target.pathname.replace(/\/$/, '') === currentPath && (a.classList.contains('on-air') || a.classList.contains('active'));
    }) || allSelectorLinks.find((a) => url(a.getAttribute('href'), page.href)?.pathname.replace(/\/$/, '') === currentPath);
    const links = allSelectorLinks.filter((a) => {
      const target = url(a.getAttribute('href'), page.href);
      const other = target && target.origin === page.origin && route(target.href, family, page.href);
      return other && other.slug === currentRoute.slug;
    });
    const siblings = current?.closest('.list-episode,.tab-pane,.apx-episode-grid,ul,.episodios,.de-eps,.de-type') || current?.parentElement;
    const grouped = siblings ? links.filter((a) => siblings.contains(a)) : links;
    const number = Number(episodeKey(currentRoute.episode).replace('ep:', ''));
    const next = grouped.map((a) => {
      const target = url(a.getAttribute('href'), page.href);
      return { node: a, target, parsed: target ? route(target.href, family, page.href) : null };
    }).filter((x) => x.parsed && x.target && Number(episodeKey(x.parsed.episode).replace('ep:', '')) === number + 1)[0];
    const provider=family===families.NEXT?nextProviderState(doc,page.href):null;
    const selectedLanguage = provider?translationKey(provider.episode.server):currentServerLanguage(doc, family, page.href);
    const routeVariants = meta.rsc?.episodeVariants?.filter((v) => v?.slug === currentRoute.episode) || [];
    const ambiguousLanguage = family === families.NEXT && !selectedLanguage
      && new Set(routeVariants.map((v) => translationKey(v.server)).filter(Boolean)).size > 1;
    // Several actual language variants share k-tap-01. The SSR server buttons
    // are all unselected until hydration; array order is not selection evidence.
    const variant = provider?.episode || !ambiguousLanguage && routeVariants.find((v) => v.slug === currentRoute.episode
      && (!selectedLanguage || translationKey(v.server) === selectedLanguage));
    const rscNext = (provider?.data.movie.episodes || meta.rsc?.serverEpisodes)?.find((v) => v && v.server === variant?.server && Number(episodeKey(v.slug).replace('ep:', '')) === number + 1 && (!provider || v.type==='m3u8'));
    const epLabel = (node, fallback) => text(node?.querySelector?.('.ep-sort,.media-title')) || text(node) || fallback;
    const label = variant?.name || (current ? epLabel(current, currentRoute.episode) : currentRoute.episode);
    const language = ambiguousLanguage ? '' : selectedLanguage || linkLanguage(current, doc, variant, meta.data, label);
    return { ...currentRoute, family, title: meta.title, originalTitle: meta.originalTitle,
      year: meta.year, season: meta.season, language, server:variant?.server || '',externalIds: meta.externalIds,
      film: meta.film, episodeKey: episodeKey(currentRoute.episode), poster: meta.poster,
      episode: label, url: page.href, next: rscNext ? {
        path: '/phim/' + currentRoute.slug + '/' + rscNext.slug, episode: rscNext.name, episodeKey: episodeKey(rscNext.slug), server:rscNext.server,language,
        url: new URL('/phim/' + currentRoute.slug + '/' + rscNext.slug, page.origin).href,
      } : next ? { path: next.parsed.path, episode: epLabel(next.node, next.parsed.episode), episodeKey: episodeKey(next.parsed.episode), url: next.target.href } : null,
    };
  }
  function readDetail(family, selector, doc = document, pageUrl = location.href) {
    const page = url(pageUrl);
    if (!page) return null;
    const resolvedFamily = family || detect(doc, page.href);
    const watch = route(page.href, resolvedFamily, page.href);
    const detail = !watch && detailRoute(page.href, resolvedFamily, page.href);
    const parsed = watch || detail;
    if (!parsed) return null;
    const meta = extractMeta(resolvedFamily, parsed.slug, doc, page.href);
    const episodes = [];
    const seen = new Set();
    const pushEp = (entry) => {
      const key = `${entry.episodeKey}|${entry.language}|${entry.url}`;
      if (seen.has(key)) return;
      seen.add(key);
      episodes.push(entry);
    };
    const isSamePageHash = (raw, target) => raw.trim().startsWith('#')
      || (!!target.hash && target.origin === page.origin && target.pathname === page.pathname && target.search === page.search);
    const scanLinks = (sel) => [...doc.querySelectorAll(sel || ':not(*)')].filter((a) => {
      if (a.closest('.mh-continue')) return false;
      const raw = a.getAttribute('href') || '';
      const target = url(raw, page.href);
      if (!target || isSamePageHash(raw, target)) return false;
      const other = target.origin === page.origin && route(target.href, resolvedFamily, page.href);
      return other && other.slug === parsed.slug;
    });
    // Read all language tabs of this film, not just the currently active server.
    // MyUI example: https://motchillv.fun/phim/thuong-cong-chua/tap-1
    let domLinks = scanLinks(resolvedFamily === families.MYUI
      ? '#servers-container .tab-pane a[href],.myui-content__list a[href]' : selector);
    if (!domLinks.length) domLinks = scanLinks('a[href]');
    for (const a of domLinks) {
      const target = url(a.getAttribute('href'), page.href);
      target.hash = '';
      const other = route(target.href, resolvedFamily, page.href);
      const epText = text(a.querySelector?.('.ep-sort,.media-title')) || text(a) || other.episode;
      pushEp({ url: target.href, path: other.path, episode: epText, episodeKey: episodeKey(other.episode),
        language: linkLanguage(a, doc, null, meta.data, epText) });
    }
    if (resolvedFamily === families.NEXT && meta.rsc) {
      for (const ep of [...(meta.rsc.episodeVariants || []), ...(meta.rsc.serverEpisodes || []),...(meta.rsc.movie?.episodes || [])]) {
        if (!ep?.slug) continue;
        const epPath = '/phim/' + parsed.slug + '/' + ep.slug;
        pushEp({ url: new URL(epPath, page.origin).href, path: epPath, episode: ep.name || ep.slug,
          episodeKey: episodeKey(ep.slug), language: linkLanguage(null, doc, ep, meta.data, ep.name || ep.slug) });
      }
    }
    if (watch && resolvedFamily !== families.CHIBIFLIX) for (const entry of translationServers(doc, resolvedFamily, page.href)) {
      // Server options are bound to this loaded episode. Their labels are
      // evidence for a translation, unlike a generic film-level description.
      pushEp({ url: page.href, path: watch.path, episode: watch.episode,
        episodeKey: episodeKey(watch.episode), language: entry.language, serverLabel: entry.label });
    }
    if (watch && !episodes.length) {
      pushEp({ url: page.href, path: watch.path, episode: watch.episode, episodeKey: episodeKey(watch.episode),
        language: linkLanguage(null, doc, null, meta.data, watch.episode) });
    }
    return { slug: parsed.slug, film: meta.film, family: resolvedFamily, title: meta.title,
      originalTitle: meta.originalTitle, year: meta.year, season: meta.season, externalIds: meta.externalIds,
      poster: meta.poster, path: parsed.path, url: page.href, isWatch: !!watch, episodes };
  }
  function readCatalog(family, doc = document, pageUrl = location.href) {
    const page = url(pageUrl);
    if (!page) return [];
    const resolvedFamily = family || detect(doc, page.href);
    const items = new Map();
    for (const a of doc.querySelectorAll('a[href]')) {
      if (a.closest('.mh-continue')) continue;
      const rawHref = a.getAttribute('href') || '';
      if (rawHref.trim().startsWith('#')) continue;
      const target = url(rawHref, page.href);
      if (!target || target.origin !== page.origin) continue;
      if (target.hash && target.pathname === page.pathname && target.search === page.search) continue;
      target.hash = '';
      const watch = route(target.href, resolvedFamily, page.href);
      const detail = !watch && detailRoute(target.href, resolvedFamily, page.href);
      const parsed = watch || detail;
      if (!parsed) continue;
      const card = a.closest('article,li,.item,.film-item,.movie-card,.apx-card,.myui-vodlist__box,.sw-cover,.sw-item,.h-item,.swiper-slide');
      const rawTitle = (a.closest('.alias-title,.media-alias-title') ? '' : text(card?.querySelector('.item-title,.media-title')) || a.getAttribute('title') || text(a.querySelector('h2,h3,h4,.title,.name')) || text(a) || '').replace(/\s+/g, ' ').trim();
      const cleanedCardTitle = rawTitle.replace(/^(?:Xem\s+)?Phim\s+/i, '').replace(/\s*\(\s*(?:19|20)\d{2}\s*\)\s*$/, '').replace(/\s+(?:19|20)\d{2}$/, '').trim();
      const cardOrig = cleanOriginal(text(card?.querySelector('.origtitle,.original-name,.sub-title,.alias-title,.media-alias-title')));
      const cardTagYear = resolvedFamily === families.CHIBIFLIX ? [...(card?.querySelectorAll('.hl-tags .tag-classic span') || [])].map(text).find((value) => /^(?:19|20)\d{2}$/.test(value)) || '' : '';
      const year = extractTitleYear(rawTitle, text(card)) || cardTagYear;
      const season = extractSeason(cleanedCardTitle, cardOrig, parsed.slug);
      const prev = items.get(target.href) || { url: target.href, path: parsed.path, slug: parsed.slug, film: filmSlug(parsed.slug),
        title: '', originalTitle: '', year: '', season: '', isWatch: !!watch,
        episodeKey: watch ? episodeKey(watch.episode) : '', language: watch ? linkLanguage(a, doc, null, null, rawTitle) : '' };
      if (cleanedCardTitle.length > prev.title.length && !/^(?:xem phim|play|tap \d+)$/i.test(normalize(cleanedCardTitle).replace(/-/g, ' '))) prev.title = cleanedCardTitle;
      if (!prev.originalTitle && cardOrig) prev.originalTitle = cardOrig;
      if (!prev.year && year) prev.year = year;
      if (!prev.season && season) prev.season = season;
      items.set(target.href, prev);
    }
    return [...items.values()];
  }
  function sameFilm(a, b) {
    if (!a || !b) return false;
    const sa = a.season || extractSeason(a.title, a.originalTitle, a.slug);
    const sb = b.season || extractSeason(b.title, b.originalTitle, b.slug);
    if (sa && sb && String(sa) !== String(sb)) return false;
    const ya = a.year || extractTitleYear(a.title, a.originalTitle);
    const yb = b.year || extractTitleYear(b.title, b.originalTitle);
    if (ya && yb && String(ya) !== String(yb)) return false;
    const sharedIds = ['imdb', 'tmdb'].filter((key) => a.externalIds?.[key] && b.externalIds?.[key]);
    if (sharedIds.length) return sharedIds.every((key) => a.externalIds[key] === b.externalIds[key]);
    const aliases = new Set([a.film || filmSlug(a.slug), ...(a.aliases || [])].filter(Boolean));
    if ([b.film || filmSlug(b.slug), ...(b.aliases || [])].filter(Boolean).some((slug) => aliases.has(slug))) return true;
    // Tên phim đơn lẻ không đủ: chỉ gộp khác slug khi có cùng năm, mùa và tên gốc.
    const oa = cleanOriginal(a.originalTitle);
    const ob = cleanOriginal(b.originalTitle);
    return !!(ya && yb && oa && ob && normalize(oa) === normalize(ob) && String(sa || '') === String(sb || ''));
  }
  function sameEpisode(a, b) {
    return sameFilm(a, b) && (!a.language || !b.language || a.language === b.language)
      && (a.episodeKey || episodeKey(a.path?.split('/').filter(Boolean).pop())) === b.episodeKey;
  }
  function visible(el) {
    if (!el?.isConnected || el.closest('[hidden],[aria-hidden="true"]')) return false;
    for (let node = el; node && node.nodeType === 1; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (style.display === 'none' || style.visibility === 'hidden') return false;
    }
    return true;
  }
  function findVideo(doc = document) {
    return [...doc.querySelectorAll('#player video,#jwplayer video,.jwplayer video,#player-wrapper video,#dooplay_player_response video,video')]
      .find((v) => visible(v) && !isPrepared(v)
        && !v.closest('.jw-flag-ads,[data-ad],.ads-banner,.apx-trailer-player,#fake_jwplayer,[id*="trailer"],#tvc-container,#tvc-video')
        && !/\/wp-content\/ADS\//i.test(v.currentSrc || v.src || v.getAttribute('src') || '')) || null;
  }
  function playerFrames(doc = document, pageUrl = location.href) {
    return [...doc.querySelectorAll('#player iframe,#videoFrame,#player-wrapper iframe,#dooplay_player_response iframe,#embed-player,.player-ratio iframe,.watch-player-viewport iframe,iframe.watch-player-embed,main iframe,iframe[allowfullscreen]')]
      .filter((el) => {
        const target = url(el.getAttribute('src'), pageUrl);
        return visible(el) && !isPrepared(el) && target && (isMotchill(target.hostname) || embedHosts.has(target.hostname) && (target.hostname!=='api.clubc.live' || knownEmbedPage(target.href))) && !el.closest('.ads-banner,.apx-trailer-player');
      });
  }
  function homeMount(family, doc = document, pageUrl = location.href) {
    const resolved = family || detect(doc, pageUrl);
    for (const step of adapter(resolved, doc, pageUrl).homeSteps || []) {
      const matches = [...doc.querySelectorAll(step.selector)];
      const found = step.exclude ? matches.find((el) => !el.closest(step.exclude)) : matches[0];
      if (found) return { anchor: found, position: step.position };
    }
    return null;
  }
  function homeAnchor(family, doc = document, pageUrl = location.href) {
    return homeMount(family, doc, pageUrl)?.anchor || null;
  }
  function nextEpisodeLink(doc = document, pageUrl = location.href) {
    const page = adapter(null, doc, pageUrl).read();
    return page?.next ? [...doc.querySelectorAll('a[href]')].find((a) => url(a.getAttribute('href'), pageUrl)?.href === page.next.url) || null : null;
  }
  return { families, embedHosts, ROLE_ATTR, ROLES, isPrepared, isMotchill, allowedContext, runWhenAllowed, parentOrigin, knownEmbedPage, mediaSourceMatches, detect, adapter, route, detailRoute, searchUrl,
    episodeKey, filmSlug, sameFilm, sameEpisode, read: (doc = document, pageUrl = location.href, family) => adapter(family, doc, pageUrl).read(),
    readDetail: (doc = document, pageUrl = location.href, family) => adapter(family, doc, pageUrl).detail(),
    readCatalog: (doc = document, pageUrl = location.href, family) => adapter(family, doc, pageUrl).catalog(),
    normalize, translationKey, translationServers, reviveData, reviveServerNodes, url, visible, findVideo, playerFrames, homeMount, homeAnchor, structured, nextData, nextProviderState,nextProviderButtons,nextEpisodeLink };
}


// ---- lib/video-bridge.js ----
// Liên lạc iframe chỉ trong chuỗi nguồn phát đã nhận diện. Trang cha là nơi
// ghi DB; iframe không tự tạo bản lịch sử thứ hai từ URL trình phát.
function createMotchillVideoBridge(sites, channel, options = {}) {
  const nonce = () => Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => n.toString(16)).join('-');
  const parentOrigin = sites.parentOrigin();
  const trustedOrigin = (origin) => {
    const parsed = sites.url(origin);
    return parsed && (sites.isMotchill(parsed.hostname) || sites.embedHosts.has(parsed.hostname));
  };
  const sourceFrames = (values) => [...new Set((Array.isArray(values) ? values : []).slice(0, 8)
    .filter((value) => typeof value === 'string' && value.length <= 8192 && /^https?:\/\//i.test(value))
    .map((value) => sites.url(value))
    .filter((value) => value && !value.username && !value.password && trustedOrigin(value.origin))
    .map((value) => value.href))].slice(0, 8);
  const mediaSource = (value) => {
    if (typeof value !== 'string' || value.length > 8192 || !/^https?:\/\//i.test(value)) return '';
    const parsed = sites.url(value);
    return parsed && !parsed.username && !parsed.password ? parsed.href : '';
  };
  function localMediaSource(video) {
    const native = mediaSource(video.currentSrc || video.src);
    if (native) return native;
    // TOP1 at motchillf.im uses a JW-managed blob, so the native URL alone
    // cannot prove its HLS source. Only the API of this exact player root may
    // provide its current playlist file; server buttons/DOM attributes are not
    // proof that their source is the media currently being played.
    const root = video.closest('.jwplayer');
    const pageWin = typeof unsafeWindow === 'undefined' ? window : unsafeWindow;
    if (!root?.id || !root.isConnected || typeof pageWin.jwplayer !== 'function') return '';
    try {
      const player = pageWin.jwplayer(root.id);
      if (player?.getContainer?.() !== root || typeof player.getPlaylistItem !== 'function') return '';
      const active = [...root.querySelectorAll('video')].filter((node) => sites.visible(node)
        && !sites.isPrepared(node) && !node.closest('.jw-flag-ads,[data-ad]'));
      if (active.length !== 1 || active[0] !== video) return '';
      return mediaSource(player.getPlaylistItem()?.file);
    } catch (_) { return ''; }
  }
  const sessions = new Map();
  let upstream = null;
  let remote = null;
  let activeFrame = null;
  let local = null;
  let localOff = () => {};
  let role = 'current';
  let managed = false;
  let roleFromParent = false;
  let nativeGestures = false;
  let lastStarted = false;
  let startGeneration = 0;
  let seekStartOff = () => {};
  let relayFrame = null;
  let parentContext=null,parentFullscreen=false,parentPresented=window.top===window;
  const nextRequests=new Map();
  const replacementRequests=new Map();let localReplacement=null;
  const providerIdentity=value=>value && typeof value.id==='string' && /^[1-9]\d*$/.test(value.id) && typeof value.movieId==='string' && /^[1-9]\d*$/.test(value.movieId) && Number.isSafeInteger(value.season) && value.season>=1 && value.season<=1000 && typeof value.server==='string' && value.server.length<200 && sites.translationKey(value.server) ? {id:value.id,movieId:value.movieId,season:value.season,server:value.server}:null;
  function readParentContext(value,origin){
    const target=sites.url(value?.url),route=target && sites.route(target.href,value?.family);
    const originHost=sites.url(origin)?.hostname || '';
    const originMatches=!!target && (target.origin===origin || sites.embedHosts.has(originHost));
    const routeEp=route && sites.episodeKey(route.episode);
    const validEpisode=routeEp===value?.episodeKey || (value?.family===sites.families.NEXT_REVIVE && routeEp==='ep:1' && value?.episodeKey==='full');
    const validLanguage=value?.language==='' || !!sites.translationKey(value?.language);
    if(!target || !originMatches || !sites.isMotchill(target.hostname) || !route || route.slug!==value.slug || !validEpisode || !validLanguage)return null;
    const result=Object.fromEntries(['url','family','slug','film','episode','episodeKey','language','server'].map(key=>[key,String(value[key] || '').slice(0,2048)]));
    if(Number.isFinite(value.introSeconds) && value.introSeconds>=0 && value.introSeconds<=300)result.introSeconds=value.introSeconds;
    const next=sites.url(value.next?.url),nextRoute=next && sites.route(next.href,result.family);
    if(next?.origin===target.origin && nextRoute?.slug===route.slug && Number(sites.episodeKey(nextRoute.episode).replace('ep:',''))===Number(result.episodeKey.replace('ep:',''))+1)result.next={url:next.href};
    return result;
  }
  const remotes = new Map();
  function frames() {
    const ordinary = sites.playerFrames();
    if (!options.includePrepared) return ordinary;
    const prepared = [...document.querySelectorAll('iframe[data-mc-managed="episode"],iframe[data-mc-managed="provider"]')].filter((frame) => {
      const target = sites.url(frame.src);
      return frame.isConnected && target && (frame.dataset.mcManaged==='provider'?sites.knownEmbedPage(target.href):target.origin === location.origin);
    });
    return [...new Set([...ordinary, ...prepared])];
  }
  function documentRole() {
    if (roleFromParent) return role;
    try {
      if (window.frameElement?.dataset.mcManaged === 'episode') {
        managed = true;
        return window.frameElement.dataset.mcRole || role;
      }
    } catch (_) { /* iframe khác origin dùng handshake */ }
    return role;
  }
  function setRole(frame, value) {
    const session = sessions.get(frame);
    if (!session || !['prepared', 'current'].includes(value)) return;
    session.assignedRole=value;
    frame.contentWindow?.postMessage({ tag: channel, type: 'role', token: session.token, role: value, managed: true, presented: parentPresented && !sites.isPrepared(frame) && value === 'current' }, session.origin);
  }
  function hello(frame, session) {
    const currentRole = documentRole();
    const ownContext = sites.adapter().read();
    const introSeconds = window.top === window ? options.introSeconds?.() : (parentContext?.introSeconds ?? options.introSeconds?.());
    const context = ownContext ? { ...ownContext, introSeconds } : parentContext;
    frame.contentWindow?.postMessage({ tag: channel, type: 'hello', token: session.token,
      managed: ['episode','provider'].includes(frame.dataset.mcManaged) || managed,
      role: session.assignedRole || frame.dataset.mcRole || currentRole,
      presented: parentPresented && !sites.isPrepared(frame), context,
      fullscreen: Boolean(document.fullscreenElement?.contains(frame) || parentFullscreen) }, session.origin);
  }
  function openSession(frame,origin){
    const previous=sessions.get(frame);if(previous?.loaded)frame.removeEventListener('load',previous.loaded);
    const session={token:nonce(),origin,src:frame.src};
    session.loaded=()=>{
      if(sessions.get(frame)!==session || !frame.isConnected || frame.src!==session.src)return;
      session.token=nonce();session.seenAt=0;remotes.delete(frame);
      if(activeFrame===frame){activeFrame=null;remote=null;}
      if(relayFrame===frame)relayFrame=null;hello(frame,session);
    };
    sessions.set(frame,session);frame.addEventListener('load',session.loaded);return session;
  }
  function validRemote(frame) {
    const receiver = remotes.get(frame);
    const session = sessions.get(frame);
    return receiver && receiver.session === session && frame.isConnected && frame.src === session.src
      && Date.now() - (session.seenAt || 0) <= 10000 ? receiver : undefined;
  }
  function relayRemote() {
    if (remote && validRemote(remote.frame)) return remote;
    if (!managed) return null;
    // Prepared media stays outside active/history selection, while the owner
    // still needs its readiness and a route for pause/mute/start commands.
    const wantedRole = documentRole();
    const selected = frames().map(validRemote).find((receiver) => receiver
      && (receiver.state.role === wantedRole || receiver.frame.dataset.mcRole === wantedRole));
    return selected || (relayFrame && validRemote(relayFrame)) || null;
  }
  class RemoteVideo extends EventTarget {
    constructor(frame, session) {
      super(); this.frame = frame; this.session = session; this.state = {};
    }
    get currentTime() { return this.state.position || 0; }
    set currentTime(value) { this.command('seek', value); }
    get duration() { return this.state.duration || 0; }
    get readyState() { return this.state.readyState ?? (this.duration > 0 ? 1 : 0); }
    get paused() { return this.state.paused !== false; }
    get ended() { return !!this.state.ended; }
    get playbackRate() { return this.state.playbackRate || 1; }
    set playbackRate(value) { this.command('rate', value); }
    get muted() { return !!this.state.muted; }
    get volume() { const value=this.state.volume;return Number.isFinite(value) && value>=0 && value<=1?value:undefined; }
    set muted(value) { this.command('mute', !!value); }
    get isConnected() { return this.frame.isConnected && sites.visible(this.frame) && this.frame.src === this.session.src; }
    closest() { return null; }
    play() { this.command('play'); return Promise.resolve(); }
    pause() { this.command('pause'); }
    replaceMedia(value,signal){
      if(validRemote(this.frame)!==this || !this.state.localPresentation || !this.state.playlist || !value?.playlist || signal?.aborted)return Promise.reject(new Error('Nguồn không còn hiện hành'));
      const id=nonce(),mediaId=this.state.mediaId,token=this.session.token,frame=this.frame,origin=this.session.origin;
      return new Promise((resolve,reject)=>{
        const finish=(fn,result)=>{clearTimeout(timer);signal?.removeEventListener('abort',cancel);replacementRequests.delete(id);fn(result);};
        const cancel=()=>{frame.contentWindow?.postMessage({tag:channel,type:'cancel-replace',token,id},origin);};
        // Child readiness + seek may take 20s, and a failed load needs the
        // same budget to roll back. Do not abandon its result halfway through
        // recovery; the owner's commit deadline is deliberately longer.
        const timer=setTimeout(()=>{cancel();finish(reject,new Error('Chưa xác nhận đổi nguồn'));},43000);replacementRequests.set(id,{frame,token,resolve:result=>finish(resolve,result),reject:error=>finish(reject,signal?.aborted?Object.assign(error,{name:'AbortError'}):error)});
        signal?.addEventListener('abort',cancel,{once:true});frame.contentWindow.postMessage({tag:channel,type:'replace-media',token,id,mediaId,value},origin);
      });
    }
    command(action, value) {
      if(validRemote(this.frame)!==this)return false;
      if (action === 'start-zero') this.state = { ...this.state, startedAtZero: false, paused: true };
      this.frame.contentWindow?.postMessage({ tag: channel, type: 'command', token: this.session.token, mediaId:this.state.mediaId, action, value }, this.session.origin);
      return true;
    }
  }
  function state() {
    const currentRole = documentRole();
    const video = sites.findVideo();
    observeLocal(video);
    if (video) {
      const page = sites.adapter().read();
      return { position: Number.isFinite(video.currentTime) ? video.currentTime : 0,
        duration: Number.isFinite(video.duration) ? video.duration : 0, paused: video.paused,
        readyState: video.readyState, playbackRate: video.playbackRate, muted: video.muted,volume:video.volume,
        error: video.error ? { code: video.error.code } : null,
        buffered: video.buffered?.length ? video.buffered.end(0) : 0,
        startedAtZero: lastStarted, managed, role: currentRole, nativeGestures,
        ended: video.ended, played:video.played?.length>0, ad: !!video.closest('.jw-flag-ads,[data-ad]'),
        mediaId: video.currentSrc || video.src || '', mediaSource: localMediaSource(video), sourceFrames: [],
        page, direct: !!page && !!video.closest('.jwplayer') && sites.adapter().gestures,
        ...(options.userSeek ? { userSeek: options.userSeek() } : {}),
        ...(options.customState?.(video) || {}),
      };
    }
    if (local?.isConnected && local.closest('.jw-flag-ads,[data-ad]')) return { position: 0, duration: 0, paused: true, ad: true, direct: false, page: null };
    const selected = relayRemote();
    return selected?.state ? { ...selected.state, sourceFrames: sourceFrames([selected.frame.src, ...sourceFrames(selected.state.sourceFrames)]), page: sites.adapter().read() || selected.state.page,
      managed, role: currentRole } : null;
  }
  function sendState() {
    if (!upstream) return;
    const value = state();
    window.parent.postMessage({ tag: channel, type: 'state', token: upstream.token, value }, upstream.origin);
  }
  function requestFullscreen() {
    if (documentRole() !== 'current') return;
    if (upstream) window.parent.postMessage({ tag: channel, type: 'fullscreen-toggle', token: upstream.token }, upstream.origin);
    else document.dispatchEvent(new CustomEvent('mc-fullscreen-request'));
  }
  function requestNext(){
    if(documentRole()!=='current')return false;
    if(upstream){
      if(nextRequests.size)return false;
      const id=nonce(),mediaId=state()?.mediaId;if(!mediaId)return false;
      return new Promise(resolve=>{
        const timer=setTimeout(()=>{nextRequests.delete(id);resolve('timeout');},45000);
        nextRequests.set(id,{resolve,timer,mediaId,token:upstream.token});
        window.parent.postMessage({tag:channel,type:'next-episode',token:upstream.token,id,mediaId},upstream.origin);
      });
    }
    return options.onNext?.() || false;
  }
  function requestIntro(){
    const value=state();if(documentRole()!=='current' || !upstream || !value?.mediaId || value.ad)return false;
    window.parent.postMessage({tag:channel,type:'intro-episode',token:upstream.token,mediaId:value.mediaId},upstream.origin);return true;
  }
  window.addEventListener('message', (event) => {
    const data = event.data;
    if (!data || data.tag !== channel || !trustedOrigin(event.origin)) return;
    if (event.source === window.parent && window.parent !== window && parentOrigin === event.origin) {
      if(data.type==='cancel-replace' && upstream?.token===data.token && localReplacement?.id===data.id){localReplacement.controller.abort();return;}
      if(data.type==='replace-media' && upstream?.token===data.token){
        const video=sites.findVideo(),value=data.value,provider=providerIdentity(value?.provider),playlist=typeof SharedPlayer!=='undefined' && SharedPlayer.mediaPlaylist(value?.playlist);
        if(localReplacement || !options.replaceMedia || !video || video.closest('.jw-flag-ads,[data-ad]') || typeof data.mediaId!=='string' || !data.mediaId || data.mediaId!==(video.currentSrc || video.src || '') || typeof data.id!=='string' || !/^[a-f0-9-]{16,100}$/.test(data.id) || !playlist || !provider || !Number.isFinite(value.position) || value.position<0 || typeof value.paused!=='boolean' || typeof value.muted!=='boolean' || !Number.isFinite(value.volume) || value.volume<0 || value.volume>1)return;
        const job={id:data.id,token:data.token,controller:new AbortController()};localReplacement=job;
        Promise.resolve(options.replaceMedia(video,{playlist,provider,position:value.position,paused:value.paused,muted:value.muted,volume:value.volume},job.controller.signal)).then(()=>{
          if(localReplacement===job && upstream?.token===job.token && !job.controller.signal.aborted){sendState();window.parent.postMessage({tag:channel,type:'replace-result',token:job.token,id:job.id,ok:true},upstream.origin);}
        },()=>{if(localReplacement===job && upstream?.token===job.token){sendState();window.parent.postMessage({tag:channel,type:'replace-result',token:job.token,id:job.id,ok:false},upstream.origin);}}).finally(()=>{if(localReplacement===job)localReplacement=null;});return;
      }
      if(data.type==='next-result' && upstream?.token===data.token && typeof data.id==='string'){
        const request=nextRequests.get(data.id);
        if(request && request.token===data.token && data.mediaId===request.mediaId && (data.status==='navigating' || request.mediaId===state()?.mediaId) && ['navigating','missing','error'].includes(data.status)){
          clearTimeout(request.timer);nextRequests.delete(data.id);request.resolve(data.status);
        }return;
      }
      if (data.type === 'hello' && typeof data.token === 'string' && data.token.length < 100) {
        if(upstream?.token!==data.token)localReplacement?.controller.abort();
        upstream = { token: data.token, origin: event.origin };
        parentContext=readParentContext(data.context,event.origin);parentFullscreen=data.fullscreen===true;parentPresented=data.presented!==false;
        if (data.managed && ['prepared', 'current'].includes(data.role)) {
          managed = true; role = data.role; roleFromParent = true;
          for (const frame of frames()) setRole(frame, role);
          document.dispatchEvent(new CustomEvent('mc-player-role', { detail: { role, managed } }));
        }
        options.onHello?.();
        sendState();
      }
      if (data.type === 'role' && upstream?.token === data.token && data.managed && ['prepared', 'current'].includes(data.role)) {
        managed = true; role = data.role; roleFromParent = true;
        if (typeof data.presented === 'boolean') parentPresented = data.presented;
        for (const frame of frames()) setRole(frame, role);
        document.dispatchEvent(new CustomEvent('mc-player-role', { detail: { role, managed } }));
      }
      if (data.type === 'command' && upstream?.token === data.token) {
        if(data.action==='play-audible' && (typeof data.mediaId!=='string' || !data.mediaId || documentRole()==='prepared'))return;
        if(data.action==='initialize-play-audible' && documentRole()==='prepared')return;
        if(data.action==='restore-audio' && (typeof data.mediaId!=='string' || !data.mediaId || documentRole()==='prepared' || typeof data.value?.muted!=='boolean' || !Number.isFinite(data.value?.volume) || data.value.volume<0 || data.value.volume>1))return;
        const video = sites.findVideo();
        observeLocal(video);
        if (!video) {const relay=relayRemote();if(data.mediaId && data.mediaId!==relay?.state?.mediaId)return;return relay?.command(data.action,data.value);}
        if(data.mediaId && data.mediaId!==(video.currentSrc || video.src || ''))return;
        if(data.action==='initialize-play-audible'){
          if(video.closest('.jw-flag-ads,[data-ad]') || video.error || video.readyState!==0)return;
          options.initializePlayAudible?.(video);return;
        }
        if(data.action==='play-audible'){
          if(video.closest('.jw-flag-ads,[data-ad]') || video.error || video.readyState<1)return;
          options.playAudible?.(video);return;
        }
        if(data.action==='restore-audio'){
          if(video.closest('.jw-flag-ads,[data-ad]') || video.error || video.readyState<1)return;
          options.restoreAudio?.(video,data.value);return;
        }
        if(typeof data.action==='string' && data.action.startsWith('track-')){
          if(typeof data.mediaId!=='string' || !data.mediaId || data.mediaId!==(video.currentSrc || video.src || '') || video.closest('.jw-flag-ads,[data-ad]') || video.error || video.readyState<1)return;
          options.selectTrack?.(video,data.action.slice(6),data.value);return;
        }
        if (data.action === 'seek' && Number.isFinite(data.value) && data.value >= 0 && data.value < video.duration) {
          options.beforeSeek?.(data.value); video.currentTime = data.value;
        }
        if (data.action === 'play') video.play()?.catch(() => {});
        if (data.action === 'pause') video.pause();
        if (data.action === 'reveal-controls') document.dispatchEvent(new CustomEvent('mc-reveal-controls'));
        if (data.action === 'mute' && typeof data.value === 'boolean') { if (!options.setMute?.(video, data.value)) video.muted = data.value; }
        if (data.action === 'rate' && Number.isFinite(data.value) && data.value >= .25 && data.value <= 4) video.playbackRate = data.value;
        if (data.action === 'start-zero') {
          const operation = ++startGeneration;
          lastStarted = false;
          seekStartOff();
          const enforceMute = () => { if (operation === startGeneration && !parentPresented && !video.muted) video.muted = true; };
          video.muted = true;
          options.beforeSeek?.(0);
          let sought = false;
          try {
            const jwRoot = video.closest?.('.jwplayer');
            const pageWin = typeof unsafeWindow === 'undefined' ? window : unsafeWindow;
            const jwApi = jwRoot?.id && typeof pageWin.jwplayer === 'function' ? pageWin.jwplayer(jwRoot.id) : null;
            if (jwApi && typeof jwApi.seek === 'function') { jwApi.setMute?.(true); jwApi.seek(0); sought = true; }
          } catch (_) {}
          if (!sought) video.currentTime = 0;
          const source = video.currentSrc || video.src || '';
          // Phải quan sát seek thực tế, không coi command gửi đi là thành công.
          const start = () => {
            if (operation !== startGeneration) return;
            enforceMute();
            if (video.currentTime > .5 || video.seeking) return;
            video.removeEventListener('seeked', start);
            video.removeEventListener('volumechange', enforceMute);
            seekStartOff = () => {};
            Promise.resolve(video.play()).then(() => {
              if (operation !== startGeneration || video !== local || !video.isConnected || source !== (video.currentSrc || video.src || '') || video.currentTime > 3 || video.paused) return;
              enforceMute();
              lastStarted = true;
              sendState();
            }).catch(() => { if (operation === startGeneration) { lastStarted = false; sendState(); } });
          };
          video.addEventListener('seeked', start);
          video.addEventListener('volumechange', enforceMute);
          seekStartOff = () => { video.removeEventListener('seeked', start); video.removeEventListener('volumechange', enforceMute); };
          start();
        }
      }
      return;
    }
    // event.source phải chính là frame đang hiện; không tin một message chỉ vì cùng domain.
    const frame = frames().find((el) => el.contentWindow === event.source);
    if (!frame || sites.url(frame.src)?.origin !== event.origin) return;
    let session = sessions.get(frame);
    if(data.type==='intro-episode'){
      const receiver=validRemote(frame);
      if(!session || data.token!==session.token || session.src!==frame.src || session.origin!==event.origin || !receiver?.state.localPresentation || receiver.state.ad || receiver.state.changing || frame.dataset.mcRole==='prepared' || receiver.state.role==='prepared' || !data.mediaId || data.mediaId!==receiver.state.mediaId || Date.now()-(session.lastIntro || 0)<500)return;
      session.lastIntro=Date.now();if(upstream)requestIntro();else options.onIntro?.();return;
    }
    if(data.type==='replace-result'){
      const request=replacementRequests.get(data.id);
      if(!request || request.frame!==frame || request.token!==data.token || session?.token!==data.token || session.src!==frame.src || session.origin!==event.origin)return;
      if(data.ok===true)request.resolve(true);else request.reject(new Error('Không đổi được nguồn trong phiên'));return;
    }
    if(data.type==='next-episode'){
      const receiver=validRemote(frame);
      if(!session || data.token!==session.token || session.src!==frame.src || session.origin!==event.origin || !(receiver?.state?.nativeEnhanced || receiver?.state?.localPresentation) || !receiver.state.customCapable || receiver.state.ad || frame.dataset.mcRole==='prepared' || receiver.state.role==='prepared' || !data.mediaId || data.mediaId!==receiver.state.mediaId || typeof data.id!=='string' || !/^[a-f0-9-]{16,100}$/.test(data.id) || session.nextPending)return;
      const currentSession=session;session.nextPending=true;
      Promise.resolve(upstream?requestNext():options.onNext?.()).then(ok=>{
        if(validRemote(frame)!==receiver || sessions.get(frame)!==currentSession || receiver.state.mediaId!==data.mediaId && ok!==true && ok!=='navigating')return;
        const status=ok===true || ok==='navigating'?'navigating':ok==='error' || ok==='timeout'?'error':'missing';
        frame.contentWindow.postMessage({tag:channel,type:'next-result',token:session.token,id:data.id,mediaId:data.mediaId,status},session.origin);
      }).catch(()=>{
        if(validRemote(frame)===receiver && sessions.get(frame)===currentSession)frame.contentWindow.postMessage({tag:channel,type:'next-result',token:session.token,id:data.id,mediaId:data.mediaId,status:'error'},session.origin);
      }).finally(()=>{currentSession.nextPending=false;});return;
    }
    if (data.type === 'fullscreen-toggle') {
      const receiver = validRemote(frame);
      if (!session || session.token !== data.token || session.origin !== event.origin || session.src !== frame.src
        || !receiver || frame.dataset.mcRole === 'prepared' || receiver.state.role === 'prepared') return;
      requestFullscreen();
      return;
    }
    if (data.type === 'ready') {
      remotes.delete(frame);
      if (relayFrame === frame) relayFrame = null;
      if (activeFrame === frame) { activeFrame = null; remote = null; }
      session = openSession(frame,event.origin);
      hello(frame, session);
      return;
    }
    if (data.type !== 'state' || !session || session.token !== data.token || session.origin !== event.origin || session.src !== frame.src) return;
    let value = data.value;
    if (value === null) { remotes.delete(frame); if (frame === activeFrame) { remote = null; activeFrame = null; } return; }
    if (!value || !Number.isFinite(value.position) || !Number.isFinite(value.duration) || value.position < 0 || value.duration < 0 || value.position > value.duration + 1) return;
    // Diagnostics are optional and numeric only; never relay a media URL or
    // arbitrary message as display markup through this extension of the bridge.
    const load=typeof SharedPlayer!=='undefined' && SharedPlayer.validLoadMetrics(value.load)?Object.fromEntries(['ahead','status','bytesPerSecond','online','bufferPolicy'].map(key=>[key,value.load[key]])):null;
    value={...value,load};
    // This field comes through the same frame/window/origin/nonce checks as
    // mediaId. It conveys a media URL only, never original-page authority.
    const tracks={};
    for(const group of ['quality','audio','captions']){
      const items=value.tracks?.[group];
      if(Array.isArray(items) && items.length<=100 && items.every(item=>item && Number.isInteger(item.id) && item.id>=0 && item.id<100 && typeof item.label==='string' && item.label.length<=100 && typeof item.active==='boolean'))tracks[group]=items.map(({id,label,active})=>({id,label,active}));
    }
    const adBreaks=Array.isArray(value.adBreaks) && value.adBreaks.length<=20
      ? value.adBreaks.filter(b=>b && Number.isFinite(b.start) && Number.isFinite(b.end) && b.start>=0 && b.end>b.start && Number.isFinite(b.duration) && b.duration>0 && b.source==='hls')
        .map(({start,end,duration,source})=>({start,end,duration,source}))
      : [];
    value = { ...value, mediaSource: mediaSource(value.mediaSource),nativeEnhanced:value.nativeEnhanced===true,customCapable:value.customCapable===true,initializable:value.initializable===true,played:value.played===true,tracks,adBreaks,
      localPresentation:value.localPresentation===true,playlist:channel==='motchill-player-controls-v2' && typeof SharedPlayer!=='undefined'?SharedPlayer.mediaPlaylist(value.playlist):null,provider:providerIdentity(value.provider),changing:value.changing===true };
    // Generic player chỉ có quyền báo video, không tự nhận là website gốc.
    if (sites.embedHosts.has(sites.url(frame.src).hostname)) value = { ...value, page: null, direct: false,
      sourceFrames: sourceFrames(value.sourceFrames).filter((value) => sites.knownEmbedPage(value)) };
    else value = { ...value, sourceFrames: sourceFrames(value.sourceFrames) };
    session.seenAt = Date.now();
    let receiver = remotes.get(frame);
    if (!receiver || receiver.session !== session) { receiver = new RemoteVideo(frame, session); remotes.set(frame, receiver); }
    const previous = receiver.state;
    const changedMedia = previous.mediaId && value.mediaId && previous.mediaId !== value.mediaId;
    if (changedMedia || previous.ad !== value.ad && (previous.ad || value.ad)) receiver.dispatchEvent(new Event('emptied'));
    receiver.state = value;
    relayFrame = frame;
    const prepared = frame.dataset.mcRole === 'prepared' || value.role === 'prepared';
    if (!prepared) { activeFrame = frame; remote = receiver; }
    else if (frame === activeFrame) { activeFrame = null; remote = null; }
    if ((!previous.duration || changedMedia || previous.ad && !value.ad) && value.duration) receiver.dispatchEvent(new Event('loadedmetadata'));
    receiver.dispatchEvent(new Event('timeupdate'));
    if (!previous.paused && value.paused) receiver.dispatchEvent(new Event('pause'));
    if (value.ended && !previous.ended) receiver.dispatchEvent(new Event('ended'));
    sendState();
  });
  function observeLocal(video) {
    if (!video || video === local) return;
    localOff();
    local = video;
    lastStarted = false;
    startGeneration++;
    seekStartOff(); seekStartOff = () => {};
    const invalidateStart = () => {
      if (video !== local) return;
      startGeneration++; lastStarted = false; seekStartOff(); seekStartOff = () => {};
      sendState();
    };
    const events = ['loadedmetadata', 'timeupdate', 'pause', 'ended', 'playing', 'error', 'ratechange'];
    video.addEventListener('loadstart', invalidateStart);
    video.addEventListener('emptied', invalidateStart);
    for (const type of events) video.addEventListener(type, sendState);
    localOff = () => {
      video.removeEventListener('loadstart', invalidateStart);
      video.removeEventListener('emptied', invalidateStart);
      for (const type of events) video.removeEventListener(type, sendState);
    };
  }
  function poll() {
    const currentFrames = frames();
    for (const [frame, session] of sessions) {
      if (!currentFrames.includes(frame) || frame.src !== session.src || Date.now() - (session.seenAt || Date.now()) > 10000) { frame.removeEventListener('load',session.loaded);sessions.delete(frame); remotes.delete(frame); }
    }
    if (remote && (!currentFrames.includes(activeFrame) || !validRemote(activeFrame))) { remote = null; activeFrame = null; }
    for (const frame of currentFrames) {
      if (!sessions.has(frame)) {
        const target = sites.url(frame.src);
        const session = openSession(frame,target.origin);
        hello(frame, session);
      }
      else if(channel==='motchill-player-controls-v2')hello(frame,sessions.get(frame));
    }
    if (parentOrigin && window.parent !== window && trustedOrigin(parentOrigin) && !upstream) window.parent.postMessage({ tag: channel, type: 'ready' }, parentOrigin);
    const video = sites.findVideo();
    observeLocal(video);
    sendState();
    return video || (remote?.isConnected ? remote : null);
  }
  return { poll, state, setRole, requestFullscreen,requestNext,requestIntro,get parentContext(){return parentContext;},get parentFullscreen(){return parentFullscreen;},get parentPresented(){return parentPresented;},getFrame: validRemote,
    setNativeGestures(value) { nativeGestures = value === true; },
    get role() { return documentRole(); }, get managed() { documentRole(); return managed; }, get remote() { return remote; } };
}

// END MOTCHILL SITES

  const sites = createMotchillSites();
  MediaSiteOwner.runFamily(window,{family:'motchill',feature:'history',isSiteURL:value=>{const parsed=sites.url(value);return !!parsed && sites.isMotchill(parsed.hostname);},isFrameURL:value=>sites.knownEmbedPage(value),isFrameOrigin:value=>{const parsed=sites.url(value);return !!parsed && sites.embedHosts.has(parsed.hostname);}},()=>{
  sites.runWhenAllowed(() => {
  const bridge = createMotchillVideoBridge(sites, 'motchill-history-video-v1');
  // Nguồn OPhim/classic đã khảo sát đọc key chỉ có số tập ngay trong ready
  // của JW. Chặn trước handler của trang, không chờ GM hoặc video xuất hiện.
  // Trang phim được nhúng/tải trước cũng cần chặn; chỉ top quản lý DB bên dưới.
  document.addEventListener('DOMContentLoaded', clearLegacyPosition, { capture: true, once: true });
  document.addEventListener('click', (event) => {
    const choice = event.target.closest?.('.streaming-server[data-id]');
    if (choice) clearLegacyPosition(choice);
  }, true);
  clearLegacyPosition();

  // Iframe chỉ báo trạng thái video. DB luôn do trang phim cha quản lý.
  if (window.top !== window) {
    setInterval(() => bridge.poll(), 1000);
    bridge.poll();
    return;
  }

  const DB_KEY = 'history-v2';
  // Mỗi document có journal riêng: hai domain ghi đồng thời không cùng ghi đè
  // một JSON lớn. Đọc DB = hợp nhất checkpoint + các journal, mới nhất theo tập.
  const journalKey = DB_KEY + '-journal:' + crypto.randomUUID();
  const journal = { version: 2, records: {}, removed: {} };
  const MAX_SHOWS = 20;
  const MIN_SECONDS = 10;
  const MIN_DURATION = 120;
  let db = { version: 2, shows: [] };
  let storageError = false;
  const readDB = async () => {
    const raw = await GM.getValue(DB_KEY, '');
    const keys = (await GM.listValues()).filter((key) => key.startsWith(DB_KEY + '-journal:'));
    if (!raw && !keys.length) return null;
    const value = raw ? JSON.parse(raw) : { version: 2, shows: [] };
    if (value.version !== 2 || !Array.isArray(value.shows)) throw new Error('Định dạng lịch sử chưa hỗ trợ');
    const records = [...value.shows];
    const removed = {};
    for (const rawPart of await Promise.all(keys.map((key) => GM.getValue(key, '{}')))) {
      const part = JSON.parse(rawPart);
      if (part.version !== 2) throw new Error('Journal không đọc được');
      records.push(...Object.values(part.records || {}));
      for (const [id, time] of Object.entries(part.removed || {})) removed[id] = Math.max(removed[id] || 0, time);
    }
    const merged = [];
    for (const row of records.sort((a, b) => (a.updatedAt || 0) - (b.updatedAt || 0))) {
      if (!row || typeof row.slug !== 'string' || (removed[row.id] || 0) >= (row.updatedAt || 1)) continue;
      const other = merged.find((s) => sites.sameFilm(s, row));
      if (!other) { merged.push({ ...row, ids: [...new Set([row.id, ...(row.ids || [])])] }); continue; }
      const sources = { ...other.sources };
      for (const [host, paths] of Object.entries(row.sources || {})) sources[host] = { ...sources[host], ...paths };
      const episodes = { ...other.episodes };
      for (const [slot, entry] of Object.entries(row.episodes || {})) {
        if (!episodes[slot] || (entry.updatedAt || row.updatedAt || 0) >= (episodes[slot].updatedAt || 0)) episodes[slot] = entry;
      }
      const metadata = { year: row.year || other.year || '', season: row.season || other.season || '',
        originalTitle: row.originalTitle || other.originalTitle || '', externalIds: { ...other.externalIds, ...row.externalIds } };
      Object.assign(other, row, { sources, episodes, ...metadata,
        aliases: [...new Set([...(other.aliases || []), ...(row.aliases || [])])],
        ids: [...new Set([other.id, row.id, ...(other.ids || []), ...(row.ids || [])])],
      });
    }
    // DB giữ cả phim đã hoàn tất; chỉ giao diện giới hạn 20 phim đang xem gần nhất.
    return { version: 2, shows: merged.sort((a, b) => b.updatedAt - a.updatedAt) };
  };
  const episodeSlot = (info) => info.episodeKey + '|' + (info.language || '');
  function migrate(raw) {
    const list = JSON.parse(raw || '[]');
    return { version: 2, shows: (Array.isArray(list) ? list : []).filter((s) => s && typeof s.slug === 'string').map((s) => {
      const key = sites.episodeKey(s.path?.split('/').filter(Boolean).pop() || s.episode);
      return { ...s, id: 'legacy:' + s.slug, film: sites.filmSlug(s.slug), episodeKey: key,
        aliases: [sites.filmSlug(s.slug)], sources: {}, language: '',
        episodes: { [key + '|']: { position: s.position || 0, duration: s.duration || 0 } },
      };
    }) };
  }
  const loaded = (async () => {
    try {
      const current = await readDB();
      if (current) { db = current; return; }
      const legacy = await GM.getValue('history', '[]');
      db = migrate(legacy);
      if (await GM.getValue('history-v1-backup', null) === null) await GM.setValue('history-v1-backup', legacy);
      await GM.setValue(DB_KEY, JSON.stringify(db));
    } catch (error) {
      storageError = true;
      console.warn('[Motchill history] Không ghi đè kho lịch sử không đọc được.', error);
    }
  })();
  let queue = loaded;
  function change(fn) {
    // Serialize trong tab; journal riêng giúp các tab/domain không ghi đè nhau.
    const operation = queue.then(async () => {
      if (storageError) return;
      db = await readDB() || db;
      const before = new Map(db.shows.map((s) => [s.id, JSON.stringify(s)]));
      fn(db.shows);
      for (const [id, value] of before) {
        if (!db.shows.some((s) => s.id === id)) {
          for (const alias of [id, ...(JSON.parse(value).ids || [])]) journal.removed[alias] = Date.now();
        }
      }
      for (const show of db.shows) {
        if (before.get(show.id) !== JSON.stringify(show)) journal.records[show.id] = show;
      }
      db.shows.sort((a, b) => b.updatedAt - a.updatedAt);
      await GM.setValue(journalKey, JSON.stringify(journal));
      renderHistory();
    });
    queue = operation.catch((error) => console.warn('[Motchill history] Không lưu được lịch sử.', error));
    return queue;
  }
  const find = (info) => db.shows.find((s) => sites.sameFilm(s, info));
  function savedEpisode(info) {
    const show = find(info);
    if (!show) return null;
    const exact = show.episodes?.[episodeSlot(info)];
    if (exact) return exact;
    // Dữ liệu v1 không có bản dịch: chỉ kế thừa đúng tập, kiểm tra thời lượng trước khi tua.
    return show.episodes?.[info.episodeKey + '|'] || null;
  }
  function upsert(info, position, duration) {
    return change((shows) => {
      const existing = shows.find((s) => sites.sameFilm(s, info));
      const next = { ...existing, ...info, id: existing?.id || crypto.randomUUID(), position, duration,
        year: info.year || existing?.year || '', season: info.season || existing?.season || '',
        originalTitle: info.originalTitle || existing?.originalTitle || '',
        externalIds: { ...existing?.externalIds, ...info.externalIds },
        updatedAt: Date.now(), aliases: [...new Set([...(existing?.aliases || []), sites.filmSlug(info.slug)])],
        episodes: { ...existing?.episodes, [episodeSlot(info)]: { position, duration, updatedAt: Date.now() } },
        sources: { ...existing?.sources },
      };
      const target = sites.url(info.url);
      if (target && sites.isMotchill(target.hostname)) {
        next.sources[target.hostname] = { ...existing?.sources?.[target.hostname], [episodeSlot(info)]: target.href };
      }
      if (existing) shows.splice(shows.indexOf(existing), 1, next);
      else shows.push(next);
    });
  }
  function remove(id) { return change((shows) => { const index = shows.findIndex((s) => s.id === id); if (index >= 0) shows.splice(index, 1); }); }

  // Cross-userscript bridge uses JSON strings, which are safe across Firefox's
  // userscript/page compartments. Return only one current episode's progress,
  // never expose the shared history database to the page.
  document.addEventListener('mc-history-resume-request', (event) => {
    let request;
    try { request = JSON.parse(event.detail); } catch (_) { return; }
    if (!request || typeof request.id !== 'string' || !/^[a-zA-Z0-9-]{8,100}$/.test(request.id)) return;
    // Claim before any asynchronous storage work, including a failed/slow DB.
    // Gestures can then distinguish an absent history script from a read error.
    event.preventDefault();
    const replyError = () => document.dispatchEvent(new CustomEvent('mc-history-resume-response', {
      detail: JSON.stringify({ id: request.id, error: true }),
    }));
    loaded.then(async () => {
      if (storageError) { replyError(); return; }
      poll();
      // The server-change event saves the outgoing progress asynchronously.
      // Wait for that journal write before reading a target-language position.
      await queue;
      const active = currentInfo || selectHistoryAdapter()?.read();
      const requestPageUrl = location.href;
      const target = request.info;
      if (!active || !target || !sites.sameFilm(active, target) || target.episodeKey !== active.episodeKey) return;
      const frame = attached?.frame;
      let doc = document;
      let pageUrl = location.href;
      try {
        if (frame?.dataset.mcManaged === 'episode' && frame.dataset.mcRole === 'current' && frame.contentDocument) {
          doc = frame.contentDocument; pageUrl = frame.src;
        }
      } catch (_) { /* Native page data remains the only allowed fallback. */ }
      const detail = sites.readDetail(doc, pageUrl);
      if (!detail || !sites.sameFilm(active, detail) || !detail.episodes.some((ep) =>
        ep.episodeKey === target.episodeKey && ep.language === target.language)) return;
      try { db = await readDB() || db; } catch (_) { replyError(); return; }
      const latest = currentInfo || selectHistoryAdapter()?.read();
      if (location.href !== requestPageUrl || !latest || !sites.sameEpisode(latest, active)) return;
      const saved = find(active)?.episodes?.[episodeSlot(target)];
      const value = saved && Number.isFinite(saved.position) && Number.isFinite(saved.duration)
        ? { position: saved.position, duration: saved.duration } : null;
      document.dispatchEvent(new CustomEvent('mc-history-resume-response', {
        detail: JSON.stringify({ id: request.id, value }),
      }));
    }).catch(replyError);
  });

  let attached = null;
  let activeKey = '';
  let currentInfo = null;
  let nativeBinding = null;
  const nativeEpochs = new WeakMap();
  function nativeEpoch(video) {
    if (!nativeEpochs.has(video)) {
      const record = { value: 0 };
      for (const event of ['loadstart', 'emptied', 'loadedmetadata']) video.addEventListener(event, () => { record.value++; });
      nativeEpochs.set(video, record);
    }
    return nativeEpochs.get(video).value;
  }
  let detach = () => {};
  function selectHistoryAdapter() {
    const family = sites.detect();
    switch (family) {
      case sites.families.CLASSIC: return sites.adapter(family); // https://motchillsa.com/ (source cũ)
      case sites.families.OPHIM: return sites.adapter(family); // https://motchillcu.mx/, https://motchillt.si/
      case sites.families.NEXT: return sites.adapter(family); // https://motchille.com.mx/
      case sites.families.NEXT_REVIVE: return sites.adapter(family); // https://motchill68.tv/xem-phim/thuong-cong-chua?tap=1
      case sites.families.APIPHIM: return sites.adapter(family); // https://motchill.garden/
      case sites.families.DOO: return sites.adapter(family); // https://motchillkd.net/, https://motchillsc.mom/
      case sites.families.MYUI: return sites.adapter(family); // https://motchillv.fun/
      case sites.families.CHIBIFLIX: return sites.adapter(family); // https://motchillfv.help/
      case sites.families.WRAPPER: return sites.adapter(family); // Chờ iframe gửi metadata phim đã xác minh.
      default: return null; // Không tạo lịch sử từ iframe QC hoặc trang chưa biết.
    }
  }
  function poll() {
    const adapter = selectHistoryAdapter();
    const media = bridge.poll();
    if (pendingSelection && pendingSelection.pageUrl !== location.href) {
      const sameRevivePath = sites.detect() === sites.families.NEXT_REVIVE
        && sites.url(pendingSelection.pageUrl)?.pathname === location.pathname;
      if (!sameRevivePath) clearPendingResume();
    }
    // A server can change its selected CSS before the old stream is replaced.
    // Do not resume or record target-language progress on that old stream.
    if (pendingSelection) return;
    if (sites.isPrepared(media)) {
      if (attached) { detach(); attached = null; activeKey = ''; currentInfo = null; }
      return;
    }
    let info = adapter?.read();
    // The top document retains its old framework data while a managed page owns
    // playback. Prefer the live bridge metadata only for the current exact route.
    const remoteInfo = media?.state?.page;
    const remoteUrl = sites.url(remoteInfo?.url);
    const remoteRoute = remoteUrl && remoteInfo && sites.route(remoteUrl.href, remoteInfo.family);
    const outerRoute = remoteInfo && sites.route(location.href, remoteInfo.family);
    const epMatch = (infoKey, parsedRoute, family) => {
      const routeKey = parsedRoute && sites.episodeKey(parsedRoute.episode);
      return infoKey === routeKey || (family === sites.families.NEXT_REVIVE && infoKey === 'full' && routeKey === 'ep:1');
    };
    if (media?.frame?.dataset.mcManaged === 'episode' && media.frame.dataset.mcRole === 'current'
      && remoteUrl?.origin === location.origin && remoteUrl.pathname === location.pathname
      && remoteRoute && outerRoute && epMatch(remoteInfo.episodeKey, remoteRoute, remoteInfo.family)
      && epMatch(remoteInfo.episodeKey, outerRoute, remoteInfo.family)) info = { ...remoteInfo, url: location.href };
    if (!info && sites.detect() === sites.families.WRAPPER && bridge.state()?.direct) info = bridge.state().page;
    if (info && media?.state?.page && !sites.sameEpisode(info, media.state.page)) info = null;
    if (!info || !media || !sites.url(info.url) || !sites.isMotchill(sites.url(info.url).hostname)) {
      if (attached) { detach(); attached = null; activeKey = ''; currentInfo = null; }
      return;
    }
    // Wrapper/frame chỉ có một chủ sở hữu lịch sử: top lưu, frame gửi về top.
    if (window.top !== window) return;
    if (media.tagName === 'VIDEO') {
      const source = mediaIdentity(media);
      const epoch = nativeEpoch(media);
      if (nativeBinding?.video === media && !sites.sameEpisode(nativeBinding.info, info)
        && (source === nativeBinding.source && epoch === nativeBinding.epoch || media.readyState < 1)) {
        // SPA hydration may change the route before replacing a reused video's
        // source. Preserve old provenance until that actual media changes.
        detach(); attached = null; activeKey = ''; currentInfo = null;
        return;
      }
      nativeBinding = { video: media, source, info, epoch };
    } else nativeBinding = null;
    const source = mediaIdentity(media);
    const key = [location.href, info.film, info.episodeKey, info.language, source].join('|');
    if (media === attached && key === activeKey) return;
    detach(); attached = media; activeKey = key; currentInfo = info;
    const watchUrl = location.href;
    detach = watch(media, info, () => attached === media && activeKey === key && location.href === watchUrl && mediaIdentity(media) === source
      && media.isConnected && !sites.isPrepared(media) && !bridge.state()?.ad
      // A persistent provider publishes a new server before history's next
      // interval. Old media listeners cannot seek/save that new translation.
      && (!sites.nextProviderState() || sites.sameEpisode(info, sites.read())));
  }
  function watch(video, info, isActive) {
    let ready = false;
    let lastSave = 0;
    let completed = false;
    let restored = false;
    let awaitingSeek = null;
    const events = [];
    const listen = (target, event, fn) => { target.addEventListener(event, fn); events.push(() => target.removeEventListener(event, fn)); };
    const isAd = () => !!video.closest?.('.jw-flag-ads,[data-ad]') || !!video.state?.ad;
    const isPrepared = () => sites.isPrepared(video);
    const startsFromZero = () => video.frame?.dataset.mcStartZero === '1'
      || video.closest?.('[data-mc-start-zero="1"]');
    function start() {
      if (ready || !isActive() || isAd() || isPrepared() || !Number.isFinite(video.duration) || video.duration < MIN_DURATION) return;
      ready = true;
      const saved = savedEpisode(info);
      const similarDuration = !saved?.duration || Math.abs(saved.duration - video.duration) <= Math.max(30, video.duration * .03);
      if (!startsFromZero() && saved && similarDuration && saved.position > MIN_SECONDS && saved.position < video.duration * .95) {
        restored = true;
        if (video.state) awaitingSeek = { target: saved.position, until: Date.now() + 8000 };
        video.currentTime = saved.position;
        // Restoring a position must preserve an explicit Pause. The engine or
        // custom Play owns playback/autoplay; history only owns the seek.
      }
    }
    function save() {
      start();
      if (!ready || !isActive() || isAd() || isPrepared() || !Number.isFinite(video.duration) || video.duration < MIN_DURATION) return;
      const position = Math.floor(video.currentTime);
      if (!Number.isFinite(position)) return;
      // Chờ iframe xác nhận đã tua; bản tin cũ có thể vẫn mang vị trí trước seek.
      // Cho phép lệch nhẹ theo keyframe HLS (±12s) hoặc hết cửa sổ chờ nếu đã qua MIN_SECONDS.
      if (awaitingSeek !== null) {
        const matched = Math.abs(position - awaitingSeek.target) <= 12;
        const expired = Date.now() > awaitingSeek.until && position > MIN_SECONDS;
        if (!matched && !expired) return;
        awaitingSeek = null;
      }
      // Remote iframe xác nhận seek ở bản tin sau; không ghi vị trí 0 đè dữ liệu trước đó.
      if (restored && position <= MIN_SECONDS) return;
      if (completed && position < video.duration * .95 - 30) completed = false;
      if (completed || position < MIN_SECONDS) return;
      lastSave = Date.now();
      if (position >= video.duration * .95) {
        completed = true;
        // Only actual playback creates an episode record. Preloading or reaching
        // the credits must never mark an unchosen next episode as watched.
        upsert({ ...info, finished: !info.next }, position, Math.floor(video.duration));
      } else upsert({ ...info, finished: false }, position, Math.floor(video.duration));
    }
    listen(video, 'loadedmetadata', start);
    listen(video, 'emptied', () => { ready = false; restored = false; awaitingSeek = null; completed = false; });
    listen(video, 'timeupdate', () => { if (Date.now() - lastSave >= 5000) save(); });
    listen(video, 'pause', save);
    listen(video, 'ended', save);
    listen(window, 'pagehide', save);
    listen(document, 'mc-before-server-change', save);
    listen(document, 'visibilitychange', () => { if (document.hidden) save(); });
    start();
    return () => { events.forEach((off) => off()); };
  }

  // Chỉ vô hiệu hóa key thiếu định danh phim của đúng tập trên source đã biết.
  // Không quét/xóa toàn bộ storage, không xóa key của tập khác hoặc ID toàn cục.
  // Xóa sau ready là quá muộn: native đã giữ bản sao currentPosition trong closure.
  function clearLegacyPosition(choice) {
    const family = sites.detect();
    switch (family) {
      case sites.families.CLASSIC: case sites.families.OPHIM: break;
      default: return;
    }
    const info = sites.adapter(family).read();
    if (!info?.film || !/^ep:\d+$/.test(info.episodeKey)) return;
    const choices = choice?.matches?.('.streaming-server[data-id]')
      ? [choice] : document.querySelectorAll('.streaming-server[data-id]');
    for (const node of choices) {
      const id = node.dataset.id;
      if (!node.isConnected || !/^\d+$/.test(id) || sites.episodeKey(id) !== info.episodeKey) continue;
      try { localStorage.removeItem('OPCMS-PlayerPosition-' + id); } catch (_) { /* Storage may be denied. */ }
    }
  }
  const PENDING_KEY = 'motchill-history-pending-v1';
  const FETCH_TIMEOUT = 10000;
  let pendingSelection = null;
  let pendingNotice = null;
  function clearPendingResume() {
    try { sessionStorage.removeItem(PENDING_KEY); } catch (_) {}
    if (pendingSelection?.node) delete pendingSelection.node.dataset.mcHistoryResume;
    pendingSelection = null;
    pendingNotice?.remove(); pendingNotice = null;
  }
  function pendingMessage(node, text, retry) {
    if (!node?.isConnected) node = sites.translationServers(document, sites.detect())[0]?.node;
    if (!pendingNotice?.isConnected) {
      pendingNotice = document.createElement('div'); pendingNotice.className = 'mh-resume-selection';
      pendingNotice.setAttribute('role', 'status');
      pendingNotice.style.cssText = 'padding:8px 12px;margin:8px 0;background:#242424;color:white;font:14px sans-serif';
      (node?.closest('.tip-change-server,#playeroptions,.apx-flat-subtabs,.player-controls') || node?.parentElement)?.after(pendingNotice);
    }
    pendingNotice.replaceChildren(document.createTextNode(text));
    if (retry) {
      const button = document.createElement('button'); button.type = 'button'; button.textContent = 'Thử lại';
      button.addEventListener('click', retry); pendingNotice.append(' ', button);
    }
  }
  function mediaIdentity(video) { return video?.state?.mediaId || video?.currentSrc || video?.src || ''; }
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
    if (provider && provider.frame === video?.frame && provider.frame.dataset.mcProviderFile
      && sites.mediaSourceMatches(source, provider.frame.dataset.mcProviderFile)
      && sites.mediaSourceMatches(new URL('/embed/' + provider.episode.id, provider.source).href, target)) return true;
    // A newly navigated embed is different from a persistent playlist change.
    // Its authenticated session URL proves the selected provider, even when
    // the reported mediaId/mediaSource is the provider's direct CDN playlist.
    if (video?.frame && video.frame.src === video.session?.src && sites.mediaSourceMatches(video.frame.src, target)) return true;
    return [source, mediaIdentity(video), ...lineage].some((value) => sites.mediaSourceMatches(value, target));
  }
  document.addEventListener('click', (event) => {
    if (!pendingSelection) return;
    const differentServer = sites.translationServers(document, sites.detect()).some((choice) =>
      choice.node !== pendingSelection.node && choice.node.contains(event.target));
    if (differentServer) clearPendingResume();
  }, true);
  function resumeUrl(show) {
    const local = show.sources?.[location.hostname]?.[episodeSlot(show)]
      || (!show.language && show.sources?.[location.hostname]?.[show.episodeKey]);
    if (local) {
      const localUrl = sites.url(local, location.href);
      if (localUrl?.origin === location.origin && sites.route(localUrl.href)) return localUrl.href;
    }
    const last = sites.url(show.url);
    if (last && last.origin === location.origin && sites.route(last.href)) return last.href;
    // A route alone does not prove its language or remake identity. Use only
    // actual catalog/watch entries with compatible metadata and translation.
    for (const entry of sites.readCatalog(document, location.href)) {
      if (entry.isWatch && sites.sameFilm(show, entry) && entry.episodeKey === show.episodeKey
        && (!show.language || entry.language === show.language)) return entry.url;
    }
    return null;
  }
  function hasFilmConflict(a, b) {
    if (!a || !b) return true;
    const seasonOf = (item) => item.season || sites.normalize([item.title, item.originalTitle, item.slug].filter(Boolean).join(' ')).match(/(?:^|-)(?:phan|season|part)-(\d{1,3})(?:-|$)/)?.[1] || '';
    const sa = seasonOf(a);
    const sb = seasonOf(b);
    if (sa && sb && String(sa) !== String(sb)) return true;
    if (a.year && b.year && String(a.year) !== String(b.year)) return true;
    return ['imdb', 'tmdb'].some((k) => a.externalIds?.[k] && b.externalIds?.[k] && a.externalIds[k] !== b.externalIds[k]);
  }
  function candidateMatches(show, cand) {
    if (hasFilmConflict(show, cand)) return false;
    if (sites.sameFilm(show, cand)) return true;
    const st = sites.normalize(show.title);
    const ct = sites.normalize(cand.title);
    const so = sites.normalize(show.originalTitle);
    const co = sites.normalize(cand.originalTitle);
    return !!((st && ct && st === ct) || (so && co && so === co));
  }
  function verifiedSameFilm(show, detail) {
    if (!detail || hasFilmConflict(show, detail)) return false;
    if (sites.sameFilm(show, detail)) return true;
    // Nếu khác slug, chỉ nhận khi không mâu thuẫn tên gốc và khớp chặt tên + năm + mùa.
    const so = sites.normalize(show.originalTitle);
    const doTitle = sites.normalize(detail.originalTitle);
    if (so && doTitle && so !== doTitle) return false;
    const st = sites.normalize(show.title);
    const dt = sites.normalize(detail.title);
    return !!(show.year && detail.year && String(show.year) === String(detail.year)
      && String(show.season || '') === String(detail.season || '') && st && dt && st === dt);
  }
  function pickEpisode(episodes, show) {
    const list = Array.isArray(episodes) ? episodes : [];
    const exact = list.find((ep) => ep.episodeKey === show.episodeKey && (!show.language || ep.language === show.language));
    if (exact) return exact;
    return null;
  }
  async function fetchDoc(targetUrl, signal) {
    const target = sites.url(targetUrl, location.href);
    if (!target || target.origin !== location.origin) throw new Error('cross-origin-blocked');
    const controller = new AbortController();
    const makeErr = (msg, name) => {
      try { return new DOMException(msg, name); } catch (e) { const err = new Error(msg); err.name = name; return err; }
    };
    const timer = setTimeout(() => controller.abort(makeErr('Quá thời gian chờ', 'TimeoutError')), FETCH_TIMEOUT);
    const onAbort = () => controller.abort(signal.reason || makeErr('Đã hủy', 'AbortError'));
    if (signal) {
      if (signal.aborted) { clearTimeout(timer); throw signal.reason || makeErr('Đã hủy', 'AbortError'); }
      signal.addEventListener('abort', onAbort, { once: true });
    }
    try {
      const response = await fetch(target.href, { signal: controller.signal, credentials: 'same-origin' });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      if (response.url && sites.url(response.url)?.origin !== location.origin) throw new Error('cross-origin-redirect-blocked');
      const html = await response.text();
      return new DOMParser().parseFromString(html, 'text/html');
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
    }
  }
  function rankCandidates(show, list) {
    const unique = new Map();
    for (const item of list) {
      if (!item?.url || !candidateMatches(show, item)) continue;
      if (!unique.has(item.url)) unique.set(item.url, item);
    }
    return [...unique.values()].sort((a, b) => (sites.sameFilm(show, b) ? 1 : 0) - (sites.sameFilm(show, a) ? 1 : 0));
  }
  async function resolveShow(show, signal) {
    const immediate = resumeUrl(show);
    if (immediate) return { status: 'found', url: immediate };
    const candidates = [...rankCandidates(show, sites.readCatalog(document, location.href))];
    if (!candidates.length) {
      const family = sites.detect();
      for (const query of [show.title, show.originalTitle].filter(Boolean)) {
        if (family === sites.families.NEXT_REVIVE) {
          try {
            const apiUrl = new URL('/api/hub/search', location.origin);
            apiUrl.searchParams.set('q', query);
            apiUrl.searchParams.set('page', '1');
            apiUrl.searchParams.set('page_size', '24');
            const res = await fetch(apiUrl.href, { signal, credentials: 'same-origin' });
            if (res.ok) {
              const payload = await res.json();
              const items = Array.isArray(payload?.items) ? payload.items : [];
              const mapped = items.filter((item) => item && typeof item.slug === 'string' && item.slug).map((item) => ({
                url: new URL('/phim/' + encodeURIComponent(item.slug), location.origin).href,
                slug: item.slug,
                film: sites.filmSlug(item.slug),
                title: String(item.title || ''),
                originalTitle: String(item.origin_name || ''),
                year: item.year ? String(item.year) : '',
                isWatch: false,
              }));
              candidates.push(...rankCandidates(show, mapped));
              if (candidates.length) break;
            }
          } catch (e) { if (e?.name === 'AbortError') throw e; }
        }
        const queryUrl = sites.searchUrl(query, undefined, location.href, document);
        if (!queryUrl) continue;
        const searchDoc = await fetchDoc(queryUrl, signal);
        candidates.push(...rankCandidates(show, sites.readCatalog(searchDoc, queryUrl)));
        if (candidates.length) break;
      }
    }
    let matchedDetail = null;
    for (const cand of candidates.slice(0, 3)) {
      const detailDoc = await fetchDoc(cand.url, signal);
      let detail = sites.readDetail(detailDoc, cand.url);
      if (!verifiedSameFilm(show, detail)) continue;
      matchedDetail = detail;
      let episode = pickEpisode(detail.episodes, show);
      if (!episode && !detail.isWatch && detail.episodes.length > 0) {
        const probeEp = detail.episodes.find((ep) => ep.episodeKey === show.episodeKey) || detail.episodes[0];
        const watchDoc = await fetchDoc(probeEp.url, signal);
        const watchDetail = sites.readDetail(watchDoc, probeEp.url);
        if (verifiedSameFilm(show, watchDetail)) {
          episode = pickEpisode(watchDetail.episodes, show);
          if (episode) return { status: 'found', url: episode.url, detailUrl: detail.url, detail: watchDetail };
        }
      }
      if (episode) return { status: 'found', url: episode.url, detailUrl: detail.url, detail };
    }
    if (matchedDetail) {
      if (!matchedDetail.episodes.length) return { status: 'needs-hydration', detailUrl: matchedDetail.url, detail: matchedDetail };
      return { status: 'missing-episode', detailUrl: matchedDetail.url, detail: matchedDetail,
        searchUrl: sites.searchUrl(show.title || show.originalTitle || show.slug, null, location.href, document) };
    }
    return { status: 'not-found', searchUrl: sites.searchUrl(show.title || show.originalTitle || show.slug, null, location.href, document) };
  }
  function go(targetUrl) {
    const target = sites.url(targetUrl, location.href);
    if (target && target.origin === location.origin) location.assign(target.href);
  }
  function setPendingResume(show, detailUrl) {
    try {
      sessionStorage.setItem(PENDING_KEY, JSON.stringify({
        origin: location.origin, detailUrl, expiresAt: Date.now() + 60000,
        show: { slug: show.slug, film: show.film, title: show.title, originalTitle: show.originalTitle,
          year: show.year, season: show.season, externalIds: show.externalIds, aliases: show.aliases,
          episodeKey: show.episodeKey, language: show.language },
      }));
    } catch (e) {}
  }
  function checkPendingResume() {
    if (window.top !== window || location.pathname === '/') return;
    let pending;
    try { pending = JSON.parse(sessionStorage.getItem(PENDING_KEY) || 'null'); } catch (e) { pending = null; }
    if (!pending) return;
    if (pending.origin !== location.origin || (!pendingSelection && (pending.expiresAt || 0) <= Date.now())) {
      clearPendingResume();
      return;
    }
    const detail = sites.readDetail(document, location.href);
    if (!detail || !verifiedSameFilm(pending.show, detail)) return;
    const match = pickEpisode(detail.episodes, pending.show);
    if (match) {
      const target = sites.url(match.url);
      if (!target || target.origin !== location.origin) return;
      if (target.pathname !== location.pathname || target.search !== location.search) {
        if (sites.detect() === sites.families.NEXT_REVIVE && target.pathname === location.pathname) {
          const epLink = [...document.querySelectorAll('a[href*="/xem-phim/"]')].find((a) => !a.closest('.mh-continue') && sites.url(a.getAttribute('href'))?.href === target.href);
          if (epLink) {
            if (!pending.show.language || sites.read()?.language === pending.show.language) clearPendingResume();
            epLink.click(); return;
          }
        }
        if (!pending.show.language) clearPendingResume();
        go(target.href); return;
      }
      const current = sites.read();
      if (!current || current.episodeKey !== pending.show.episodeKey) return;
      const media = bridge.poll();
      if (pendingSelection) {
        const selected = pendingSelection;
        const changed = mediaIdentity(media) !== selected.previous
          || selected.epoch != null && media?.tagName === 'VIDEO' && nativeEpoch(media) !== selected.epoch;
        const confirmed = !selected.expectedSource || verifiedMediaSource(media, selected.expectedSource);
        if (current.language === pending.show.language && mediaIdentity(media) && changed && confirmed
          && media.readyState >= 1 && Number.isFinite(media.duration) && media.duration >= MIN_DURATION) {
          clearPendingResume(); return;
        }
        if (!selected.failed && Date.now() > selected.until) {
          selected.failed = true;
          pendingMessage(selected.node, 'Chưa tải được bản dịch đã lưu. Hãy thử lại hoặc chọn server khác.', () => {
            const nextChoice = sites.translationServers(document, sites.detect()).find((choice) => choice.language === pending.show.language);
            if (!nextChoice) { pendingMessage(selected.node, 'Trang hiện chưa có server của bản dịch đã lưu. Hãy chọn server khác.'); return; }
            delete selected.node.dataset.mcHistoryResume;
            selected.node = nextChoice.node; selected.node.dataset.mcHistoryResume = '1';
            selected.failed = false; selected.until = Date.now() + 20000;
            const currentMedia = bridge.poll();
            selected.previous = mediaIdentity(currentMedia);
            selected.epoch = currentMedia?.tagName === 'VIDEO' ? nativeEpoch(currentMedia) : null;
            selected.expectedSource = sites.url(nextChoice.source || nextChoice.node.dataset.link || nextChoice.node.dataset.src)?.href || '';
            selected.node.click();
            pendingMessage(selected.node, 'Đang mở bản dịch đã lưu…');
          });
        }
        return;
      }
      if (!pending.show.language || current.language === pending.show.language) { clearPendingResume(); return; }
      const choices = sites.translationServers(document, current.family).filter((choice) => choice.language === pending.show.language);
      const choice = choices.find((item) => item.selected) || choices[0];
      const targetSource = choice && sites.url(choice.source || choice.node.dataset.link || choice.node.dataset.src)?.href;
      if (!choice || !mediaIdentity(media) && !targetSource) return;
      pendingSelection = { previous: mediaIdentity(media), epoch: media?.tagName === 'VIDEO' ? nativeEpoch(media) : null,
        expectedSource: targetSource || '',
        until: Date.now() + 20000, node: choice.node, failed: false, pageUrl: location.href };
      choice.node.dataset.mcHistoryResume = '1';
      if (attached) { detach(); attached = null; activeKey = ''; currentInfo = null; }
      pendingMessage(choice.node, 'Đang mở bản dịch đã lưu…');
      choice.node.click();
    } else if (detail.episodes.length > 0) {
      clearPendingResume();
    }
  }

  let section = null;
  let statusBar = null;
  let rendered = '';
  let activeLookup = null;
  function showStatus(text, actions = []) {
    if (!section?.isConnected) return;
    if (!statusBar || !statusBar.isConnected) {
      statusBar = document.createElement('div');
      statusBar.className = 'mh-status';
      statusBar.setAttribute('role', 'status');
      const row = section.querySelector('.mh-row');
      if (row) section.insertBefore(statusBar, row); else section.append(statusBar);
    }
    statusBar.replaceChildren();
    const msg = document.createElement('span');
    msg.textContent = text;
    statusBar.append(msg);
    for (const act of actions) {
      if (act.href) {
        const a = document.createElement('a');
        a.className = act.className || 'mh-action';
        a.href = act.href;
        a.textContent = act.label;
        statusBar.append(a);
      } else if (act.onClick) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = act.className || 'mh-action';
        btn.textContent = act.label;
        btn.addEventListener('click', act.onClick);
        statusBar.append(btn);
      }
    }
  }
  function clearStatus() {
    statusBar?.remove();
    statusBar = null;
  }
  async function openCrossOriginResume(show) {
    activeLookup?.abort();
    const controller = new AbortController();
    activeLookup = controller;
    const label = show.title || show.slug;
    showStatus(`Đang tìm "${label}" trên ${location.hostname}...`, [
      { label: 'Hủy', className: 'mh-cancel', onClick: () => { controller.abort(); if (activeLookup === controller) activeLookup = null; showStatus('Đã hủy tìm phim.', [{ label: 'Đóng', className: 'mh-dismiss', onClick: clearStatus }]); } },
    ]);
    try {
      const result = await resolveShow(show, controller.signal);
      if (controller.signal.aborted || activeLookup !== controller) return;
      activeLookup = null;
      if (result.status === 'found') {
        if (show.language) setPendingResume(show, result.url);
        showStatus(`Đang mở trên ${location.hostname}...`, [{ label: 'Mở ngay', className: 'mh-target-link', href: result.url }]);
        go(result.url);
      } else if (result.status === 'needs-hydration') {
        setPendingResume(show, result.detailUrl);
        showStatus(`Đang mở trang phim trên ${location.hostname}...`, [{ label: 'Mở trang phim', className: 'mh-detail-link', href: result.detailUrl }]);
        go(result.detailUrl);
      } else if (result.status === 'missing-episode') {
        const actions = [{ label: 'Mở trang phim', className: 'mh-detail-link', href: result.detailUrl }];
        if (result.searchUrl) actions.push({ label: 'Tìm trên trang', className: 'mh-search-link', href: result.searchUrl });
        actions.push({ label: 'Đóng', className: 'mh-dismiss', onClick: clearStatus });
        showStatus(`Đã thấy "${label}" nhưng chưa có đúng tập/bản dịch trên ${location.hostname}.`, actions);
      } else {
        const actions = [];
        if (result.searchUrl) actions.push({ label: `Tìm "${label}" trên ${location.hostname}`, className: 'mh-search-link', href: result.searchUrl });
        actions.push({ label: 'Đóng', className: 'mh-dismiss', onClick: clearStatus });
        showStatus(`Không tìm thấy đúng phim khớp trên ${location.hostname}.`, actions);
      }
    } catch (err) {
      if (controller.signal.aborted || activeLookup !== controller) return;
      activeLookup = null;
      const searchFallback = sites.searchUrl(show.title || show.originalTitle || show.slug, null, location.href, document);
      const isTimeout = err?.name === 'TimeoutError';
      const actions = [{ label: 'Thử lại', className: 'mh-retry', onClick: () => openCrossOriginResume(show) }];
      if (searchFallback) actions.push({ label: 'Tìm trên trang', className: 'mh-search-link', href: searchFallback });
      actions.push({ label: 'Đóng', className: 'mh-dismiss', onClick: clearStatus });
      showStatus(`${isTimeout ? 'Hết thời gian chờ' : 'Không tải được dữ liệu'} khi tìm "${label}" trên ${location.hostname}.`, actions);
    }
  }
  function isMountedAt(el, mount) {
    if (!el?.isConnected || !mount?.anchor) return false;
    return mount.position === 'before'
      ? el.nextElementSibling === mount.anchor
      : el.parentElement === mount.anchor && mount.anchor.firstElementChild === el;
  }
  function clearFixedHeader(el) {
    if (!el?.isConnected || typeof el.getBoundingClientRect !== 'function') return;
    let headerBottom = 0;
    for (const h of document.querySelectorAll('header,.apx-site-header,.myui-header__top,.head-main-nav')) {
      const pos = getComputedStyle(h).position;
      if (pos !== 'fixed' && pos !== 'sticky') continue;
      const r = h.getBoundingClientRect();
      if (r.height > 0 && r.height < 220 && r.top <= 4) headerBottom = Math.max(headerBottom, r.bottom);
    }
    if (!headerBottom) { el.style.marginTop = ''; return; }
    const currentOffset = parseFloat(el.style.marginTop || '0') || 0;
    const baseTop = el.getBoundingClientRect().top + (window.scrollY || 0) - currentOffset;
    if (baseTop < headerBottom + 8) el.style.marginTop = Math.ceil(headerBottom + 8 - baseTop) + 'px';
    else el.style.marginTop = '';
  }
  function ensureStyle() {
    if (!style.isConnected) (document.head || document.documentElement).append(style);
  }
  function renderHistory() {
    ensureStyle();
    if (window.top !== window || location.pathname !== '/' || storageError) {
      activeLookup?.abort(); activeLookup = null; clearStatus();
      section?.remove(); section = null; rendered = ''; return;
    }
    const shows = db.shows.filter((s) => !s.finished).slice(0, MAX_SHOWS);
    const signature = location.hostname + JSON.stringify(shows);
    if (!shows.length) { section?.remove(); section = null; rendered = ''; return; }
    const mount = sites.homeMount();
    if (!mount) return;
    const mounted = isMountedAt(section, mount);
    if (mounted && signature === rendered) { clearFixedHeader(section); return; }
    if (!section) {
      section = document.createElement('section'); section.id = 'dang-xem-do'; section.className = 'mh-continue';
    }
    if (!mounted) {
      if (mount.position === 'before') mount.anchor.before(section); else mount.anchor.prepend(section);
    }
    clearFixedHeader(section);
    if (section.isConnected && signature === rendered && section.querySelector('.mh-row')) return;
    const preservedStatus = statusBar?.isConnected ? statusBar : null;
    section.replaceChildren();
    const heading = document.createElement('h2'); heading.textContent = 'Đang xem dở'; section.append(heading);
    if (preservedStatus) section.append(preservedStatus);
    const row = document.createElement('div'); row.className = 'mh-row'; section.append(row);
    for (const show of shows) {
      const card = document.createElement('article'); card.className = 'mh-card';
      const link = document.createElement('a'); const target = resumeUrl(show);
      if (target) {
        link.href = target;
        if (show.language) link.addEventListener('click', () => setPendingResume(show, target));
      } else {
        link.href = sites.searchUrl(show.title || show.originalTitle || show.slug, null, location.href, document) || '#dang-xem-do';
        link.addEventListener('click', (event) => {
          event.preventDefault();
          openCrossOriginResume(show);
        });
      }
      const poster = sites.url(show.poster);
      if (poster) { const img = document.createElement('img'); img.src = poster.href; img.alt = ''; img.loading = 'lazy'; link.append(img); }
      const title = document.createElement('strong'); title.textContent = show.title || show.slug; link.append(title);
      if (show.duration > 0) {
        const progress = document.createElement('progress'); progress.max = show.duration; progress.value = Math.min(show.position || 0, show.duration);
        progress.setAttribute('aria-label', 'Tiến độ xem'); progress.style.width = '100%'; link.append(progress);
      }
      const remaining = show.position > 0 ? `còn ${Math.max(0, Math.ceil(((show.duration || 0) - show.position) / 60))} phút` : 'chưa xem';
      const note = document.createElement('span'); note.textContent = `${show.episode || ''} · ${remaining}${target ? ' · ' + new URL(target).hostname : ' · tìm trên ' + location.hostname}`; link.append(note);
      const close = document.createElement('button'); close.type = 'button'; close.textContent = '×'; close.setAttribute('aria-label', 'Xóa lịch sử ' + (show.title || show.slug)); close.addEventListener('click', () => remove(show.id));
      card.append(link, close); row.append(card);
    }
    rendered = signature;
  }
  const menuNav = () => document.querySelector('.phoneContent .main-menu,.apx-primary-nav,.head-main-nav ul,.myui-header__menu,header nav,.main-menu,#main_header,.main-header ul');
  function addMenu() {
    if (window.top !== window || document.querySelector('.mh-menu')) return;
    const nav = menuNav();
    if (!nav) return;
    const link = document.createElement('a'); link.className = 'mh-menu'; link.href = '/?lich-su#dang-xem-do'; link.textContent = 'LỊCH SỬ XEM';
    if (/^(UL|OL)$/.test(nav.tagName)) { const li = document.createElement('li'); li.append(link); nav.append(li); } else nav.append(link);
  }
  const style = document.createElement('style');
  style.id = 'mh-style';
  style.textContent = `.mh-continue{box-sizing:border-box;width:100%;max-width:1200px;margin:12px auto 20px;padding:12px;border-radius:8px;color:#fff;background:#171717;position:relative;z-index:1;overflow:hidden}.mh-continue h2{font:600 18px/1.3 sans-serif;margin:0 0 10px}.mh-status{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:0 0 10px;padding:8px 10px;border-radius:6px;background:#242424;font:13px/1.4 sans-serif;color:#eee}.mh-status a,.mh-status button{padding:4px 10px;border-radius:4px;border:1px solid #555;background:#333;color:#fff;font:12px sans-serif;text-decoration:none;cursor:pointer}.mh-row{display:flex;gap:12px;overflow-x:auto;-webkit-overflow-scrolling:touch;scroll-snap-type:x proximity}.mh-card{position:relative;flex:0 0 132px;scroll-snap-align:start}.mh-card a{display:block;color:inherit;text-decoration:none}.mh-card img{display:block;width:100%;height:186px;object-fit:cover;border-radius:6px}.mh-card strong,.mh-card span{display:block;margin:6px 0;font:13px/1.35 sans-serif}.mh-card span{font-size:12px;color:#bbb}.mh-card button{position:absolute;top:4px;right:4px;min-width:28px;min-height:28px;line-height:1;border:0;border-radius:50%;background:#222d;color:#fff;font-size:20px;cursor:pointer}.mh-menu{color:inherit;white-space:nowrap;padding:8px}@media (min-width:640px){.mh-continue{margin:16px auto 24px;padding:16px}.mh-continue h2{font-size:21px;margin-bottom:12px}.mh-row{gap:14px}.mh-card{flex:0 0 150px}.mh-card img{height:210px}.mh-card strong{font-size:14px}}`;
  let recoverQueued = false;
  function scheduleRecover() {
    if (recoverQueued) return;
    recoverQueued = true;
    queueMicrotask(() => {
      recoverQueued = false;
      ensureStyle();
      checkPendingResume();
      renderHistory();
      addMenu();
      poll();
    });
  }
  function ready() {
    ensureStyle();
    loaded.then(() => {
      checkPendingResume(); poll(); clearLegacyPosition(); renderHistory(); addMenu();
      if (typeof MutationObserver === 'function' && document.documentElement) {
        new MutationObserver(() => {
          const needsMount = location.pathname === '/' && db.shows.some((s) => !s.finished)
            && (!section?.isConnected || !isMountedAt(section, sites.homeMount()));
          const needsMenu = !document.querySelector('.mh-menu') && !!menuNav();
          let hasPending = false;
          try { hasPending = !!sessionStorage.getItem(PENDING_KEY); } catch (_) {}
          if (!style.isConnected || needsMount || needsMenu || hasPending) scheduleRecover();
        }).observe(document.documentElement, { childList: true, subtree: true });
      }
      window.addEventListener('popstate', scheduleRecover);
      window.addEventListener('resize', () => clearFixedHeader(section));
      setInterval(() => { checkPendingResume(); poll(); clearLegacyPosition(); renderHistory(); addMenu(); }, 1000);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready, { once: true }); else ready();
  const refresh = () => loaded.then(async () => {
    if (!storageError) { try { db = await readDB() || db; renderHistory(); } catch (error) { console.warn('[Motchill history] Không đọc được cập nhật từ tab khác.', error); } }
  });
  window.addEventListener('pageshow', refresh);
  window.addEventListener('focus', refresh);
  setInterval(refresh, 15000);
  // END MOTCHILL ENTRY
  });
});
})();