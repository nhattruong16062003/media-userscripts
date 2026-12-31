// ==UserScript==
// @name         Motchill - lịch sử xem
// @namespace    motchill-history
// @version      7.2.0
// @author       zic
// @description  Nhớ chỗ đang xem của từng phim trên Motchill (mọi tên miền): mở lại là tự tua về chỗ cũ, trang chủ có hàng "Đang xem dở".
// @homepageURL  https://github.com/nhattruong16062003/media-userscripts/tree/main/motchill
// @supportURL   https://github.com/nhattruong16062003/media-userscripts/issues
// @downloadURL  https://raw.githubusercontent.com/nhattruong16062003/media-userscripts/refs/heads/main/motchill/history/motchill-history.user.js
// @updateURL    https://raw.githubusercontent.com/nhattruong16062003/media-userscripts/refs/heads/main/motchill/history/motchill-history.user.js
// @include      /^https?:\/\/[^\/?#]*motchill[^\/?#]*\//
// @match        https://motchillsa.com/*
// @match        https://motchilltu.com/*
// @match        https://tiktok.phimhdc.com/embed/*
// @match        https://play.streamxemphimhd.site/video/*
// @match        https://fcloud.live/cinema/*
// @match        https://player.phimapi.com/player/*
// @match        https://maztoycdn.xyz/watch/*
// @match        https://player.cbplay.cc/embed/*
// @match        https://player.cloudbeta.win/embed/*
// @match        https://cdn.loadvid.com/videos/play/*
// @match        https://embed13.streamc.xyz/*
// @match        https://*.streamc.xyz/embed.php*
// @match        https://*.streamvsmov.com/video/*
// @match        https://api.phimhay.lat/player*
// @match        https://playembed.vip/player/*
// @match        https://vn2data.com/play/*
// @match        https://api.clubc.live/embed/*
// @match        https://motphimapi.top/embed/*
// @match        https://embeddi.site/e/*
// @run-at       document-start
// @grant        GM.getValue
// @grant        GM.setValue
// @grant        GM.listValues
// ==/UserScript==

(() => {
  // shared/bridge/parent-origin.js
  function referrerOrigin(win) {
    let origin;
    try {
      origin = new URL(win.document.referrer).origin;
    } catch {
      return "";
    }
    if (origin !== win.location.origin || win.parent === win) return origin;
    try {
      return win.parent.location.origin === origin ? origin : "";
    } catch {
      return "";
    }
  }

  // shared/bridge/ownership.js
  function runFamily(win, { family, feature, isSiteURL, isFrameURL, isFrameOrigin = () => false }, start2) {
    const tag = "media-userscripts-owner-v1";
    let active = false, disposed = false, timer = 0, blankTimer = 0, blankTicks = 0;
    const challenge = Array.from(
      win.crypto.getRandomValues(new Uint32Array(4)),
      (value) => value.toString(16).padStart(8, "0")
    ).join("");
    const allowed = (value) => {
      try {
        return !!(isSiteURL(value) || isFrameURL(value));
      } catch {
        return false;
      }
    };
    const parentOrigin = () => referrerOrigin(win) || null;
    const ask = () => {
      if (!active && !disposed)
        win.parent.postMessage({ tag, type: "ready", family, feature, challenge }, parentOrigin() || "*");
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
      for (const frame of win.document.querySelectorAll("iframe[src]"))
        if (allowed(frame.src))
          frame.contentWindow?.postMessage({ tag, type: "probe", family, feature }, new URL(frame.src).origin);
      start2();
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
        const frame = [...win.document.querySelectorAll("iframe[src]")].find(
          (node) => node.isConnected && node.contentWindow === event.source
        );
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
    return {
      get active() {
        return active;
      },
      dispose
    };
  }

  // motchill/lib/sites/core/url.js
  function url(value, base = location.href) {
    if (value == null || String(value).trim() === "") return null;
    try {
      const result = new URL(value, base);
      return /^https?:$/.test(result.protocol) ? result : null;
    } catch (e) {
      return null;
    }
  }

  // motchill/lib/sites/core/adapter.js
  var DEFAULTS = {
    supported: true,
    search: null,
    historyInMenu: true,
    episodeInQuery: false,
    fullIsFirstEpisode: false,
    episodeLinks: "",
    servers: {},
    playButton: "",
    nativePlayer: null,
    needsPageLoad: false,
    lockable: false,
    nativeCompletion: false,
    embedFrame: "",
    spaEpisodeLinks: false,
    legacyPositionKey: "",
    directSource: false,
    wrapper: false,
    ads: {},
    watchRoute: () => null,
    detailRoute: () => null
  };
  var FALLBACK_HOME = [
    { selector: "main", position: "prepend" },
    { selector: "body", position: "prepend" }
  ];
  function defineSite(spec) {
    if (!spec.id || typeof spec.detect !== "function") throw new Error("A site adapter needs an id and detect()");
    const home = [...spec.home || [], ...spec.homeFallback === false ? [] : FALLBACK_HOME];
    return Object.freeze({ ...DEFAULTS, ...spec, home });
  }
  function address(value, base) {
    const target = url(value, base);
    if (target) target.pathname = target.pathname.replace(/\/{2,}/g, "/");
    return target;
  }
  function watchRoute(adapter, value, base = location.href) {
    const target = address(value, base);
    return target ? adapter.watchRoute(target) || null : null;
  }
  function detailRoute(adapter, value, base = location.href) {
    const target = address(value, base);
    return target ? adapter.detailRoute(target) || null : null;
  }
  var pathRoute = (pattern) => (target) => {
    const match = target.pathname.match(pattern);
    return match ? { slug: match[1], episode: match[2], path: target.pathname } : null;
  };
  var pathDetail = (pattern, isWatch = false) => (target) => {
    const match = target.pathname.match(pattern);
    return match ? { slug: match[1], path: target.pathname, isWatch } : null;
  };

  // motchill/lib/sites/core/hosts.js
  var shards = (prefix, suffix, count = 30) => Array.from({ length: count }, (_, i) => `${prefix}${i + 1}.${suffix}`);
  var EMBED_PROVIDERS = [
    // HDCPlayer mounts these routes after the site signs the selected server URL.
    {
      hosts: ["tiktok.phimhdc.com"],
      path: /^\/embed\/[a-z0-9_-]{8,64}\/?$/i,
      match: ["https://tiktok.phimhdc.com/embed/*"],
      playerRoutesOnly: true,
      signedPlayer: true
    },
    {
      hosts: ["play.streamxemphimhd.site"],
      path: /^\/video\/[a-f0-9]{32}\/?$/i,
      match: ["https://play.streamxemphimhd.site/video/*"],
      playerRoutesOnly: true,
      signedPlayer: true
    },
    { hosts: ["fcloud.live"], path: /^\/cinema\//, match: ["https://fcloud.live/cinema/*"] },
    { hosts: ["player.phimapi.com"], path: /^\/player\/?$/, match: ["https://player.phimapi.com/player/*"] },
    { hosts: ["maztoycdn.xyz"], path: /^\/watch\//, match: ["https://maztoycdn.xyz/watch/*"] },
    { hosts: ["player.cbplay.cc"], path: /^\/embed\//, match: ["https://player.cbplay.cc/embed/*"] },
    { hosts: ["player.cloudbeta.win"], path: /^\/embed\//, match: ["https://player.cloudbeta.win/embed/*"] },
    { hosts: ["cdn.loadvid.com"], path: /^\/videos\/play\//, match: ["https://cdn.loadvid.com/videos/play/*"] },
    { hosts: ["embed13.streamc.xyz"], path: /^\/.+/, match: ["https://embed13.streamc.xyz/*"] },
    // Stream Panel R25 (JW). Shard numbers rotate per film.
    {
      hosts: ["embed.streamc.xyz", ...shards("embed", "streamc.xyz")],
      path: /^\/embed\.php$/,
      match: ["https://*.streamc.xyz/embed.php*"]
    },
    // VSMOV (JW + origin.js). motchillbi.biz used 23 different shards on 2026-12-22.
    {
      hosts: [...shards("v", "streamvsmov.com"), ...shards("s", "streamvsmov.com")],
      path: /^\/video\//,
      match: ["https://*.streamvsmov.com/video/*"]
    },
    // Relay of motchillhd.io; holds the chosen server in #embed-frame.
    { hosts: ["api.phimhay.lat"], path: /^\/player\/?$/, match: ["https://api.phimhay.lat/player*"] },
    { hosts: ["playembed.vip"], path: /^\/player\//, match: ["https://playembed.vip/player/*"] },
    // JW player of motchillhh.net.
    { hosts: ["vn2data.com"], path: /^\/play\//, match: ["https://vn2data.com/play/*"] },
    // Only a real player route counts: this origin also serves unrelated pages.
    {
      hosts: ["api.clubc.live"],
      path: /^\/embed\/[1-9]\d*\/?$/,
      match: ["https://api.clubc.live/embed/*"],
      playerRoutesOnly: true
    },
    // JW player of motchillv.us (MyUI).
    {
      hosts: ["motphimapi.top"],
      path: /^\/embed\/e\/[a-z0-9_-]{8,128}\/?$/i,
      match: ["https://motphimapi.top/embed/*"],
      playerRoutesOnly: true
    },
    // JW player of motchillqq.com (500phim / Next.js).
    {
      hosts: ["embeddi.site"],
      path: /^\/e\/[a-f0-9]{16,64}\/?$/i,
      match: ["https://embeddi.site/e/*"],
      playerRoutesOnly: true
    }
  ];
  var providerFor = (hostname) => EMBED_PROVIDERS.find((provider) => provider.hosts.includes(hostname));
  var embedHosts = new Set(EMBED_PROVIDERS.flatMap((provider) => provider.hosts));
  var isMotchill = (host) => /(^|\.)[^.]*motchill[^.]*\./i.test(host);
  function isSignedPlayer(target) {
    const provider = providerFor(target.hostname);
    return !!provider?.signedPlayer && target.origin === "https://" + target.hostname && provider.path.test(target.pathname);
  }
  function knownEmbedPage(value = location.href) {
    const parsed = url(value);
    if (!parsed || parsed.username || parsed.password) return false;
    const provider = providerFor(parsed.hostname);
    return provider?.signedPlayer ? isSignedPlayer(parsed) : !!provider?.path.test(parsed.pathname);
  }
  function isPlayerSource(target) {
    if (isMotchill(target.hostname)) return true;
    const provider = providerFor(target.hostname);
    return !!provider && (!provider.playerRoutesOnly || knownEmbedPage(target.href));
  }
  function trustedParentOrigin(value) {
    const parsed = url(value);
    if (!parsed || parsed.username || parsed.password) return "";
    return isMotchill(parsed.hostname) || embedHosts.has(parsed.hostname) ? parsed.origin : "";
  }
  function mediaSourceMatches(actual, expected) {
    const source = url(actual), target = url(expected);
    if (!source || !target || source.username || source.password || target.username || target.password) return false;
    if (source.href === target.href) return true;
    if (isSignedPlayer(source) && source.origin === target.origin && source.pathname === target.pathname && !target.search && !target.hash && !source.hash && source.searchParams.has("et") && [...source.searchParams.keys()].every(
      (key) => /^e[tfkau]$/.test(key) && source.searchParams.getAll(key).length === 1
    ))
      return true;
    if (source.origin === target.origin && source.pathname === target.pathname && isMotchill(source.hostname) && /^\/embed\/\d+\/\d+\/?$/.test(source.pathname))
      return true;
    if (source.origin !== "https://player.phimapi.com" || !/^\/player\/?$/.test(source.pathname) || source.searchParams.getAll("url").length !== 1)
      return false;
    const declared = url(source.searchParams.get("url"));
    return !!declared && !declared.username && !declared.password && declared.href === target.href;
  }

  // motchill/lib/sites/core/dom.js
  var ROLE_ATTR = "data-mc-role";
  var ROLES = Object.freeze({ CURRENT: "current", PREPARED: "prepared" });
  var text = (node) => node ? node.textContent.trim() : "";
  function isPrepared(el) {
    if (!el) return false;
    if (el.state?.prepared || el.state?.role === ROLES.PREPARED) return true;
    const node = el.frame || el;
    return !!(typeof node.closest === "function" && node.closest(`[${ROLE_ATTR}="${ROLES.PREPARED}"]`));
  }
  function visible(el) {
    if (!el?.isConnected || el.closest('[hidden],[aria-hidden="true"]')) return false;
    for (let node = el; node && node.nodeType === 1; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (style.display === "none" || style.visibility === "hidden") return false;
    }
    return true;
  }
  function findVideo(doc = document) {
    return [
      ...doc.querySelectorAll(
        "#player video,#jwplayer video,.jwplayer video,#player-wrapper video,#dooplay_player_response video,video"
      )
    ].find(
      (v) => visible(v) && !isPrepared(v) && !v.closest(
        '.jw-flag-ads,[data-ad],.ads-banner,.apx-trailer-player,#fake_jwplayer,[id*="trailer"],#tvc-container,#tvc-video'
      ) && !/\/wp-content\/ADS\//i.test(v.currentSrc || v.src || v.getAttribute("src") || "")
    ) || null;
  }
  function playerFrames(doc = document, pageUrl = location.href) {
    return [
      ...doc.querySelectorAll(
        "#player iframe,#videoFrame,#embed-frame,#player-wrapper iframe,#dooplay_player_response iframe,#embed-player,.player-ratio iframe,.watch-player-viewport iframe,iframe.watch-player-embed,main iframe,iframe[allowfullscreen]"
      )
    ].filter((el) => {
      const target = url(el.getAttribute("src"), pageUrl);
      return visible(el) && !isPrepared(el) && target && isPlayerSource(target) && !el.closest(".ads-banner,.apx-trailer-player");
    });
  }

  // motchill/lib/sites/core/flight.js
  var flightCache = /* @__PURE__ */ new WeakMap();
  var FLIGHT_LENGTH_TAGS = /* @__PURE__ */ new Set([84, 65, 79, 111, 85, 83, 115, 76, 108, 71, 103, 77, 109, 86]);
  function utf8Encode(value, out) {
    for (let i = 0; i < value.length; i++) {
      let c = value.charCodeAt(i);
      if (c >= 55296 && c < 56320 && i + 1 < value.length) {
        const low = value.charCodeAt(i + 1);
        if (low >= 56320 && low < 57344) {
          c = 65536 + (c - 55296 << 10) + (low - 56320);
          i++;
        }
      }
      if (c >= 55296 && c < 57344) c = 65533;
      if (c < 128) out.push(c);
      else if (c < 2048) out.push(192 | c >> 6, 128 | c & 63);
      else if (c < 65536) out.push(224 | c >> 12, 128 | c >> 6 & 63, 128 | c & 63);
      else out.push(240 | c >> 18, 128 | c >> 12 & 63, 128 | c >> 6 & 63, 128 | c & 63);
    }
  }
  function utf8Decode(bytes, start2, end) {
    const cont = (i) => i < end && (bytes[i] & 192) === 128;
    let out = "", codes = [];
    for (let i = start2; i < end; ) {
      const b = bytes[i];
      let c = 65533, size = 1;
      if (b < 128) c = b;
      else if (b >= 194 && b < 224 && cont(i + 1)) {
        c = (b & 31) << 6 | bytes[i + 1] & 63;
        size = 2;
      } else if (b >= 224 && b < 240 && cont(i + 1) && cont(i + 2)) {
        c = (b & 15) << 12 | (bytes[i + 1] & 63) << 6 | bytes[i + 2] & 63;
        size = 3;
        if (c < 2048 || c >= 55296 && c < 57344) c = 65533;
      } else if (b >= 240 && b < 245 && cont(i + 1) && cont(i + 2) && cont(i + 3)) {
        c = (b & 7) << 18 | (bytes[i + 1] & 63) << 12 | (bytes[i + 2] & 63) << 6 | bytes[i + 3] & 63;
        size = 4;
        if (c < 65536 || c > 1114111) c = 65533;
      }
      codes.push(c);
      i += size;
      if (codes.length >= 4096) {
        out += String.fromCodePoint(...codes);
        codes = [];
      }
    }
    return out + String.fromCodePoint(...codes);
  }
  function flightRows(bytes) {
    const rows = /* @__PURE__ */ new Map(), n = bytes.length;
    const hex = (b) => b >= 48 && b <= 57 || b >= 97 && b <= 102 || b >= 65 && b <= 70;
    const lineEnd = (from) => {
      let i = from;
      while (i < n && bytes[i] !== 10) i++;
      return i;
    };
    let pos = 0;
    while (pos < n) {
      let colon = pos;
      while (colon < n && colon - pos < 16 && hex(bytes[colon])) colon++;
      if (colon === pos || bytes[colon] !== 58) {
        pos = lineEnd(pos) + 1;
        continue;
      }
      const id = String.fromCharCode(...bytes.slice(pos, colon)), tag = bytes[colon + 1];
      if (FLIGHT_LENGTH_TAGS.has(tag)) {
        let cursor = colon + 2, length = 0;
        while (cursor < n && cursor - colon - 2 < 8 && hex(bytes[cursor]))
          length = length * 16 + parseInt(String.fromCharCode(bytes[cursor++]), 16);
        if (cursor === colon + 2 || bytes[cursor] !== 44) {
          pos = lineEnd(colon) + 1;
          continue;
        }
        const start2 = cursor + 1, end2 = start2 + length;
        if (end2 > n) break;
        if (tag === 84) rows.set(id, utf8Decode(bytes, start2, end2));
        pos = end2;
        continue;
      }
      const end = lineEnd(colon + 1);
      try {
        rows.set(id, JSON.parse(utf8Decode(bytes, colon + 1, end)));
      } catch {
      }
      pos = end + 1;
    }
    return rows;
  }
  function nextData(doc = document, pageUrl = location.href) {
    const scripts = [...doc.querySelectorAll("script")].filter(
      (s) => s.textContent.trim().startsWith("self.__next_f.push(")
    );
    const parsedPage = url(pageUrl);
    const path = parsedPage ? parsedPage.pathname + parsedPage.search : "";
    const cacheKey = path + ":" + scripts.length + ":" + (scripts.at(-1)?.textContent.length || 0);
    const cached = flightCache.get(doc);
    if (cached?.key === cacheKey) return cached.pages;
    const pages = [], bytes = [];
    for (const script of scripts) {
      try {
        const arg = script.textContent.trim().slice("self.__next_f.push(".length).replace(/\);?\s*$/, "");
        const entry = JSON.parse(arg);
        if (!Array.isArray(entry) || typeof entry[1] !== "string") continue;
        if (entry[0] === 1) utf8Encode(entry[1], bytes);
        else if (entry[0] === 3) {
          const binary = atob(entry[1]);
          for (let i = 0; i < binary.length; i++) bytes.push(binary.charCodeAt(i));
        }
      } catch (e) {
      }
    }
    const rows = flightRows(bytes);
    let budget = 1e5;
    const resolve = (value, depth = 0, chain = /* @__PURE__ */ new Set()) => {
      if (depth > 60 || --budget < 0) return null;
      if (typeof value === "string" && /^\$[a-f\d]+(?::[^:]+)*$/i.test(value)) {
        if (chain.has(value)) return null;
        const [id, ...path2] = value.slice(1).split(":");
        let target = rows.get(id);
        for (const key of path2) {
          if (key === "props" && Array.isArray(target) && target[0] === "$" && target.length === 4) {
            target = target[3];
            continue;
          }
          if (["__proto__", "prototype", "constructor"].includes(key) || target == null || !Object.hasOwn(target, key))
            return null;
          target = target[key];
        }
        if (target === void 0) return value;
        return resolve(target, depth + 1, /* @__PURE__ */ new Set([...chain, value]));
      }
      if (Array.isArray(value)) return value.map((item) => resolve(item, depth + 1, chain));
      if (value && typeof value === "object")
        return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, resolve(item, depth + 1, chain)]));
      return value;
    };
    for (const raw of rows.values()) {
      try {
        const value = resolve(raw);
        const visit = (v, depth = 0) => {
          if (!v || typeof v !== "object" || depth > 40) return;
          if (v.movie && typeof v.movie === "object" && v.movie.slug || typeof v.movieSlug === "string" && Array.isArray(v.episodes) || typeof v.slug === "string" && (Array.isArray(v.episodes) || v.initialDigits != null && v.name))
            pages.push(v);
          Object.values(v).forEach((x) => visit(x, depth + 1));
        };
        visit(value);
      } catch (e) {
      }
    }
    flightCache.set(doc, { key: cacheKey, pages });
    return pages;
  }

  // motchill/lib/sites/core/text.js
  var normalize = (value) => String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  var translationKey = (value) => {
    const languages = [
      ...new Set(
        (normalize(value).match(/thuyet-minh|long-tieng|vietsub|phu-de/g) || []).map(
          (key) => key === "phu-de" ? "vietsub" : key
        )
      )
    ];
    return languages.length === 1 ? languages[0] : "";
  };
  var cleanOriginal = (value) => String(value || "").replace(/\s+/g, " ").replace(/\s*\(\s*(?:19|20)\d{2}\s*\)\s*$/, "").trim();
  var extractTitleYear = (...values) => {
    for (const v of values) {
      const m = String(v || "").match(/\(\s*(19\d{2}|20\d{2})\s*\)/);
      if (m) return m[1];
    }
    return "";
  };
  var extractSeason = (...values) => {
    const joined = normalize(values.filter(Boolean).join(" "));
    return joined.match(/(?:^|-)(?:phan|season|part)-(\d{1,3})(?:-|$)/)?.[1] || "";
  };
  var safeDecode = (value) => {
    try {
      return decodeURIComponent(value);
    } catch (_) {
      return value;
    }
  };
  function episodeKey(value) {
    const normalized = normalize(value);
    if (/^(?:(?:[a-z]+-)?(?:tap|episode|ep)-|[a-z]-)?(?:full|full-hd|hoan-tat|movie)(?:-(?:sv|src|vs|tm|lt|vietsub|thuyet-minh|long-tieng)-.*|-\d{4,})?$/.test(
      normalized
    ))
      return "full";
    const match = normalized.match(
      /^(?:(?:[a-z]+-)?(?:tap|episode|ep)-|[a-z]-)?0*(\d+)(?:-(?:sv|src|vs|tm|lt|vietsub|thuyet-minh|long-tieng)-.*|-\d{4,})?$/
    );
    return match ? "ep:" + Number(match[1]) : "special:" + normalized;
  }
  function filmSlug(value) {
    return normalize(value).replace(/-(?:thuyet-minh|long-tieng|vietsub)$/, "").replace(/-\d{10}(?:\d{3})?$/, "");
  }

  // motchill/lib/sites/core/servers.js
  var SELECTED_CLASSES = ["btn-success", "btn-active", "active", "is-active", "on"];
  var isMarkedSelected = (node) => node.getAttribute("aria-selected") === "true" || node.getAttribute("aria-pressed") === "true" || SELECTED_CLASSES.some((name) => node.classList.contains(name));
  var serverLabel = (node) => node.getAttribute("data-apx-translation-kind") || node.getAttribute("data-apx-server-label") || text(node.querySelector(".title")) || text(node);
  function labelledServers(doc, selector, { accepts = () => true, labelOf = serverLabel, sourceOf = () => "" } = {}) {
    return [...doc.querySelectorAll(selector || ":not(*)")].filter((node) => !node.closest(".mc-translations")).map((node) => {
      const label = labelOf(node);
      return { node, label, language: translationKey(label) };
    }).filter((entry) => entry.language && accepts(entry.label)).map((entry) => ({ ...entry, selected: isMarkedSelected(entry.node), source: sourceOf(entry.label) }));
  }
  function translationServers(adapter, doc = document, pageUrl) {
    const resolvedUrl = pageUrl || url(doc.URL)?.href || url(doc.location?.href)?.href || location.href;
    return adapter.servers.translations ? adapter.servers.translations(doc, resolvedUrl) : labelledServers(doc, adapter.servers.buttons);
  }
  function currentServerLanguage(adapter, doc, pageUrl) {
    const choices = translationServers(adapter, doc, pageUrl);
    const selected = choices.filter((entry) => entry.selected);
    if (selected.length === 1) return selected[0].language;
    return choices.length === 1 ? choices[0].language : "";
  }

  // motchill/lib/sites/core/reader.js
  var TITLE_SELECTOR = "h1.movie-identity__title,h1.epih1,h1.title:not(:empty),.sheader .data h1,.movie-title,.title-1,.media-name";
  var ORIGINAL_SELECTOR = ".movie-identity__origin,h2.real-name,h2.origtitle,h2.title2,.sheader .extra .tagline,.alias-name";
  var YEAR_SELECTOR = ".origyear,.movie-year,.movie-identity__year,.apx-hero-fact--year,.publish-year,.sheader .date";
  var EPISODE_GROUP = ".list-episode,.tab-pane,.apx-episode-grid,ul,.episodios,.de-eps,.de-type";
  var CARD_SELECTOR = "article,li,.item,.film-item,.movie-card,.apx-card,.myui-vodlist__box,.sw-cover,.sw-item,.h-item,.swiper-slide";
  var episodeNumber = (value) => Number(episodeKey(value).replace("ep:", ""));
  var episodeLabel = (adapter, node, fallback) => adapter.episodeLabel?.(node) || text(node?.querySelector?.(".ep-sort,.media-title")) || text(node) || fallback;
  var withoutSlash = (path) => path.replace(/\/$/, "");
  function structured(doc = document) {
    const nodes = [];
    function collect(value) {
      if (!value || typeof value !== "object") return;
      if (Array.isArray(value)) return value.forEach(collect);
      nodes.push(value);
      if (value["@graph"]) collect(value["@graph"]);
    }
    for (const el of doc.querySelectorAll('script[type="application/ld+json"]')) {
      try {
        collect(JSON.parse(el.textContent));
      } catch (e) {
      }
    }
    return nodes;
  }
  function readTitle(rawTitle, originalTitle) {
    const title = rawTitle.replace(/\s+/g, " ").replace(/^(?:Xem\s+)?Phim\s+/i, "").replace(/\s+(?:[-–]\s*)?(?:Tập\s+\d+|Vietsub|HD|[-|]\s*Motchill).*$/i, "").replace(/\s*\(\s*(?:19|20)\d{2}\s*\)\s*$/, "").replace(/\s*[-–|]\s*$/, "").trim();
    const suffix = " - " + originalTitle;
    return originalTitle && title.toLowerCase().endsWith(suffix.toLowerCase()) ? title.slice(0, -suffix.length).trim() : title;
  }
  function readExternalIds(movie, data, doc) {
    const refs = [
      movie.sameAs,
      movie.identifier,
      data.tmdb?.id && `https://www.themoviedb.org/${data.tmdb.type || "tv"}/${data.tmdb.id}`,
      data.imdb?.id && `https://www.imdb.com/title/${data.imdb.id}`,
      ...[...doc.querySelectorAll('a[href*="imdb.com/title/"],a[href*="themoviedb.org/"]')].map(
        (a) => a.getAttribute("href")
      )
    ].flat();
    const ids = {};
    for (const ref of refs) {
      if (typeof ref !== "string") continue;
      const imdb = ref.match(/imdb\.com\/title\/(tt\d+)/);
      const tmdb = ref.match(/themoviedb\.org\/(tv|movie)\/(\d+)/);
      if (imdb) ids.imdb = imdb[1];
      if (tmdb) ids.tmdb = tmdb[1] + ":" + tmdb[2];
    }
    return ids;
  }
  function readFilm(adapter, slug, doc = document, pageUrl = location.href) {
    const movie = structured(doc).find((n) => ["Movie", "TVSeries"].includes(n["@type"])) || {};
    const source = adapter.filmData?.(slug, doc, pageUrl) || null;
    const data = source?.movie || {};
    let names = {
      title: data.name || movie.name || text(doc.querySelector(TITLE_SELECTOR)) || text(doc.querySelector("h1:not(.apiphim-ads-text):not(:empty)")) || doc.title,
      original: data.origin_name || movie.alternateName || text(doc.querySelector(ORIGINAL_SELECTOR)) || ""
    };
    if (adapter.cleanNames) names = adapter.cleanNames(names, doc);
    const originalTitle = cleanOriginal(names.original);
    const title = readTitle(names.title, originalTitle);
    const yearText = data.publish_year || data.year || text(doc.querySelector(YEAR_SELECTOR)) || adapter.yearText?.(doc) || "";
    return {
      source,
      data,
      title,
      originalTitle,
      year: String(yearText).match(/\b(?:19|20)\d{2}\b/)?.[0] || extractTitleYear(names.title, names.original, doc.title),
      season: extractSeason(title, originalTitle, slug),
      externalIds: readExternalIds(movie, data, doc),
      film: filmSlug(slug),
      poster: doc.querySelector('meta[property="og:image"]')?.getAttribute("content") || adapter.poster?.(doc) || ""
    };
  }
  function linkLanguage(link, doc, variant, data, fallbackLabel = "", adapter) {
    const address2 = url(link?.getAttribute?.("href"), doc?.URL || location.href);
    const named = address2 && adapter?.linkLanguage?.(address2, link);
    if (named) return named;
    const tab = link?.closest?.(".tab-pane");
    const tabLink = tab?.id && [...doc.querySelectorAll("a[href]")].find((a) => a.getAttribute("href") === "#" + tab.id);
    const heading = link?.closest?.(".episodes")?.previousElementSibling;
    const panelId = link?.closest?.(".apx-server-panel[data-apx-server-panel]")?.getAttribute("data-apx-server-panel");
    const panelButton = panelId != null ? doc.querySelector(`[data-apx-server-button="${panelId}"]`) : null;
    const evidence = [
      link?.closest?.(".control-box,.tab-pane,.de-eps")?.getAttribute("data-server"),
      text(link?.querySelector?.(".ver")),
      address2?.searchParams.get("sv"),
      variant?.server,
      panelButton?.getAttribute("data-apx-translation-kind") || panelButton?.getAttribute("data-apx-server-label") || text(panelButton),
      heading?.matches?.(".server-episode-block") ? text(heading) : "",
      text(tabLink),
      data?.lang,
      data?.language,
      fallbackLabel
    ];
    return evidence.map(translationKey).find(Boolean) || "";
  }
  var withoutPadding = (episode) => normalize(episode).replace(/(^|-)0+(?=\d)/g, "$1");
  function currentEpisodeLink(adapter, links, page, route) {
    const target = (a) => url(a.getAttribute("href"), page.href);
    const samePath = links.filter((a) => target(a) && withoutSlash(target(a).pathname) === withoutSlash(page.pathname));
    return samePath.find((a) => target(a).search === page.search) || samePath.find((a) => a.classList.contains("on-air") || a.classList.contains("active")) || samePath[0] || links.find((a) => {
      const other = target(a)?.origin === page.origin && watchRoute(adapter, target(a).href, page.href);
      return other && other.slug === route.slug && withoutPadding(other.episode) === withoutPadding(route.episode);
    });
  }
  function nextEpisodeLink(adapter, links, current2, page, route) {
    if (adapter.currentEpisode && !current2) return null;
    const group = current2?.closest(EPISODE_GROUP) || current2?.parentElement;
    const wanted = episodeNumber(route.episode) + 1;
    for (const node of links) {
      if (group && !group.contains(node)) continue;
      const target = url(node.getAttribute("href"), page.href);
      const parsed = target?.origin === page.origin && watchRoute(adapter, target.href, page.href);
      if (!parsed || parsed.slug !== route.slug || episodeNumber(parsed.episode) !== wanted) continue;
      return {
        path: parsed.path,
        episode: episodeLabel(adapter, node, parsed.episode),
        episodeKey: episodeKey(parsed.episode),
        url: target.href
      };
    }
    return null;
  }
  function readPage(adapter, doc = document, pageUrl = location.href) {
    if (adapter.read) return adapter.read(doc, pageUrl);
    const page = url(pageUrl);
    const route = page && watchRoute(adapter, page.href, page.href);
    if (!route) return null;
    const film = readFilm(adapter, route.slug, doc, page.href);
    const links = [...doc.querySelectorAll(adapter.episodeLinks || ":not(*)")];
    const current2 = adapter.currentEpisode ? adapter.currentEpisode({ doc, page, route, links }) : currentEpisodeLink(adapter, links, page, route);
    const chosen = adapter.selectVariant?.({ doc, page, route, film }) || {
      language: currentServerLanguage(adapter, doc, page.href)
    };
    const episode = chosen.variant?.name || (current2 ? episodeLabel(adapter, current2, route.episode) : route.episode);
    const language = chosen.ambiguous ? "" : chosen.language || linkLanguage(current2, doc, chosen.variant, film.data, episode, adapter);
    const next = chosen.next ? { ...chosen.next, language } : adapter.nextEpisode ? adapter.nextEpisode({ doc, page, route, language }) : nextEpisodeLink(adapter, links, current2, page, route);
    return {
      ...route,
      family: adapter.id,
      title: film.title,
      originalTitle: film.originalTitle,
      year: film.year,
      season: film.season,
      language,
      server: chosen.variant?.server || "",
      externalIds: film.externalIds,
      film: film.film,
      episodeKey: episodeKey(route.episode),
      poster: film.poster,
      episode,
      url: page.href,
      next
    };
  }
  function readDetail(adapter, doc = document, pageUrl = location.href) {
    if (adapter.readDetail) return adapter.readDetail(doc, pageUrl);
    const page = url(pageUrl);
    if (!page) return null;
    const watch = watchRoute(adapter, page.href, page.href);
    const route = watch || detailRoute(adapter, page.href, page.href);
    if (!route) return null;
    const film = readFilm(adapter, route.slug, doc, page.href);
    const episodes = /* @__PURE__ */ new Map();
    const add = (entry) => {
      const key = `${entry.episodeKey}|${entry.language}|${entry.url}`;
      if (!episodes.has(key)) episodes.set(key, entry);
    };
    const isPageAnchor = (raw, target) => raw.trim().startsWith("#") || !!target.hash && target.origin === page.origin && target.pathname === page.pathname && target.search === page.search;
    const filmLinks = (selector) => [...doc.querySelectorAll(selector || ":not(*)")].filter((a) => {
      if (a.closest(".mh-continue")) return false;
      const raw = a.getAttribute("href") || "";
      const target = url(raw, page.href);
      if (!target || target.origin !== page.origin || isPageAnchor(raw, target)) return false;
      return watchRoute(adapter, target.href, page.href)?.slug === route.slug;
    });
    const listed = filmLinks(adapter.detailLinks || adapter.episodeLinks);
    for (const a of listed.length ? listed : filmLinks("a[href]")) {
      const target = url(a.getAttribute("href"), page.href);
      target.hash = "";
      const parsed = watchRoute(adapter, target.href, page.href);
      const episode = episodeLabel(adapter, a, parsed.episode);
      add({
        url: target.href,
        path: parsed.path,
        episode,
        episodeKey: episodeKey(parsed.episode),
        language: linkLanguage(a, doc, null, film.data, episode, adapter)
      });
    }
    for (const entry of adapter.extraEpisodes?.({ doc, page, route, film }) || []) add(entry);
    const thisEpisode = watch && {
      url: page.href,
      path: watch.path,
      episode: watch.episode,
      episodeKey: episodeKey(watch.episode)
    };
    if (watch && !adapter.servers.areRoutes)
      for (const entry of translationServers(adapter, doc, page.href))
        add({ ...thisEpisode, language: entry.language, serverLabel: entry.label });
    if (watch && !episodes.size)
      add({ ...thisEpisode, language: linkLanguage(null, doc, null, film.data, watch.episode) });
    return {
      slug: route.slug,
      film: film.film,
      family: adapter.id,
      title: film.title,
      originalTitle: film.originalTitle,
      year: film.year,
      season: film.season,
      externalIds: film.externalIds,
      poster: film.poster,
      path: route.path,
      url: page.href,
      isWatch: !!watch,
      episodes: [...episodes.values()]
    };
  }
  function cardTitle(a, card) {
    const raw = a.closest(".alias-title,.media-alias-title") ? "" : text(card?.querySelector(".item-title,.media-title")) || a.getAttribute("title") || text(a.querySelector("h2,h3,h4,.title,.name")) || text(a);
    return raw.replace(/\s+/g, " ").trim();
  }
  var cleanCardTitle = (raw) => raw.replace(/^(?:Xem\s+)?Phim\s+/i, "").replace(/\s*\(\s*(?:19|20)\d{2}\s*\)\s*$/, "").replace(/\s+(?:19|20)\d{2}$/, "").trim();
  var isGenericLabel = (title) => /^(?:xem phim|play|tap \d+)$/i.test(normalize(title).replace(/-/g, " "));
  function readCatalog(adapter, doc = document, pageUrl = location.href) {
    const page = url(pageUrl);
    if (!page) return [];
    const items = /* @__PURE__ */ new Map();
    for (const a of doc.querySelectorAll("a[href]")) {
      if (a.closest(".mh-continue")) continue;
      const rawHref = a.getAttribute("href") || "";
      if (rawHref.trim().startsWith("#")) continue;
      const target = url(rawHref, page.href);
      if (!target || target.origin !== page.origin) continue;
      if (target.hash && target.pathname === page.pathname && target.search === page.search) continue;
      target.hash = "";
      const watch = watchRoute(adapter, target.href, page.href);
      const route = watch || detailRoute(adapter, target.href, page.href);
      if (!route) continue;
      const card = a.closest(CARD_SELECTOR);
      const rawTitle = cardTitle(a, card);
      const title = cleanCardTitle(rawTitle);
      const originalTitle = cleanOriginal(
        text(card?.querySelector(".origtitle,.original-name,.sub-title,.alias-title,.media-alias-title"))
      );
      const item = items.get(target.href) || {
        url: target.href,
        path: route.path,
        slug: route.slug,
        film: filmSlug(route.slug),
        title: "",
        originalTitle: "",
        year: "",
        season: "",
        isWatch: !!watch,
        episodeKey: watch ? episodeKey(watch.episode) : "",
        language: watch ? linkLanguage(a, doc, null, null, rawTitle, adapter) : ""
      };
      if (title.length > item.title.length && !isGenericLabel(title)) item.title = title;
      item.originalTitle || (item.originalTitle = originalTitle);
      item.year || (item.year = extractTitleYear(rawTitle, text(card)) || adapter.cardYear?.(card) || "");
      item.season || (item.season = extractSeason(title, originalTitle, route.slug));
      items.set(target.href, item);
    }
    return [...items.values()];
  }
  function homeMount(adapter, doc = document) {
    for (const { selector, position, exclude } of adapter.home) {
      const matches = [...doc.querySelectorAll(selector)];
      const anchor = exclude ? matches.find((el) => !el.closest(exclude)) : matches[0];
      if (anchor) return { anchor, position };
    }
    return null;
  }
  function searchUrl(adapter, query, pageUrl = location.href, doc = document) {
    const q = String(query || "").trim();
    const base = url(pageUrl);
    if (!q || !base) return null;
    const search = (target, param) => {
      target.searchParams.set(param, q);
      return target.href;
    };
    for (const form of doc.querySelectorAll("form")) {
      const input = form.querySelector('input[name="s"],input[name="search"],input[name="q"],input[name="keyword"]');
      const action = input && url(form.getAttribute("action") || "/", base.href);
      if (action?.origin === base.origin) return search(new URL(action.href), input.getAttribute("name"));
    }
    return adapter.search ? search(new URL(adapter.search.path, base.origin), adapter.search.param) : null;
  }

  // motchill/lib/sites/adapters/nextjs.js
  var FILM_LINK = /^\/phim\/[^/]+(?:\/[^/]+)?\/?$/;
  var SERVER_LABEL = /^server\b/i;
  var episodePath = (slug, episode) => "/phim/" + slug + "/" + episode;
  var nextjs = defineSite({
    id: "nextjs",
    // Next.js serves many unrelated sites: also require this application's name, layout or schema.
    detect({ isNext, doc, pageUrl, has, pathOf }) {
      if (!isNext || has("iframe#embed-player") || has("section.watch-page .server-picker")) return false;
      const named = [...doc.querySelectorAll('meta[name="application-name"],meta[property="og:site_name"]')].some(
        (el) => /^motchill/i.test(normalize(el.getAttribute("content")))
      );
      const hasLayout = () => has("main#main-content") && [...doc.querySelectorAll("a[href]")].some((el) => FILM_LINK.test(pathOf(el.getAttribute("href"))));
      const hasSchema = () => nextData(doc, pageUrl).some(
        (data) => data.movie?.slug && (Array.isArray(data.episodeVariants) || Array.isArray(data.serverEpisodes))
      );
      return named || hasLayout() || hasSchema();
    },
    watchRoute: pathRoute(/^\/phim\/([^/]+)\/([^/]+)\/?$/),
    detailRoute: pathDetail(/^\/phim\/([^/]+)\/?$/),
    search: { path: "/search", param: "q" },
    home: [
      // Header is fixed top-0 z-50; content lives in main#main-content > div.pt-11 > .container.
      { selector: "main#main-content > div > .container", position: "prepend" },
      { selector: 'main#main-content > div[class*="pt-"]', position: "prepend" },
      { selector: "main#main-content", position: "prepend" }
    ],
    episodeLinks: 'a[href*="/phim/"]',
    filmData,
    selectVariant,
    extraEpisodes,
    yearText: (doc) => [...doc.querySelectorAll("span")].map(text).find((value) => /^Năm sản xuất:\s*(?:19|20)\d{2}$/i.test(value)) || "",
    servers: {
      nodes: (doc) => [...doc.querySelectorAll("button[aria-pressed]"), ...nextProviderButtons(doc)],
      accepts: (title, node, doc) => SERVER_LABEL.test(title) || nextProviderButtons(doc).includes(node),
      selected: (node, doc) => readServers(doc).find((entry) => entry.node === node)?.selected,
      source: (node, _title, doc) => readServers(doc).find((entry) => entry.node === node)?.source || "",
      kind: (doc) => nextProviderState(doc) ? "embed" : "",
      translations: (doc, pageUrl) => readServers(doc, pageUrl)
    },
    ads: {
      // Trang chỉ gắn bộ bắt click mở tab quảng cáo khi cờ này chưa bật -> giữ nó luôn bật.
      prepare() {
        try {
          Object.defineProperty(window, "__ads_listener__", { get: () => true, set: () => {
          } });
        } catch (e) {
        }
      },
      // Banner, nút "AD Blocker" giả, popup, nút quảng cáo nhấp nháy.
      css: `
      .ads-banner,
      [class*="ads-banner-"],
      .ads-catfish,
      .ads-stack,
      .popup-ads-banner,
      div:has(> button[aria-label="Button handle hide all ads"]),
      .fixed.inset-0:has(.no-ads-under),
      div:has(> a.promo-btn) {
        display: none !important;
      }
    `
    }
  });
  function filmData(slug, doc, pageUrl) {
    const pages = nextData(doc, pageUrl);
    const watch = pages.find((page) => page.movie?.slug === slug);
    if (watch) return watch;
    const detail = pages.find((page) => page.movieSlug === slug && Array.isArray(page.episodes));
    return detail ? { movie: {}, serverEpisodes: detail.episodes } : null;
  }
  function selectVariant({ doc, page, route, film }) {
    const provider = nextProviderState(doc, page.href);
    const language = provider ? translationKey(provider.episode.server) : currentServerLanguage(nextjs, doc, page.href);
    const variants = film.source?.episodeVariants?.filter((entry) => entry?.slug === route.episode) || [];
    const ambiguous = !language && new Set(variants.map((entry) => translationKey(entry.server)).filter(Boolean)).size > 1;
    const variant = provider?.episode || !ambiguous && variants.find((entry) => !language || translationKey(entry.server) === language) || void 0;
    const wanted = Number(episodeKey(route.episode).replace("ep:", "")) + 1;
    const next = (provider?.data.movie.episodes || film.source?.serverEpisodes)?.find(
      (entry) => entry && entry.server === variant?.server && Number(episodeKey(entry.slug).replace("ep:", "")) === wanted && (!provider || entry.type === "m3u8")
    );
    return {
      language,
      ambiguous,
      variant,
      next: next && {
        path: episodePath(route.slug, next.slug),
        episode: next.name,
        episodeKey: episodeKey(next.slug),
        server: next.server,
        url: new URL(episodePath(route.slug, next.slug), page.origin).href
      }
    };
  }
  function extraEpisodes({ doc, page, route, film }) {
    const { source } = film;
    if (!source) return [];
    return [...source.episodeVariants || [], ...source.serverEpisodes || [], ...source.movie?.episodes || []].filter((entry) => entry?.slug).map((entry) => ({
      url: new URL(episodePath(route.slug, entry.slug), page.origin).href,
      path: episodePath(route.slug, entry.slug),
      episode: entry.name || entry.slug,
      episodeKey: episodeKey(entry.slug),
      language: linkLanguage(null, doc, entry, film.data, entry.name || entry.slug)
    }));
  }
  function readServers(doc = document, pageUrl = doc.URL || location.href) {
    const provider = nextProviderState(doc, pageUrl);
    if (provider) return providerServers(provider, doc, pageUrl);
    return labelledServers(doc, "button[aria-pressed],[data-mc-server-key]", {
      accepts: (label) => SERVER_LABEL.test(label),
      sourceOf: (label) => routeSource(label, doc, pageUrl)
    });
  }
  function providerServers(provider, doc, pageUrl) {
    return nextProviderButtons(doc, pageUrl).map((node) => {
      const label = node.dataset.mcNativeLabel || text(node);
      const matches = provider.data.movie.episodes.filter(
        (ep) => ep && ep.slug === provider.episode.slug && ep.server === label && ep.type === "m3u8"
      );
      return {
        node,
        label,
        language: translationKey(label),
        selected: label === provider.episode.server,
        source: matches.length === 1 ? new URL("/embed/" + matches[0].id, provider.source).href : ""
      };
    }).filter((entry) => entry.language);
  }
  function routeSource(label, doc, pageUrl) {
    const route = watchRoute(nextjs, pageUrl);
    const data = route && nextData(doc, pageUrl).find((entry) => entry.movie?.slug === route.slug);
    const server = normalize(label.replace(/^server\s+/i, ""));
    const links = [...data?.episodeVariants || [], ...data?.movie?.episodes || []].filter(
      (ep) => ep && episodeKey(ep.slug) === episodeKey(route.episode) && normalize(ep.server) === server && (ep.type || "m3u8") === "m3u8"
    ).map((ep) => url(ep.link, pageUrl)?.href).filter(Boolean);
    const unique = [...new Set(links)];
    return unique.length === 1 ? unique[0] : "";
  }
  function nextProviderState(doc = document, pageUrl = doc.URL || location.href) {
    const parsed = watchRoute(nextjs, pageUrl), data = parsed && nextData(doc, pageUrl).find((entry) => entry.movie?.slug === parsed.slug);
    if (!Array.isArray(data?.movie?.episodes) || !data.movie.episodes.length) return null;
    const frames = [...doc.querySelectorAll(".player-frame-stable iframe.player-frame-content")].filter(
      (frame2) => !isPrepared(frame2)
    );
    if (frames.length !== 1) return null;
    const frame = frames[0], source = url(frame.getAttribute("src"), pageUrl);
    const assignment = frame.dataset.mcProviderSource === source?.href && frame.dataset.mcProviderPath === parsed.path ? frame.dataset.mcProviderId : null;
    const id = assignment || source?.pathname.match(/^\/embed\/([1-9]\d*)\/?$/)?.[1];
    if (!id || !knownEmbedPage(source.href)) return null;
    const matches = data.movie.episodes.filter(
      (ep) => ep && String(ep.id) === id && ep.slug === parsed.episode && ep.type === "m3u8"
    );
    if (matches.length !== 1 || !translationKey(matches[0].server)) return null;
    return { frame, data, episode: matches[0], source };
  }
  function nextProviderButtons(doc = document, pageUrl = doc.URL || location.href) {
    const state = nextProviderState(doc, pageUrl);
    if (!state) return [];
    const labels = new Set(
      state.data.movie.episodes.filter((ep) => ep && ep.slug === state.episode.slug && ep.type === "m3u8").map((ep) => ep.server)
    );
    return [...doc.querySelectorAll("button")].filter(
      (node) => !node.closest(".mc-translations,[data-rp-ui]") && labels.has(node.dataset.mcNativeLabel || text(node))
    );
  }

  // motchill/lib/sites/core/authorization.js
  function createAuthorization() {
    let authorizedParentOrigin = "";
    const parentOrigin = () => authorizedParentOrigin || trustedParentOrigin(referrerOrigin(window));
    const allowedContext = () => isMotchill(location.hostname) || window.top !== window && embedHosts.has(location.hostname) && !!parentOrigin();
    function runWhenAllowed(start2) {
      const tag = "motchill-context-v1";
      let started = false, pending = "", retry = null;
      const begin = () => {
        if (started) return;
        started = true;
        clearInterval(retry);
        pending = "";
        start2();
      };
      window.addEventListener("message", (event) => {
        const data = event.data;
        if (!data || data.tag !== tag || typeof data.token !== "string" || !/^[a-f0-9-]{16,100}$/.test(data.token))
          return;
        if (data.type === "ready" && allowedContext()) {
          const frame = [...document.querySelectorAll("iframe[src]")].find((node) => node.contentWindow === event.source);
          const target = frame && url(frame.getAttribute("src"));
          if (!frame?.isConnected || !target || !knownEmbedPage(target.href) || target.origin !== event.origin) return;
          frame.contentWindow.postMessage({ tag, type: "hello", token: data.token }, target.origin);
        } else if (data.type === "hello" && !started && pending && data.token === pending && window.top !== window && event.source === window.parent && !referrerOrigin(window) && knownEmbedPage() && trustedParentOrigin(event.origin)) {
          authorizedParentOrigin = event.origin;
          begin();
        }
      });
      if (allowedContext()) {
        begin();
        return;
      }
      if (window.top === window || referrerOrigin(window) || !knownEmbedPage()) return;
      pending = Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => n.toString(16)).join("-");
      const ask = () => window.parent.postMessage({ tag, type: "ready", token: pending }, "*");
      retry = setInterval(ask, 1e3);
      ask();
    }
    return { parentOrigin, allowedContext, runWhenAllowed };
  }

  // motchill/lib/sites/core/identity.js
  function sameFilm(a, b) {
    if (!a || !b) return false;
    const sa = a.season || extractSeason(a.title, a.originalTitle, a.slug);
    const sb = b.season || extractSeason(b.title, b.originalTitle, b.slug);
    if (sa && sb && String(sa) !== String(sb)) return false;
    const ya = a.year || extractTitleYear(a.title, a.originalTitle);
    const yb = b.year || extractTitleYear(b.title, b.originalTitle);
    if (ya && yb && String(ya) !== String(yb)) return false;
    const sharedIds = ["imdb", "tmdb"].filter((key) => a.externalIds?.[key] && b.externalIds?.[key]);
    if (sharedIds.length) return sharedIds.every((key) => a.externalIds[key] === b.externalIds[key]);
    const aliases = new Set([a.film || filmSlug(a.slug), ...a.aliases || []].filter(Boolean));
    if ([b.film || filmSlug(b.slug), ...b.aliases || []].filter(Boolean).some((slug) => aliases.has(slug))) return true;
    const oa = cleanOriginal(a.originalTitle);
    const ob = cleanOriginal(b.originalTitle);
    return !!(ya && yb && oa && ob && normalize(oa) === normalize(ob) && String(sa || "") === String(sb || ""));
  }
  function sameEpisode(a, b) {
    return sameFilm(a, b) && (!a.language || !b.language || a.language === b.language) && (a.episodeKey || episodeKey(a.path?.split("/").filter(Boolean).pop())) === b.episodeKey;
  }

  // motchill/lib/sites/core/page-source.js
  var nativeFetch = typeof window.fetch === "function" ? window.fetch.bind(window) : null;
  var RETRY_DELAY = 5e3;
  var MAX_SIZE = 3e6;
  var current = { href: "", doc: null, retryAt: 0 };
  function refetchedPage(doc, pageUrl) {
    if (doc !== document || pageUrl !== location.href || !nativeFetch) return null;
    if (current.href !== pageUrl) current = { href: pageUrl, doc: null, retryAt: 0 };
    if (!current.doc && Date.now() >= current.retryAt) load(current);
    return current.doc;
  }
  async function load(request) {
    request.retryAt = Infinity;
    try {
      const response = await nativeFetch(request.href, { credentials: "same-origin" });
      const html = response.ok ? await response.text() : "";
      if (html && html.length <= MAX_SIZE) request.doc = new DOMParser().parseFromString(html, "text/html");
    } catch (_) {
    }
    if (!request.doc) request.retryAt = Date.now() + RETRY_DELAY;
  }

  // motchill/lib/sites/adapters/apiphim.js
  var apiphim = defineSite({
    id: "apiphim",
    detect: ({ assets, has }) => /\/plugins\/apiphim\/|\/themes\/xemphim\//.test(assets) || has(".apx-site-header"),
    watchRoute: pathRoute(/^\/play\/([^/]+)\/([^/]+)\/?$/),
    detailRoute: pathDetail(/^\/intro\/([^/]+)\/?$/),
    search: { path: "/", param: "s" },
    home: [
      { selector: ".topmovie-wrapper", position: "before" },
      { selector: ".apx-home-discovery", position: "before" },
      { selector: ".home-sections-layout", position: "before" },
      { selector: "main", position: "prepend" },
      { selector: ".apx-main", position: "prepend" }
    ],
    episodeLinks: 'a[href*="/play/"]',
    servers: { buttons: "[data-apx-server-button]", containers: '.apx-flat-subtabs,[role="tablist"]' },
    ads: {
      // Không chặn iframe player; chỉ ẩn những vị trí/URL quảng cáo đã đọc từ source.
      css: `
      [data-apiphim-catfish-item], .gx-header-links,
      iframe[src*="vietpub.com/statics/"],
      a[href^="https://getshort.link/giaitri.xyz"] { display: none !important; }
    `
    }
  });

  // motchill/lib/sites/adapters/chibiflix.js
  var isYear = (value) => /^(?:19|20)\d{2}$/.test(value);
  var findYear = (nodes) => [...nodes || []].map(text).find(isYear) || "";
  var chibiflix = defineSite({
    id: "chibiflix",
    detect: ({ assets, doc }) => /\/themes\/chibiflix\//.test(assets) || !!doc.body?.classList.contains("wp-theme-chibiflix"),
    watchRoute(target) {
      const match = target.pathname.match(/^\/xem-phim\/(.+)-tap-(\d+|full)\/?$/i);
      if (!match) return null;
      const isFull2 = match[2].toLowerCase() === "full";
      return { slug: match[1], episode: isFull2 ? "full" : "tap-" + match[2], path: target.pathname + target.search };
    },
    detailRoute: pathDetail(/^\/phim\/([^/]+)\/?$/),
    search: { path: "/", param: "s" },
    home: [
      { selector: "#wrapper .row-content", position: "before" },
      { selector: "#wrapper .fluid-gap", position: "prepend" },
      { selector: "#wrapper", position: "prepend" }
    ],
    episodeLinks: "#episodes-list .de-eps[data-server] a.item[href],#episodes-list .de-type a.item[href],.de-eps[data-server] a.item[href],.de-type a.item[href]",
    yearText: (doc) => findYear(doc.querySelectorAll(".detail-more .hl-tags .tag-classic span,.hl-tags .tag-classic span")),
    cardYear: (card) => findYear(card?.querySelectorAll(".hl-tags .tag-classic span")),
    servers: {
      areRoutes: true,
      container: (doc) => doc.querySelector("#episodes-list .v-tabs-min,#episodes-list .de-type,.v-tabs-min"),
      translations: (doc, pageUrl) => readServers2(doc, pageUrl)
    }
  });
  function readServers2(doc, pageUrl) {
    const page = url(pageUrl, location.href);
    const currentRoute = page ? watchRoute(chibiflix, page.href, page.href) : null;
    const currentKey = currentRoute ? episodeKey(currentRoute.episode) : "";
    const activeSv = page?.searchParams.get("sv") || "";
    const boxes = [...doc.querySelectorAll(".de-eps[data-server]")];
    if (boxes.length) {
      const items = boxes.map((box) => {
        const serverId = box.getAttribute("data-server") || "";
        const tab = [...doc.querySelectorAll(".v-tabs-min .nav-link[data-server]")].find(
          (el) => el.getAttribute("data-server") === serverId
        );
        const links = [...box.querySelectorAll("a.item[href]")];
        const epLink = currentKey && links.find((a) => {
          const target = url(a.getAttribute("href"), page?.href);
          const parsed = target && watchRoute(chibiflix, target.href, page?.href);
          return parsed && parsed.slug === currentRoute.slug && episodeKey(parsed.episode) === currentKey;
        }) || links.find((a) => a.classList.contains("on-air") || a.classList.contains("active")) || null;
        const label = text(tab) || serverId;
        const language = translationKey(label) || translationKey(serverId);
        return { node: epLink || tab || box, serverId, tab, epLink, label, language, source: "" };
      }).filter((entry) => entry.language);
      const hasSvMatch2 = !!activeSv && items.some((entry) => entry.serverId === activeSv);
      const hasOnAir = items.some(
        (entry) => entry.epLink?.classList.contains("on-air") || entry.epLink?.classList.contains("active")
      );
      return items.map(({ node, serverId, tab, epLink, label, language, source }) => ({
        node,
        label,
        language,
        source,
        selected: hasSvMatch2 ? serverId === activeSv : hasOnAir ? !!(epLink?.classList.contains("on-air") || epLink?.classList.contains("active")) : !!tab?.classList.contains("active")
      }));
    }
    const movies = [...doc.querySelectorAll("#episodes-list .de-type a.item[href],.de-type a.item[href]")].map((a) => {
      const target = url(a.getAttribute("href"), page?.href);
      const sv = target?.searchParams.get("sv") || "";
      const label = text(a.querySelector(".ver")) || sv || text(a);
      const language = translationKey(label) || translationKey(sv);
      return { node: a, sv, label, language, source: "" };
    }).filter((entry) => entry.language);
    const hasSvMatch = !!activeSv && movies.some((entry) => entry.sv === activeSv);
    return movies.map(({ node, sv, label, language, source }) => ({
      node,
      label,
      language,
      source,
      selected: hasSvMatch ? sv === activeSv : node.classList.contains("active") || node.classList.contains("on-air")
    }));
  }

  // motchill/lib/sites/adapters/dooplay.js
  var hasDooPlayAsset = ({ doc, pathOf }) => [...doc.querySelectorAll("link#dooplay-css[href],script#dt_main_ajax-js[src]")].some((el) => {
    const asset = pathOf(el.getAttribute("href") || el.getAttribute("src"));
    return el.id === "dooplay-css" ? /\/themes\/[^/]+\/assets\/css\/front\.style\.min\.css$/.test(asset) : /\/themes\/[^/]+\/assets\/js\/front\.ajax\.min\.js$/.test(asset);
  });
  var dooplay = defineSite({
    id: "dooplay",
    detect: (page) => /\/themes\/motchill2\//.test(page.assets) || hasDooPlayAsset(page) || page.has(".dooplay_player,#dooplay_player_response"),
    watchRoute({ pathname: path }) {
      const movie = path.match(/^\/(?:phim-le|movies)\/([^/]+)\/?$/);
      if (movie) return { slug: movie[1], episode: "full", path };
      const episode = path.match(/^\/(?:xem-phim|tap-phim|episodes)\/(.+)-(?:tap-|episode-|\d+x)(\d+)\/?$/i);
      return episode ? { slug: episode[1], episode: "tap-" + episode[2], path } : null;
    },
    detailRoute({ pathname: path }) {
      const match = path.match(/^\/(phim-bo|tvshows|phim-le|movies)\/([^/]+)\/?$/);
      return match ? { slug: match[2], path, isWatch: /^(?:phim-le|movies)$/.test(match[1]) } : null;
    },
    search: { path: "/", param: "s" },
    home: [
      { selector: "#contenedor .module", position: "before" },
      { selector: "#contenedor .content", position: "prepend" },
      { selector: "#contenedor", position: "prepend" }
    ],
    episodeLinks: '.episodiotitle a[href],.episodios a[href],a[href*="/xem-phim/"],a[href*="/tap-phim/"],a[href*="/episodes/"]',
    servers: { buttons: ".dooplay_player_option", containers: "#playeroptions" },
    ads: {
      css: '#bottom-sticky-ad, .ads-728x90-container, a:has(img[src*="/wp-content/ADS/"]) { display: none !important; }'
    }
  });

  // motchill/lib/sites/adapters/mct.js
  var watchRoute2 = pathRoute(/^\/(?:xem-phim\/)?([a-z0-9-]+)\/(tap-[a-z0-9-]+-\d+)\/?$/i);
  var nestedDetail = pathDetail(/^\/phim\/([a-z0-9-]+)\/?$/i);
  var legacyDetail = pathDetail(/^\/([a-z0-9-]+)-\d+\/?$/i);
  var buttons = "#box-player .streaming-server[data-id]";
  var episodeLinks = ".sf-ep-grid[data-server] a[href]";
  function currentEpisode({ doc, page, route, links }) {
    const key = episodeKey(route.episode);
    const marked = [];
    for (const link of links) {
      const target = url(link.getAttribute("href"), page.href);
      if (target?.origin !== page.origin) continue;
      if (target.pathname === page.pathname) return link;
      if (!link.classList.contains("current")) continue;
      const item = watchRoute2(target);
      if (item?.slug === route.slug && episodeKey(item.episode) === key) marked.push(link);
    }
    const id = route.episode.split("-").pop();
    if (![...doc.querySelectorAll(buttons)].some((node) => node.dataset.id === id)) return null;
    return marked.length === 1 ? marked[0] : null;
  }
  var mct = defineSite({
    id: "mct",
    detect: ({ assets, has }) => /\/js\/mct-stream-boot\.js(?:\n|$)/.test(assets) || has(".sf-page") && (has("#sf-player-slot") || /\/js\/mct-ui-core\.js(?:\n|$)/.test(assets)),
    watchRoute: watchRoute2,
    detailRoute: (target) => nestedDetail(target) || legacyDetail(target),
    home: [{ selector: ".sf-home-stack", position: "prepend" }],
    historyDrawer: { selector: ".sf-mobile-drawer .sf-drawer-list", itemClass: "sf-drawer-item" },
    historyCss: `
    .sf-home-stack .mh-continue { scroll-margin-top: 90px; }
    .sf-header .sf-nav-wrap:has(.mh-menu) { min-width: max-content; }
    .sf-header .sf-header-left:has(.mh-menu) .sf-search-wrap { min-width: 0 !important; }
    @media (max-width: 1350px) {
      .sf-header .sf-nav:has(.mh-menu) > li > a { padding-inline: 4px !important; }
    }
  `,
    playerCss: `
    .mc-player-stage > :is(.mc-player-status,.mc-player-retry,.mc-player-back) { z-index: 2147483646 !important; }
    html.mc-managed-page #box-player > .tip-change-server { display: none !important; }
    /* HDC replaces the iframe on server change. Keep its replacement visible
       so the bridge can find it before it has the mc-managed-target class. */
    html.mc-managed-page #box-player #sf-player-dock #player.mc-managed-path > iframe[allowfullscreen] {
      display: block !important; position: fixed !important; inset: 0 !important;
      width: 100vw !important; height: 100vh !important;
    }
  `,
    search: { path: "/", param: "search" },
    ads: {
      prepare() {
        document.querySelector('script[defer][src="/error.js"][disable-devtool-auto]')?.removeAttribute("disable-devtool-auto");
      }
    },
    episodeLinks,
    currentEpisode,
    episodeLabel: (node) => text(node.querySelector(".sf-ep-full")) || node.title,
    linkLanguage: (_, node) => translationKey(node?.closest(".sf-ep-grid")?.dataset.server),
    cleanNames: ({ title, original }, doc) => ({
      title: text(doc.querySelector(".sf-wm-title a,.sf-detail-h1 .title")) || title,
      original: text(doc.querySelector(".sf-wm-origin,.sf-detail-h2 .real-name")).replace(/\s*·\s*\d{4}$/, "") || original
    }),
    yearText: (doc) => text(doc.querySelector(".sf-wm-origin,.sf-detail-h2 .real-name")),
    servers: { buttons, containers: "#box-player .tip-change-server", areRoutes: true },
    nativeStartupFrame: "#sf-player-dock #player > iframe[allowfullscreen]",
    shellEmbed: (source) => source?.protocol === "https:" && !source.port && source.hostname.endsWith(".streamc.xyz") && source.pathname === "/embed.php" && !!source.searchParams.get("hash") && knownEmbedPage(source.href),
    markServer(node, selected) {
      node.classList.toggle("btn-success", selected);
      node.classList.toggle("active", selected);
      node.setAttribute("aria-pressed", String(selected));
    },
    isCompletionMessage: (data) => data === "ended" || data === "videoEnded" || data?.type === "edgeplayer:ended" || data?.type === "ended" || data?.event === "ended" || data?.event === "complete",
    directSource: true,
    syncEpisode(doc, page) {
      for (const node of doc.querySelectorAll(".sf-watch-title span,.sf-mini-ep")) node.textContent = page.episode;
      const chapter = doc.querySelector(".sf-wm-title .chapter-name");
      if (chapter) chapter.textContent = " - " + page.episode;
      const current2 = doc.querySelector(".sf-ep-grid a.current");
      const pane = current2?.closest("[data-srv-pane]");
      if (pane && !pane.classList.contains("is-active")) {
        const tab = [...doc.querySelectorAll(".js-sf-srvtab")].find((el) => el.dataset.srvIdx === pane.dataset.srvPane);
        tab?.click();
      }
    }
  });

  // motchill/lib/sites/adapters/myui.js
  var nestedWatch = pathRoute(/^\/phim\/([^/]+)\/([^/]+)\/?$/);
  function flatWatch(target) {
    const match = target.pathname.match(/^\/xem-phim\/(.+)-xem-(tap-\d+|full)\/?$/i);
    return match ? { slug: match[1], episode: match[2].toLowerCase(), path: target.pathname } : null;
  }
  var myui = defineSite({
    id: "myui",
    detect: ({ assets, has }) => /\/themes\/motchill\/.*yii\.js/.test(assets) || has(".myui-header__top"),
    watchRoute: (target) => nestedWatch(target) || flatWatch(target),
    detailRoute: pathDetail(/^\/phim\/([^/]+)\/?$/),
    search: { path: "/", param: "search" },
    home: [
      { selector: "body > .container > .row", position: "before" },
      { selector: "body > .container", position: "prepend" },
      { selector: ".myui-panel", position: "before", exclude: "header,.myui-sidebar" }
    ],
    episodeLinks: "#servers-container .tab-pane.active a[href],.myui-content__list a[href]",
    detailLinks: "#servers-container .tab-pane a[href],.myui-content__list a[href]",
    servers: {
      buttons: ".streaming-server",
      containers: ".tip-change-server,.myui-player__item .player-box,.player-controls,#main-player,.video-footer"
    },
    ads: {
      // Không ẩn #player-click-layer: đây có thể là lớp bật Play, không xác định là quảng cáo.
      css: '.ads-banner, .catfish, a:has(img[src*="/ads/"]) { display: none !important; }'
    }
  });

  // motchill/lib/sites/adapters/next-city.js
  var WATCH = /^\/xem-phim\/([^/]+)\/?$/;
  var SERVER_PICKER = "section.watch-page .server-picker";
  var nextCity = defineSite({
    id: "next-city",
    detect: ({ isNext, doc, pageUrl, has }) => isNext && (has(SERVER_PICKER) || has("header.site-header.shared-header") && has("section.watch-page,.page-shell") || !!movieData(doc, pageUrl)),
    episodeInQuery: true,
    spaEpisodeLinks: true,
    watchRoute(target) {
      const match = target.pathname.match(WATCH);
      if (!match) return null;
      const slug = safeDecode(match[1]);
      const episode = target.searchParams.get("tap") || "tap-1";
      if (!slug || /\.\d+$/.test(slug)) return null;
      return { slug, episode, path: target.pathname + target.search };
    },
    detailRoute: pathDetail(/^\/phim\/([^/]+)\/?$/),
    search: { path: "/tim-kiem", param: "q" },
    home: [
      { selector: ".page-shell", position: "prepend" },
      { selector: "main", position: "prepend" }
    ],
    episodeLinks: 'a[href*="/xem-phim/"]',
    read: (doc, pageUrl) => readWatchPage(doc, pageUrl),
    readDetail: (doc, pageUrl) => readFilmDetail(doc, pageUrl),
    servers: {
      nodes: (doc) => [...doc.querySelectorAll(`${SERVER_PICKER} button`)],
      container: (doc) => doc.querySelector(SERVER_PICKER),
      selected: (node) => node.classList.contains("active") || node.getAttribute("aria-pressed") === "true",
      source: (_node, title, doc, pageUrl) => serverSource(title, doc, pageUrl),
      translations: (doc, pageUrl) => readServers3(doc, pageUrl)
    }
  });
  function movieData(doc = document, pageUrl = location.href) {
    const target = url(pageUrl);
    const slug = safeDecode(target?.pathname.match(/^\/(?:phim|xem-phim)\/([^/]+)\/?$/)?.[1] || "");
    const entry = nextData(doc, pageUrl).find(
      (data) => data?.movie && Array.isArray(data.movie.episodes) && data.movie.episodes.some((group) => typeof group?.server_name === "string" && Array.isArray(group.items)) && (!slug || data.movie.slug === slug)
    );
    return entry?.movie || null;
  }
  function serverButtons(doc = document) {
    return [...doc.querySelectorAll(`${SERVER_PICKER} button`)];
  }
  function findItem(items, episode) {
    if (!Array.isArray(items)) return null;
    const key = episodeKey(episode);
    return items.find((item) => item && normalize(item.slug) === normalize(episode)) || items.find((item) => item && episodeKey(item.slug || item.name) === key) || null;
  }
  function currentGroup(doc, movie, episode, pageUrl) {
    const groups = movie?.episodes || [];
    const activeButton = serverButtons(doc).find(
      (node) => node.classList.contains("active") || node.getAttribute("aria-pressed") === "true"
    );
    if (activeButton) {
      const label = normalize(text(activeButton));
      const matched = groups.find((group) => normalize(group.server_name) === label);
      if (matched) return matched;
    }
    const session = doc.querySelector(".video-preroll[data-session]")?.getAttribute("data-session") || "";
    if (session.includes(":")) {
      const serverName = normalize(session.slice(0, session.lastIndexOf(":")));
      const matched = groups.find((group) => normalize(group.server_name) === serverName);
      if (matched) return matched;
    }
    const frames = playerFrames(doc, pageUrl);
    if (frames.length) {
      const matched = groups.find((group) => {
        const item = findItem(group.items, episode);
        return item?.embed && frames.some((frame) => url(frame.getAttribute("src"), pageUrl)?.href === url(item.embed, pageUrl)?.href);
      });
      if (matched) return matched;
    }
    return groups.length === 1 ? groups[0] : groups.find((group) => findItem(group.items, episode)) || null;
  }
  function readServers3(doc, pageUrl) {
    const parsed = watchRoute(nextCity, pageUrl);
    const movie = movieData(doc, pageUrl);
    const episode = parsed?.episode || "tap-1";
    return serverButtons(doc).map((node) => {
      const label = text(node);
      const group = (movie?.episodes || []).find((entry) => normalize(entry.server_name) === normalize(label));
      const item = findItem(group?.items, episode);
      return {
        node,
        label,
        language: translationKey(label),
        selected: node.classList.contains("active") || node.getAttribute("aria-pressed") === "true",
        source: url(item?.embed, pageUrl)?.href || ""
      };
    }).filter((entry) => entry.language);
  }
  function serverSource(title, doc, pageUrl) {
    const parsed = watchRoute(nextCity, pageUrl);
    const movie = movieData(doc, pageUrl);
    const group = (movie?.episodes || []).find((entry) => normalize(entry.server_name) === normalize(title));
    const item = findItem(group?.items, parsed?.episode || "tap-1");
    return url(item?.embed, pageUrl)?.href || "";
  }
  function episodeUrl(pageUrl, slug, epSlug) {
    const target = new URL("/xem-phim/" + encodeURIComponent(slug), url(pageUrl).origin);
    target.searchParams.set("tap", epSlug);
    return target.href;
  }
  function filmMeta(doc, pageUrl, movie) {
    const parsed = watchRoute(nextCity, pageUrl) || detailRoute(nextCity, pageUrl);
    if (!parsed) return null;
    const { source: _source, data: _data, ...meta } = readFilm(nextCity, parsed.slug, doc, pageUrl);
    return {
      ...meta,
      slug: parsed.slug,
      film: filmSlug(parsed.slug),
      family: nextCity.id,
      title: movie?.name || meta.title,
      originalTitle: cleanOriginal(movie?.original_name || meta.originalTitle),
      year: String(movie?.year || meta.year || extractTitleYear(movie?.name, doc.title) || ""),
      poster: movie?.poster_url || movie?.thumb_url || meta.poster
    };
  }
  function formatEpisode(item, fallback) {
    const name = String(item?.name || "").trim();
    if (!name) return fallback;
    return /^\d+$/.test(name) ? "T\u1EADp " + name : name;
  }
  function readWatchPage(doc = document, pageUrl = location.href) {
    const parsed = watchRoute(nextCity, pageUrl);
    if (!parsed) return null;
    const movie = movieData(doc, pageUrl);
    const meta = filmMeta(doc, pageUrl, movie);
    const group = currentGroup(doc, movie, parsed.episode, pageUrl);
    const items = group?.items || [];
    const current2 = findItem(items, parsed.episode);
    const index = current2 ? items.indexOf(current2) : -1;
    const nextItem = index >= 0 ? items[index + 1] : null;
    const language = translationKey(group?.server_name || "");
    return {
      ...meta,
      ...parsed,
      episodeKey: episodeKey(current2?.slug || parsed.episode),
      episode: formatEpisode(current2, parsed.episode),
      language,
      server: group?.server_name || "",
      url: url(pageUrl).href,
      next: nextItem?.slug ? {
        url: episodeUrl(pageUrl, parsed.slug, nextItem.slug),
        path: "/xem-phim/" + encodeURIComponent(parsed.slug) + "?tap=" + encodeURIComponent(nextItem.slug),
        episode: formatEpisode(nextItem, nextItem.slug),
        episodeKey: episodeKey(nextItem.slug),
        language
      } : null
    };
  }
  function readFilmDetail(doc = document, pageUrl = location.href) {
    const movie = movieData(doc, pageUrl);
    const meta = filmMeta(doc, pageUrl, movie);
    if (!meta) return null;
    const episodes = [];
    const seen = /* @__PURE__ */ new Set();
    for (const group of movie?.episodes || []) {
      const language = translationKey(group.server_name);
      for (const item of group.items || []) {
        if (!item?.slug) continue;
        const target = episodeUrl(pageUrl, meta.slug, item.slug);
        const slot = `${episodeKey(item.slug)}|${language}|${target}`;
        if (seen.has(slot)) continue;
        seen.add(slot);
        episodes.push({
          url: target,
          path: new URL(target).pathname + new URL(target).search,
          episode: formatEpisode(item, item.slug),
          episodeKey: episodeKey(item.slug),
          language
        });
      }
    }
    return {
      ...meta,
      url: url(pageUrl).href,
      path: url(pageUrl).pathname,
      isWatch: !!watchRoute(nextCity, pageUrl),
      episodes
    };
  }

  // motchill/lib/sites/adapters/next-native.js
  var WATCH2 = /^\/xem\/([^/]+)\/?$/;
  var PLAYER = "main .aspect-video";
  var nextNative = defineSite({
    id: "next-native",
    detect: ({ isNext, path, has }) => isNext && (WATCH2.test(path) ? has(PLAYER) : has('a[href="/phim-long-tien"]')),
    episodeInQuery: true,
    watchRoute(target) {
      const match = target.pathname.match(WATCH2);
      const episode = target.searchParams.get("tap") || "tap-01";
      return match ? { slug: match[1], episode, path: target.pathname + target.search } : null;
    },
    detailRoute: pathDetail(/^\/phim\/([^/]+)\/?$/),
    search: { path: "/tim-kiem", param: "q" },
    ads: {
      css: `
      aside[aria-label^="Qu\u1EA3ng c\xE1o"],
      .fixed.inset-0:has(a[aria-label^="Qu\u1EA3ng c\xE1o"]) { display: none !important; }
      body:has(.fixed.inset-0 a[aria-label^="Qu\u1EA3ng c\xE1o"]) { overflow: auto !important; }
    `
    },
    home: [{ selector: "main > div", position: "before" }],
    historyInMenu: false,
    // The header has no room left next to its search box.
    // On by default, it jumps to the next episode seconds before this one ends.
    stopAutoNext(doc) {
      const isOn = (button) => /^Tự chuyển tập:\s*Bật$/i.test(button.textContent.trim());
      [...doc.querySelectorAll("main button")].find(isOn)?.click();
    },
    nativePlayer: {
      root: PLAYER,
      // The site draws its own controls around the <video>; keep only the branch that holds
      // the video and our stage next to it.
      css: `${PLAYER}[data-rp-custom-controls="1"]
      :not(video):not(:has(video)):not(.mc-player-stage):not(.mc-player-stage *) { display: none !important; }`
    },
    filmData: (_slug, doc, pageUrl) => watchData(doc, pageUrl),
    servers: {
      areRoutes: true,
      translations: () => [],
      container: (doc) => [...doc.querySelectorAll("main button")].find((button) => translationKey(button.textContent))?.parentElement || null
    },
    // Episodes are buttons without addresses; the embedded data lists them.
    selectVariant({ doc, page }) {
      const channel = channelOf(doc, page);
      const slug = page.searchParams.get("tap") || channel?.server_data[0]?.slug;
      const episode = channel?.server_data.find((entry) => entry.slug === slug);
      return {
        language: translationKey(page.searchParams.get("sv") || channel?.name),
        variant: episode && { name: episode.name }
      };
    },
    nextEpisode({ doc, page, route, language }) {
      const wanted = Number(episodeKey(route.episode).replace("ep:", "")) + 1;
      const next = channelOf(doc, page)?.server_data.find((entry) => episodeKey(entry.slug) === "ep:" + wanted);
      return next ? { ...episodeEntry(page, next), language } : null;
    },
    extraEpisodes: ({ doc, page }) => channels(doc, page).flatMap(
      ({ channel, serverId }) => channel.server_data.map((entry) => ({
        ...episodeEntry(page, entry, { sv: channel.name, server_id: serverId }),
        language: translationKey(channel.name)
      }))
    )
  });
  function watchData(doc, pageUrl) {
    const slug = url(pageUrl)?.pathname.match(WATCH2)?.[1];
    const find = (source) => source && nextData(source, pageUrl).find((data) => Array.isArray(data.videoServers) && data.movie?.slug === slug);
    return find(doc) || find(refetchedPage(doc, pageUrl)) || null;
  }
  function channels(doc, page) {
    return (watchData(doc, page.href)?.videoServers || []).flatMap(
      (server, serverId) => (server.channels || []).filter((channel) => Array.isArray(channel?.server_data)).map((channel) => ({ channel: { ...channel, name: channel.server_name || channel.name || "" }, serverId }))
    );
  }
  function channelOf(doc, page) {
    const all = channels(doc, page);
    const name = normalize(page.searchParams.get("sv"));
    const serverId = Number(page.searchParams.get("server_id") || 0);
    const sameServer = all.filter((entry) => entry.serverId === serverId);
    return (sameServer.find((entry) => normalize(entry.channel.name) === name) || sameServer[0])?.channel;
  }
  function episodeEntry(page, entry, params = {}) {
    const target = new URL(page.origin + page.pathname);
    for (const [key, value] of page.searchParams) target.searchParams.set(key, value);
    for (const [key, value] of Object.entries({ tap: entry.slug, ...params }))
      target.searchParams.set(key, String(value));
    return {
      url: target.href,
      path: target.pathname + target.search,
      episode: entry.name,
      episodeKey: episodeKey(entry.slug)
    };
  }

  // motchill/lib/sites/adapters/next-qq.js
  var WATCH3 = /^\/xem-phim\/([^/.]+)(?:\.(\d+))?\/?$/;
  var SERVER_TAB = "[data-rr-ui-event-key]";
  var nextQQ = defineSite({
    id: "next-qq",
    detect: ({ isNext, doc, pageUrl, has }) => isNext && !has(".player-frame-stable") && (has("iframe#embed-player") || !!movieData2(doc, pageUrl)),
    watchRoute(target) {
      const match = target.pathname.match(WATCH3);
      if (!match) return null;
      return {
        slug: safeDecode(match[1]),
        episode: match[2] || "tap-1",
        episodeId: match[2] || "",
        path: target.pathname
      };
    },
    detailRoute: pathDetail(/^\/phim\/([^/]+)\/?$/),
    search: { path: "/tim-kiem", param: "q" },
    home: [
      { selector: 'section[class*="CarouselHero"]', position: "before" },
      { selector: "main", position: "prepend" }
    ],
    episodeLinks: 'a[href*="/xem-phim/"]',
    read: (doc, pageUrl) => readWatchPage2(doc, pageUrl),
    readDetail: (doc, pageUrl) => readFilmDetail2(doc, pageUrl),
    servers: {
      nodes: (doc) => [...doc.querySelectorAll(SERVER_TAB)],
      container: (doc) => doc.querySelector(SERVER_TAB)?.closest('.nav,.nav-tabs,[role="tablist"]') || doc.querySelector(SERVER_TAB)?.parentElement || null,
      label: (node) => node.getAttribute("data-rr-ui-event-key") || text(node),
      selected: (node) => node.classList.contains("is-playing") || node.classList.contains("active"),
      translations: (doc) => [...doc.querySelectorAll(SERVER_TAB)].map((node) => {
        const label = node.getAttribute("data-rr-ui-event-key") || text(node);
        return {
          node,
          label,
          language: qqLanguage(label),
          selected: node.classList.contains("is-playing") || node.classList.contains("active"),
          source: ""
        };
      }).filter((entry) => entry.language)
    }
  });
  function qqLanguage(label) {
    const direct = translationKey(label);
    if (direct) return direct;
    return /song-ngu/.test(normalize(label)) ? "vietsub" : "";
  }
  function movieData2(doc = document, pageUrl = location.href) {
    const target = url(pageUrl);
    const slug = safeDecode(target?.pathname.match(/^\/(?:phim|xem-phim)\/([^/.]+)(?:\.\d+)?\/?$/)?.[1] || "");
    const entry = nextData(doc, pageUrl).find(
      (data) => data?.movie && Array.isArray(data.movie.episodes) && data.movie.episodes.some((ep) => ep && Number.isFinite(Number(ep.id)) && typeof ep.server === "string") && (!slug || data.movie.slug === slug)
    );
    return entry?.movie || null;
  }
  function episodeLinksOf(doc, slug, pageUrl) {
    const origin = url(pageUrl)?.origin;
    return [...doc.querySelectorAll('a[href*="/xem-phim/"]')].map((node) => {
      const target = url(node.getAttribute("href"), pageUrl);
      const match = target?.origin === origin && target.pathname.match(WATCH3);
      if (!match || safeDecode(match[1]) !== slug || !match[2]) return null;
      return {
        node,
        id: match[2],
        url: target.href,
        path: target.pathname,
        label: text(node),
        active: node.classList.contains("a19ybs") || node.classList.contains("active") || node.classList.contains("on-air") || node.getAttribute("aria-current") === "page"
      };
    }).filter(Boolean);
  }
  var isMojibake = (value) => /Ã|Â|â€/.test(String(value || ""));
  function cleanEpisodeLabel(ep, linkLabel, fallback) {
    if (linkLabel) return linkLabel;
    const raw = String(ep?.name || "").trim();
    if (raw && !isMojibake(raw)) return /^\d+$/.test(raw) ? "T\u1EADp " + raw : raw;
    const fromSlug = String(ep?.slug || "").match(/(\d+)/)?.[1];
    return fromSlug ? "T\u1EADp " + Number(fromSlug) : fallback;
  }
  function cleanEpisodeKey(ep, linkLabel) {
    if (linkLabel) {
      const key = episodeKey(linkLabel);
      if (!key.startsWith("special:")) return key;
    }
    const slug = String(ep?.slug || "");
    if (slug && !isMojibake(slug)) {
      const key = episodeKey(slug);
      if (!key.startsWith("special:")) return key;
    }
    const name = String(ep?.name || "");
    if (name && !isMojibake(name)) {
      const key = episodeKey(name);
      if (!key.startsWith("special:")) return key;
    }
    const num = (slug + " " + name).match(/\b0*(\d+)\b/)?.[1];
    return num ? "ep:" + Number(num) : "special:" + (ep?.id || "1");
  }
  function filmMeta2(doc, pageUrl, movie) {
    const parsed = watchRoute(nextQQ, pageUrl) || detailRoute(nextQQ, pageUrl);
    if (!parsed) return null;
    const { source: _source, data: _data, ...meta } = readFilm(nextQQ, parsed.slug, doc, pageUrl);
    return {
      ...meta,
      slug: parsed.slug,
      film: filmSlug(parsed.slug),
      family: nextQQ.id,
      title: movie?.name || meta.title,
      originalTitle: cleanOriginal(movie?.origin_name || meta.originalTitle),
      year: String(movie?.publish_year || movie?.year || meta.year || extractTitleYear(movie?.name, doc.title) || ""),
      poster: movie?.poster || movie?.thumbnail || meta.poster
    };
  }
  function readWatchPage2(doc = document, pageUrl = location.href) {
    const parsed = watchRoute(nextQQ, pageUrl);
    if (!parsed) return null;
    const movie = movieData2(doc, pageUrl);
    const meta = filmMeta2(doc, pageUrl, movie);
    const domLinks = episodeLinksOf(doc, parsed.slug, pageUrl);
    const activeTab = doc.querySelector(`${SERVER_TAB}.is-playing`) || doc.querySelector(`${SERVER_TAB}.active`);
    const activeServerLabel = activeTab?.getAttribute("data-rr-ui-event-key") || text(activeTab);
    const activeDom = parsed.episodeId && domLinks.find((link) => link.id === parsed.episodeId) || domLinks.find((link) => link.active) || domLinks[0] || null;
    const activeId = parsed.episodeId || activeDom?.id || "";
    const allEpisodes = movie?.episodes || [];
    const currentEp = activeId && allEpisodes.find((ep) => String(ep.id) === activeId) || activeServerLabel && allEpisodes.find((ep) => ep.server === activeServerLabel) || allEpisodes[0] || null;
    const server = currentEp?.server || activeServerLabel || "";
    const language = qqLanguage(server);
    const epLabel = cleanEpisodeLabel(currentEp, activeDom?.label, "T\u1EADp 1");
    const epKey = cleanEpisodeKey(currentEp, activeDom?.label);
    let next = null;
    if (activeDom) {
      const idx = domLinks.indexOf(activeDom);
      const nextDom = idx >= 0 ? domLinks[idx + 1] : null;
      if (nextDom) {
        next = {
          url: nextDom.url,
          path: nextDom.path,
          episode: nextDom.label || nextDom.id,
          episodeKey: episodeKey(nextDom.label),
          language
        };
      }
    }
    if (!next && currentEp && epKey.startsWith("ep:")) {
      const wanted = "ep:" + (Number(epKey.slice(3)) + 1);
      const sameServer = allEpisodes.filter((ep) => ep.server === server);
      const nextEp = sameServer.find((ep) => cleanEpisodeKey(ep, "") === wanted);
      if (nextEp) {
        const path = `/xem-phim/${encodeURIComponent(parsed.slug)}.${nextEp.id}`;
        next = {
          url: new URL(path, url(pageUrl).origin).href,
          path,
          episode: cleanEpisodeLabel(nextEp, "", "T\u1EADp " + (Number(epKey.slice(3)) + 1)),
          episodeKey: wanted,
          language
        };
      }
    }
    return {
      ...meta,
      slug: parsed.slug,
      episode: epLabel,
      episodeKey: epKey,
      path: parsed.path,
      language,
      server,
      url: url(pageUrl).href,
      next
    };
  }
  function readFilmDetail2(doc = document, pageUrl = location.href) {
    const movie = movieData2(doc, pageUrl);
    const meta = filmMeta2(doc, pageUrl, movie);
    if (!meta) return null;
    const episodes = [];
    const seen = /* @__PURE__ */ new Set();
    const origin = url(pageUrl).origin;
    for (const ep of movie?.episodes || []) {
      if (!ep?.id) continue;
      const key = cleanEpisodeKey(ep, "");
      const language = qqLanguage(ep.server);
      const path = `/xem-phim/${encodeURIComponent(meta.slug)}.${ep.id}`;
      const slot = `${key}|${language}|${path}`;
      if (seen.has(slot)) continue;
      seen.add(slot);
      episodes.push({
        url: new URL(path, origin).href,
        path,
        episode: cleanEpisodeLabel(ep, "", String(ep.id)),
        episodeKey: key,
        language
      });
    }
    if (!episodes.length) {
      for (const link of episodeLinksOf(doc, meta.slug, pageUrl)) {
        const key = episodeKey(link.label);
        const slot = `${key}||${link.path}`;
        if (seen.has(slot)) continue;
        seen.add(slot);
        episodes.push({ url: link.url, path: link.path, episode: link.label, episodeKey: key, language: "" });
      }
    }
    return {
      ...meta,
      url: url(pageUrl).href,
      path: url(pageUrl).pathname,
      isWatch: !!watchRoute(nextQQ, pageUrl),
      episodes
    };
  }

  // motchill/lib/sites/adapters/next-revive.js
  var MIRROR = '[data-mc-server-container="next-revive"]';
  var nextRevive = defineSite({
    id: "next-revive",
    detect: ({ isNext, has }) => isNext && has("#site-root.site-with-catfish"),
    episodeInQuery: true,
    fullIsFirstEpisode: true,
    spaEpisodeLinks: true,
    watchRoute(target) {
      const match = target.pathname.match(/^\/xem-phim\/([^/]+)\/?$/);
      const number = target.searchParams.has("tap") ? target.searchParams.get("tap") : "1";
      if (!match || !/^\d{1,5}$/.test(number) || Number(number) < 1 || /\.trailer$/i.test(match[1])) return null;
      return { slug: safeDecode(match[1]), episode: "tap-" + Number(number), path: target.pathname + target.search };
    },
    detailRoute: pathDetail(/^\/phim\/([^/]+)\/?$/),
    search: { path: "/tim-kiem", param: "q" },
    searchCatalog,
    home: [
      { selector: "main#main-content .site-main-rails__center", position: "prepend" },
      { selector: "main#main-content", position: "prepend" },
      { selector: "main", position: "prepend" }
    ],
    homeFallback: false,
    episodeLinks: 'a[href*="/xem-phim/"]',
    read: (doc, pageUrl) => readWatchPage3(doc, pageUrl),
    readDetail: (doc, pageUrl) => readFilmDetail3(doc, pageUrl),
    servers: {
      nodes: (doc) => [...serverContainer(doc)?.querySelectorAll(":scope > div > button") || []],
      container: (doc) => serverContainer(doc),
      // Buttons carry no ARIA state; undefined falls back to the generic markers.
      selected: (node) => node.classList.contains("text-[#39FF89]") && [...node.classList].some((name) => name.startsWith("shadow-[")) || void 0,
      source: (_node, title, doc, pageUrl) => serverSource2(title, doc, pageUrl),
      translations: (doc, pageUrl) => readServers4(doc, pageUrl)
    },
    ads: {
      // Ẩn đúng component/vị trí quảng cáo cả trước/sau hydrate; giữ site-root,
      // main, card phim, link/search/server và iframe player. ins được loader
      // Revive clone nhưng giữ data-revive-id nên CSS tiếp tục khớp.
      css: `
      .catfish-banner,
      aside[aria-label="Qu\u1EA3ng c\xE1o"],
      .home-rail-mini-banner,
      .site-rail-ad,
      .site-rail-promo,
      .site-header-promo,
      .site-footer-promo,
      .revive-popup-banner,
      .revive-popup-probe,
      .revive-frame,
      ins[data-revive-id],
      section[data-placement][data-placement-format],
      /* Detail/watch c\xF3 danh s\xE1ch t\xE0i tr\u1EE3 ri\xEAng: \u1EA3nh ad v\xE0 text link l\xE0 anh em.
         \u1EA8n c\u1EA3 section \u0111\xE3 x\xE1c minh; gi\u1EEF sidebar phim/trending/ranking/comment. */
      section[aria-labelledby~="sb-partners"]:has(section[data-placement="inline"][data-zone-id] .revive-frame),
      .movie-card-may-logo,
      img[alt="MAY88"][src*="may-logo"],
      .gift-modal:has(.revive-frame),
      .gift-modal:has(ins[data-revive-id]),
      .fixed.inset-0:has(.revive-popup-banner) {
        display: none !important;
      }
      /* Hai rail qu\u1EA3ng c\xE1o b\u1ECB b\u1ECF: center kh\xF4ng \u0111\u01B0\u1EE3c r\u01A1i v\xE0o c\u1ED9t 120px c\u0169. */
      .site-main-rails { grid-template-columns: minmax(0, 1fr) !important; }
      #site-root.site-with-catfish { padding-bottom: 0 !important; }
    `
    }
  });
  async function searchCatalog(query, { signal, fetch }) {
    const api = new URL("/api/hub/search", location.origin);
    for (const [key, value] of Object.entries({ q: query, page: "1", page_size: "24" })) api.searchParams.set(key, value);
    const response = await fetch(api.href, { signal, credentials: "same-origin" });
    if (!response.ok) return [];
    const items = (await response.json())?.items;
    return (Array.isArray(items) ? items : []).filter((item) => item && typeof item.slug === "string" && item.slug).map((item) => ({
      url: new URL("/phim/" + encodeURIComponent(item.slug), location.origin).href,
      slug: item.slug,
      film: filmSlug(item.slug),
      title: String(item.title || ""),
      originalTitle: String(item.origin_name || ""),
      year: item.year ? String(item.year) : "",
      isWatch: false
    }));
  }
  var serverContainer = (doc) => doc.querySelector(MIRROR) || serverNodes(doc)[0]?.parentElement?.parentElement || null;
  function readServers4(doc, pageUrl) {
    const data = embeddedData(doc, pageUrl);
    const number = Number(url(pageUrl)?.searchParams.get("tap") || data?.initialDigits || 1);
    return serverNodes(doc).map((node) => {
      const label = text(node);
      const entry = data?.episodes.find((ep) => numberOf(ep) === number && normalize(ep.server) === normalize(label));
      return {
        node,
        label,
        language: translationKey(label),
        selected: isSelected(node),
        source: url(entry?.link, pageUrl)?.href || ""
      };
    }).filter((entry) => entry.language);
  }
  function serverSource2(title, doc, pageUrl) {
    const data = embeddedData(doc, pageUrl);
    const number = Number(url(pageUrl)?.searchParams.get("tap") || data?.initialDigits || 1);
    const matches = (data?.episodes || []).filter(
      (ep) => normalize(ep.server) === normalize(title) && numberOf(ep) === number
    );
    return matches.length === 1 ? matches[0].link : "";
  }
  function serverNodes(doc = document) {
    const mirror = doc.querySelector('[data-mc-server-container="next-revive"]');
    if (mirror) return [...mirror.querySelectorAll("[data-mc-server-key]")];
    const heading = [...doc.querySelectorAll("p")].find((node) => normalize(text(node)) === "chon-server");
    return heading ? [...heading.parentElement.querySelectorAll(":scope > div > button")] : [];
  }
  function embeddedData(doc = document, pageUrl = location.href) {
    const target = url(pageUrl);
    const match = target?.pathname.match(/^\/(?:phim|xem-phim)\/([^/]+)\/?$/);
    if (!match) return null;
    const slug = safeDecode(match[1]);
    const data = nextData(doc, pageUrl).filter((entry) => entry.slug === slug);
    const identity = data.find((entry) => entry.name && entry.initialDigits != null) || {};
    const episodes = data.find((entry) => Array.isArray(entry.episodes)) || {};
    return {
      ...identity,
      ...episodes,
      slug,
      episodes: (episodes.episodes || []).filter(
        (ep) => ep && typeof ep.slug === "string" && typeof ep.server === "string" && url(ep.link, pageUrl)
      )
    };
  }
  function numberOf(ep) {
    if (isFull(ep)) return 1;
    const label = normalize(ep?.label);
    return Number(label.match(/^(?:tap-)?0*(\d+)$/)?.[1] || normalize(ep?.slug).match(/^tap-0*(\d+)(?:-|$)/)?.[1]) || 0;
  }
  function isFull(ep) {
    return normalize(ep?.label) === "full" || /^tap-full(?:-|$)/.test(normalize(ep?.slug));
  }
  function isSelected(node) {
    return node.getAttribute("aria-pressed") === "true" || node.getAttribute("aria-selected") === "true" || node.classList.contains("text-[#39FF89]") || node.classList.contains("shadow-[0_0_8px_0_rgba(108,254,0,1)]");
  }
  function sameEmbed(a, b, base) {
    const ua = url(a, base), ub = url(b, base);
    if (!ua || !ub) return false;
    if (ua.href === ub.href) return true;
    return ua.origin === ub.origin && ua.pathname === ub.pathname && /^\/embed\/\d+\/\d+\/?$/.test(ua.pathname);
  }
  function currentLanguage(doc, data, number, pageUrl) {
    const chosen = serverNodes(doc).filter(isSelected);
    if (chosen.length === 1) return translationKey(text(chosen[0]));
    const frames = playerFrames(doc, pageUrl);
    const exact = data.episodes.filter(
      (ep) => numberOf(ep) === number && frames.some((frame) => sameEmbed(frame.getAttribute("src"), ep.link, pageUrl))
    );
    const matched = [...new Set(exact.map((ep) => translationKey(ep.server)).filter(Boolean))];
    if (matched.length === 1) return matched[0];
    const initial = data.episodes.filter((ep) => numberOf(ep) === number && ep.lane === data.initialLane);
    const initialLanguages = [...new Set(initial.map((ep) => translationKey(ep.server)).filter(Boolean))];
    return initialLanguages.length === 1 ? initialLanguages[0] : "";
  }
  function filmMeta3(doc, pageUrl, data) {
    const parsed = watchRoute(nextRevive, pageUrl) || detailRoute(nextRevive, pageUrl);
    if (!parsed) return null;
    const { source: _source, data: _data, ...meta } = readFilm(nextRevive, parsed.slug, doc, pageUrl);
    return {
      ...meta,
      slug: parsed.slug,
      film: filmSlug(parsed.slug),
      family: nextRevive.id,
      title: data.name || data.movieTitle || meta.title,
      originalTitle: cleanOriginal(data.origin || meta.originalTitle),
      year: String(data.year || meta.year || extractTitleYear(text(doc.querySelector("h1")), doc.title) || ""),
      poster: data.posterSrc || meta.poster
    };
  }
  function episodeUrl2(pageUrl, slug, number) {
    const target = new URL("/xem-phim/" + encodeURIComponent(slug), url(pageUrl).origin);
    target.searchParams.set("tap", String(number));
    return target.href;
  }
  function readWatchPage3(doc = document, pageUrl = location.href) {
    const parsed = watchRoute(nextRevive, pageUrl);
    if (!parsed) return null;
    const data = embeddedData(doc, pageUrl);
    const meta = filmMeta3(doc, pageUrl, data);
    const number = Number(parsed.episode.slice(4));
    const language = currentLanguage(doc, data, number, pageUrl);
    const current2 = data.episodes.find(
      (ep) => numberOf(ep) === number && (!language || translationKey(ep.server) === language)
    );
    const full = isFull(current2);
    const next = !full && language && data.episodes.find((ep) => !isFull(ep) && numberOf(ep) === number + 1 && translationKey(ep.server) === language);
    const initial = Number(data.initialDigits);
    const selectedEpisode = [
      ...doc.querySelectorAll('a[aria-current="page"],button[aria-current="page"],a[href*="/xem-phim/"]')
    ].find((el) => {
      const isSelected3 = el.getAttribute("aria-current") === "page" || el.classList.contains("bg-[#C58560]");
      return isSelected3 && numberOf({ label: text(el) }) > 0;
    });
    const visibleNumber = selectedEpisode ? numberOf({ label: text(selectedEpisode) }) : initial;
    if (visibleNumber && visibleNumber !== number && !playerFrames(doc, pageUrl).some(
      (frame) => data.episodes.some((ep) => numberOf(ep) === number && sameEmbed(frame.getAttribute("src"), ep.link, pageUrl))
    ))
      return null;
    return {
      ...meta,
      ...parsed,
      episodeKey: full ? "full" : "ep:" + number,
      episode: current2?.label || "T\u1EADp " + number,
      language,
      url: url(pageUrl).href,
      next: next ? {
        url: episodeUrl2(pageUrl, parsed.slug, number + 1),
        path: "/xem-phim/" + encodeURIComponent(parsed.slug) + "?tap=" + (number + 1),
        episode: next.label,
        episodeKey: "ep:" + (number + 1),
        language
      } : null
    };
  }
  function readFilmDetail3(doc = document, pageUrl = location.href) {
    const data = embeddedData(doc, pageUrl);
    if (!data) return null;
    const meta = filmMeta3(doc, pageUrl, data);
    if (!meta) return null;
    const episodes = [];
    const seen = /* @__PURE__ */ new Set();
    for (const entry of data.episodes) {
      const number = numberOf(entry), language = translationKey(entry.server), full = isFull(entry);
      const slot = number + "|" + language;
      if (!number || !language || seen.has(slot)) continue;
      seen.add(slot);
      const target = full ? new URL("/xem-phim/" + encodeURIComponent(data.slug), url(pageUrl).origin).href : episodeUrl2(pageUrl, data.slug, number);
      episodes.push({
        url: target,
        path: new URL(target).pathname + new URL(target).search,
        episode: entry.label,
        episodeKey: full ? "full" : "ep:" + number,
        language
      });
    }
    if (!episodes.length)
      for (const link of doc.querySelectorAll('a[href*="/xem-phim/"]')) {
        const target = url(link.getAttribute("href"), pageUrl);
        const watch = target && watchRoute(nextRevive, target.href);
        if (target?.origin !== url(pageUrl).origin || watch?.slug !== data.slug) continue;
        episodes.push({
          url: target.href,
          path: watch.path,
          episode: watch.episode,
          episodeKey: episodeKey(watch.episode),
          language: ""
        });
        break;
      }
    return {
      ...meta,
      url: url(pageUrl).href,
      path: url(pageUrl).pathname,
      isWatch: !!watchRoute(nextRevive, pageUrl),
      episodes
    };
  }

  // motchill/lib/sites/adapters/nuxt.js
  var PLAYER2 = 'section[aria-label="Tr\xECnh ph\xE1t t\u1EADp phim"]';
  var SERVER = `${PLAYER2} button`;
  var isSelected2 = (node) => node.classList.contains("bg-[#00CC4C]");
  var nuxt = defineSite({
    id: "nuxt",
    detect: ({ assets, has }) => /\/_nuxt\//.test(assets) && has("#__nuxt"),
    playButton: `${PLAYER2} .aspect-video button`,
    watchRoute: pathRoute(/^\/xem-phim\/([^/]+)\/([^/.]+)\/?$/),
    detailRoute: pathDetail(/^\/phim\/([^/]+)\/?$/),
    search: { path: "/tim-kiem", param: "q" },
    home: [
      { selector: "main#main-content > div > section:nth-of-type(2)", position: "before" },
      { selector: "main#main-content", position: "prepend" }
    ],
    episodeLinks: 'section[aria-label^="Danh s\xE1ch c\xE1c t\u1EADp"] a[href]',
    servers: {
      nodes: (doc) => labelledServers(doc, SERVER).map(({ node }) => node),
      selected: isSelected2,
      translations: (doc) => labelledServers(doc, SERVER).map((entry) => ({ ...entry, selected: isSelected2(entry.node) }))
    }
  });

  // motchill/lib/sites/adapters/ophim.js
  var LISTING = "(?:danh-sach|the-loai|quoc-gia|nam|tim-kiem|phim|xem-phim)";
  function cleanNames({ title, original }, doc) {
    const confirmed = (value, node) => {
      const clean = String(value).replace(/\s+Motchill\s*$/i, "").trim();
      const heading = node?.getAttribute("title") || text(node);
      return clean !== value && normalize(clean) === normalize(heading) ? heading.trim() : value;
    };
    return {
      title: confirmed(title, doc.querySelector('h1[itemprop="name"] a[title],h1 [itemprop="name"]')),
      original: confirmed(original, doc.querySelector("h2.real-name a[title],h2 .real-name"))
    };
  }
  var shared = {
    search: { path: "/", param: "s" },
    home: [
      { selector: ".list-films", position: "before" },
      { selector: ".film-moi", position: "before" },
      { selector: "#content", position: "prepend" }
    ],
    episodeLinks: ".list-episode a[href],#episodes a[href]",
    linkLanguage: (_target, link) => {
      const group = link?.closest?.("#episodes > span");
      return group ? translationKey(text(group.querySelector("h3"))) : "";
    },
    servers: { buttons: ".streaming-server", containers: ".tip-change-server,.control-items__servers" },
    cleanNames,
    lockable: true,
    nativeCompletion: true,
    embedFrame: "#player iframe",
    legacyPositionKey: "OPCMS-PlayerPosition-",
    directSource: true,
    ads: {
      // Banner trên/dưới, banner dưới trình phát, popup, nút "Ẩn QC" và menu chia sẻ.
      css: `
      .cat-footer-wrapper,
      .cat-header-wrapper,
      .container-aam,
      .container-aam-player,
      .aam-banner-wrapper,
      #popup-overlay,
      .hide-qc,
      .mc-toast,
      .jwplayer .jw-settings-sharing,
      .jwplayer .jw-sharing-menu {
        display: none !important;
      }
    `,
      // Popup có thể đã khoá cuộn trang trước khi script chạy.
      prepare() {
        if (document.body) document.body.style.overflow = "";
      }
    }
  };
  var classicRoute = /^\/xem-phim\/([^/]+)\/([^/]+)\/?$/;
  var ophimClassic = defineSite({
    ...shared,
    id: "ophim-classic",
    detect: ({ path, listedEpisodes }) => classicRoute.test(path) && listedEpisodes.some((episode) => classicRoute.test(episode)),
    watchRoute: pathRoute(classicRoute),
    detailRoute: pathDetail(/^\/(?:xem-phim|phim)\/([^/]+)\/?$/)
  });
  var nestedRoute = pathRoute(/^\/(?:phim|xem-phim)\/([^/]+)\/([^/]+)\/?$/);
  var rootRoute = pathRoute(new RegExp(`^/(?!${LISTING}/)([^/]+)/(tap-[^/]+)/?$`, "i"));
  var nestedDetail2 = pathDetail(/^\/phim\/([^/]+)\/?$/);
  var rootDetail = pathDetail(/^\/(?!(?:danh-sach|the-loai|quoc-gia|nam|tim-kiem)\/)([a-z0-9-]+)-\d{3,}\/?$/i);
  var ophim = defineSite({
    ...shared,
    id: "ophim",
    detect: ({ assets, listedEpisodes, has }) => /\/themes\/ophim-theme-motchill[^/]*\//.test(assets) || /\/themes\/motchill\//.test(assets) && (has(".streaming-server,#player-video,#episodes,.list-episode,.list-films") || listedEpisodes.some((episode) => /^\/[^/]+\/tap-[^/]+\/?$/i.test(episode))) || has(".tip-change-server,.server-episode-block,.phoneContent") && listedEpisodes.some((episode) => /^\/(?:phim\/)?[^/]+\/[^/]+\/?$/.test(episode)),
    watchRoute: (target) => nestedRoute(target) || rootRoute(target),
    detailRoute: (target) => nestedDetail2(target) || rootDetail(target)
  });

  // motchill/lib/sites/adapters/phimhay.js
  var WATCH4 = /^\/xem-phim\/([^/.]+)\.([\w-]{6,})\/?$/;
  var DETAIL = /^\/phim\/([^/.]+)\.([\w-]{6,})\/?$/;
  var TRANSLATIONS = { 1: "vietsub", 3: "thuyet-minh" };
  var SERVER2 = ".pc-server-item";
  var seasonSlug = (slug, season) => season > 1 ? `${slug}-phan-${season}` : slug;
  var translationOf = (target) => TRANSLATIONS[target.searchParams.get("ver") || 1] || "";
  var numberParam = (target, name) => Number(target.searchParams.get(name) || 1);
  var phimhay = defineSite({
    id: "phimhay",
    detect: ({ isNext, doc, pathOf, has }) => isNext && !has("iframe#embed-player") && [...doc.querySelectorAll('a[href*="/phim/"],a[href*="/xem-phim/"]')].some((a) => {
      const path = pathOf(a.getAttribute("href"));
      const match = path.match(DETAIL) || path.match(WATCH4);
      return !!match && !/^\d+$/.test(match[2]);
    }),
    episodeInQuery: true,
    // After a server is chosen the application pins that source and ignores its own episode links.
    needsPageLoad: true,
    watchRoute(target) {
      const match = target.pathname.match(WATCH4);
      const episode = numberParam(target, "ep");
      if (!match || !Number.isInteger(episode) || episode < 1) return null;
      return {
        slug: seasonSlug(match[1], numberParam(target, "ss")),
        episode: "tap-" + episode,
        path: target.pathname + target.search
      };
    },
    detailRoute(target) {
      const match = target.pathname.match(DETAIL);
      return match ? { slug: match[1], path: target.pathname, isWatch: false } : null;
    },
    search: { path: "/tim-kiem", param: "q" },
    home: [
      { selector: "#wrapper .cards-row", position: "before" },
      { selector: "#wrapper", position: "prepend" }
    ],
    episodeLinks: ".de-eps a.item[href]",
    // The address names the translation being watched; the episode tabs only list others.
    selectVariant: ({ page }) => ({ language: translationOf(page) }),
    linkLanguage: translationOf,
    servers: {
      buttons: SERVER2,
      container: (doc) => doc.querySelector(".player-dock") || doc.querySelector(".watch-player"),
      // The rest of the button repeats the episode number and quality.
      label: (node) => text(node.querySelector("strong")),
      translations: (doc) => labelledServers(doc, SERVER2, { labelOf: (node) => text(node.querySelector("strong")) })
    }
  });

  // motchill/lib/sites/adapters/vn2.js
  var WATCH5 = /^\/phim\/([^/]+)\/(tap-(?:\d+|full))-(vietsub|thuyet-minh|long-tieng)(?:-[a-z0-9-]*?)?-(\d+)\/?$/i;
  var vn2 = defineSite({
    id: "vn2",
    detect: ({ has }) => has("#main .devsite-top-section"),
    // The page redirects the whole tab when it finds itself in an iframe.
    needsPageLoad: true,
    watchRoute({ pathname: path }) {
      const match = path.match(WATCH5);
      return match ? { slug: match[1], episode: match[2].toLowerCase(), path } : null;
    },
    detailRoute: pathDetail(/^\/phim\/([^/]+?)-\d+\/?$/),
    home: [
      { selector: "#content", position: "prepend" },
      { selector: "#main", position: "prepend" }
    ],
    poster: (doc) => doc.querySelector('img[alt^="Avatar: Phim"]')?.src || "",
    episodeLinks: "#listSub a[href],#listTm a[href]",
    selectVariant: ({ page }) => ({ language: translationKey(page.pathname.match(WATCH5)?.[3]) }),
    linkLanguage: (target) => translationKey(target.pathname.match(WATCH5)?.[3]),
    servers: {
      areRoutes: true,
      translations: () => [],
      container: (doc) => doc.querySelector(".boxplay .num_film2")
    }
  });

  // motchill/lib/sites/adapters/wrapper.js
  var wrapper = defineSite({
    id: "iframe-wrapper",
    wrapper: true,
    // Không coi iframe quảng cáo/YouTube/trình phát m3u8 là bản web gốc.
    detect: ({ doc, pageUrl }) => [...doc.querySelectorAll("iframe[src]")].some((el) => {
      const target = url(el.getAttribute("src"), pageUrl);
      return target && isMotchill(target.hostname) && /\/(?:xem-phim|phim|play)\//.test(target.pathname);
    })
  });
  var unknown = defineSite({ id: "unknown", supported: false, detect: () => true });

  // motchill/lib/sites/core/signals.js
  function pageSignals(doc = document, pageUrl = location.href) {
    const pathOf = (value) => url(value, pageUrl)?.pathname || "";
    const lazy = (compute) => {
      let done = false, value;
      return () => done ? value : (done = true, value = compute());
    };
    const assets = lazy(
      () => [...doc.querySelectorAll("script[src],link[href]")].map((el) => pathOf(el.getAttribute("src") || el.getAttribute("href"))).join("\n")
    );
    const listedEpisodes = lazy(
      () => [...doc.querySelectorAll(".list-episode a[href]")].map((el) => pathOf(el.getAttribute("href")))
    );
    return {
      doc,
      pageUrl,
      path: pathOf(pageUrl),
      pathOf,
      has: (selector) => !!doc.querySelector(selector),
      get assets() {
        return assets();
      },
      get listedEpisodes() {
        return listedEpisodes();
      },
      get isNext() {
        return /\/_next\//.test(assets()) || !!doc.querySelector("#__NEXT_DATA__");
      }
    };
  }

  // motchill/lib/sites/registry.js
  var SITE_ADAPTERS = [
    apiphim,
    dooplay,
    myui,
    chibiflix,
    nextRevive,
    nextCity,
    nextQQ,
    phimhay,
    nextNative,
    nextjs,
    nuxt,
    vn2,
    mct,
    ophimClassic,
    ophim,
    wrapper
  ];
  var byId = new Map([...SITE_ADAPTERS, unknown].map((adapter) => [adapter.id, adapter]));
  var adapterById = (id) => byId.get(id) || unknown;
  function detectAdapter(doc = document, pageUrl = location.href) {
    const page = pageSignals(doc, pageUrl);
    return SITE_ADAPTERS.find((adapter) => adapter.detect(page)) || unknown;
  }

  // motchill/lib/sites/index.js
  function createMotchillSites() {
    const resolve = (id, doc, pageUrl) => id ? adapterById(id) : detectAdapter(doc, pageUrl);
    const { parentOrigin, allowedContext, runWhenAllowed } = createAuthorization();
    return {
      fetch: nativeFetch,
      adapter: resolve,
      detect: (doc = document, pageUrl = location.href) => detectAdapter(doc, pageUrl).id,
      route: (value, id, base = location.href) => watchRoute(resolve(id), value, base),
      detailRoute: (value, id, base = location.href) => detailRoute(resolve(id), value, base),
      searchUrl: (query, id, pageUrl = location.href, doc = document) => searchUrl(resolve(id, doc, pageUrl), query, pageUrl, doc),
      read: (doc = document, pageUrl = location.href, id) => readPage(resolve(id, doc, pageUrl), doc, pageUrl),
      readDetail: (doc = document, pageUrl = location.href, id) => readDetail(resolve(id, doc, pageUrl), doc, pageUrl),
      readCatalog: (doc = document, pageUrl = location.href, id) => readCatalog(resolve(id, doc, pageUrl), doc, pageUrl),
      translationServers: (doc = document, id, pageUrl) => translationServers(resolve(id, doc, pageUrl), doc, pageUrl),
      homeMount: (id, doc = document, pageUrl = location.href) => homeMount(resolve(id, doc, pageUrl), doc),
      nextProviderState,
      nextProviderButtons,
      parentOrigin,
      allowedContext,
      runWhenAllowed,
      embedHosts,
      isMotchill,
      knownEmbedPage,
      mediaSourceMatches,
      episodeKey,
      filmSlug,
      normalize,
      translationKey,
      sameFilm,
      sameEpisode,
      url,
      visible,
      isPrepared,
      findVideo,
      playerFrames
    };
  }

  // shared/engines/hls-access.js
  var registryKey = Symbol.for("media-userscripts.hls-owners.v1");

  // shared/player/buffering.js
  var nonnegative = (n) => Number.isFinite(n) && n >= 0 && n <= 1e12;
  function validLoadMetrics(value) {
    return !!value && nonnegative(value.ahead) && ["loading", "buffering", "playing", "paused", "ready", "ended", "error"].includes(value.status) && (value.bytesPerSecond === null || nonnegative(value.bytesPerSecond)) && typeof value.online === "boolean" && ["native", "observed", "expanded", "limited"].includes(value.bufferPolicy);
  }

  // shared/player/persistent-media.js
  var mediaURL = (value) => {
    if (typeof value !== "string" || value.length > 8192) return null;
    try {
      const u = new URL(value);
      return /^https?:$/.test(u.protocol) && !u.username && !u.password ? u.href : null;
    } catch {
      return null;
    }
  };
  function mediaPlaylist(value) {
    if (!value || typeof value !== "object") return null;
    const file = mediaURL(value.file || value.sources?.[0]?.file);
    if (!file) return null;
    const result = { file, type: "hls", tracks: [] };
    if (value.sources != null) {
      if (!Array.isArray(value.sources) || value.sources.length > 30) return null;
      result.sources = [];
      for (const item of value.sources) {
        const url2 = mediaURL(item?.file);
        if (!url2) return null;
        result.sources.push({
          file: url2,
          type: "hls",
          ...typeof item.label === "string" ? { label: item.label.slice(0, 100) } : {}
        });
      }
      if (!result.sources.length) return null;
    }
    if (value.tracks != null) {
      if (!Array.isArray(value.tracks) || value.tracks.length > 100) return null;
      for (const item of value.tracks) {
        if (!["captions", "subtitles", "thumbnails"].includes(item?.kind)) continue;
        if (item.kind === "thumbnails" && !item.file) continue;
        const url2 = mediaURL(item.file);
        if (!url2) return null;
        result.tracks.push({
          file: url2,
          kind: item.kind,
          label: String(item.label || "").slice(0, 100),
          srclang: String(item.srclang || "").slice(0, 30),
          default: item.default === true
        });
      }
    }
    return result;
  }

  // motchill/lib/video-bridge.js
  function createMotchillVideoBridge(sites2, channel, options = {}) {
    const nonce = () => Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => n.toString(16)).join("-");
    const parentOrigin = sites2.parentOrigin();
    const trustedOrigin = (origin) => {
      const parsed = sites2.url(origin);
      return parsed && (sites2.isMotchill(parsed.hostname) || sites2.embedHosts.has(parsed.hostname));
    };
    const sourceFrames = (values) => [
      ...new Set(
        (Array.isArray(values) ? values : []).slice(0, 8).filter((value) => typeof value === "string" && value.length <= 8192 && /^https?:\/\//i.test(value)).map((value) => sites2.url(value)).filter((value) => value && !value.username && !value.password && trustedOrigin(value.origin)).map((value) => value.href)
      )
    ].slice(0, 8);
    const mediaSource = (value) => {
      if (typeof value !== "string" || value.length > 8192 || !/^https?:\/\//i.test(value)) return "";
      const parsed = sites2.url(value);
      return parsed && !parsed.username && !parsed.password ? parsed.href : "";
    };
    function localMediaSource(video) {
      const native = mediaSource(video.currentSrc || video.src);
      if (native) return native;
      const root = video.closest(".jwplayer");
      const pageWin = typeof unsafeWindow === "undefined" ? window : unsafeWindow;
      if (!root?.id || !root.isConnected || typeof pageWin.jwplayer !== "function") return "";
      try {
        const player = pageWin.jwplayer(root.id);
        if (player?.getContainer?.() !== root || typeof player.getPlaylistItem !== "function") return "";
        const active = [...root.querySelectorAll("video")].filter(
          (node) => sites2.visible(node) && !sites2.isPrepared(node) && !node.closest(".jw-flag-ads,[data-ad]")
        );
        if (active.length !== 1 || active[0] !== video) return "";
        return mediaSource(player.getPlaylistItem()?.file);
      } catch (_) {
        return "";
      }
    }
    const sessions = /* @__PURE__ */ new Map();
    let upstream = null;
    let remote = null;
    let activeFrame = null;
    let local = null;
    let localOff = () => {
    };
    let role = "current";
    let managed = false;
    let roleFromParent = false;
    let nativeGestures = false;
    let lastStarted = false;
    let startGeneration = 0;
    let seekStartOff = () => {
    };
    let relayFrame = null;
    let parentContext = null, parentFullscreen = false, parentPresented = window.top === window;
    const nextRequests = /* @__PURE__ */ new Map();
    const replacementRequests = /* @__PURE__ */ new Map();
    let localReplacement = null;
    const providerIdentity = (value) => value && typeof value.id === "string" && /^[1-9]\d*$/.test(value.id) && typeof value.movieId === "string" && /^[1-9]\d*$/.test(value.movieId) && Number.isSafeInteger(value.season) && value.season >= 1 && value.season <= 1e3 && typeof value.server === "string" && value.server.length < 200 && sites2.translationKey(value.server) ? { id: value.id, movieId: value.movieId, season: value.season, server: value.server } : null;
    function readParentContext(value, origin) {
      const target = sites2.url(value?.url), route = target && sites2.route(target.href, value?.family);
      const originHost = sites2.url(origin)?.hostname || "";
      const originMatches = !!target && (target.origin === origin || sites2.embedHosts.has(originHost));
      const routeEp = route && sites2.episodeKey(route.episode);
      const validEpisode = routeEp === value?.episodeKey || sites2.adapter(value?.family).fullIsFirstEpisode && routeEp === "ep:1" && value?.episodeKey === "full";
      const validLanguage = value?.language === "" || !!sites2.translationKey(value?.language);
      if (!target || !originMatches || !sites2.isMotchill(target.hostname) || !route || route.slug !== value.slug || !validEpisode || !validLanguage)
        return null;
      const result = Object.fromEntries(
        ["url", "family", "slug", "film", "episode", "episodeKey", "language", "server"].map((key) => [
          key,
          String(value[key] || "").slice(0, 2048)
        ])
      );
      if (Number.isFinite(value.introSeconds) && value.introSeconds >= 0 && value.introSeconds <= 300)
        result.introSeconds = value.introSeconds;
      const next = sites2.url(value.next?.url), nextRoute = next && sites2.route(next.href, result.family);
      if (next?.origin === target.origin && nextRoute?.slug === route.slug && Number(sites2.episodeKey(nextRoute.episode).replace("ep:", "")) === Number(result.episodeKey.replace("ep:", "")) + 1)
        result.next = { url: next.href };
      return result;
    }
    const remotes = /* @__PURE__ */ new Map();
    function frames() {
      const ordinary = sites2.playerFrames();
      if (!options.includePrepared) return ordinary;
      const prepared = [
        ...document.querySelectorAll('iframe[data-mc-managed="episode"],iframe[data-mc-managed="provider"]')
      ].filter((frame) => {
        const target = sites2.url(frame.src);
        return frame.isConnected && target && (frame.dataset.mcManaged === "provider" ? sites2.knownEmbedPage(target.href) : target.origin === location.origin);
      });
      return [.../* @__PURE__ */ new Set([...ordinary, ...prepared])];
    }
    function documentRole() {
      if (roleFromParent) return role;
      try {
        if (window.frameElement?.dataset.mcManaged === "episode") {
          managed = true;
          return window.frameElement.dataset.mcRole || role;
        }
      } catch (_) {
      }
      return role;
    }
    function setRole(frame, value) {
      const session = sessions.get(frame);
      if (!session || !["prepared", "current"].includes(value)) return;
      session.assignedRole = value;
      frame.contentWindow?.postMessage(
        {
          tag: channel,
          type: "role",
          token: session.token,
          role: value,
          managed: true,
          presented: parentPresented && !sites2.isPrepared(frame) && value === "current"
        },
        session.origin
      );
    }
    function hello(frame, session) {
      const currentRole = documentRole();
      const ownContext = sites2.read();
      const introSeconds = window.top === window ? options.introSeconds?.() : parentContext?.introSeconds ?? options.introSeconds?.();
      const context = ownContext ? { ...ownContext, introSeconds } : parentContext;
      frame.contentWindow?.postMessage(
        {
          tag: channel,
          type: "hello",
          token: session.token,
          managed: ["episode", "provider"].includes(frame.dataset.mcManaged) || managed,
          role: session.assignedRole || frame.dataset.mcRole || currentRole,
          presented: parentPresented && !sites2.isPrepared(frame),
          context,
          fullscreen: Boolean(document.fullscreenElement?.contains(frame) || parentFullscreen)
        },
        session.origin
      );
    }
    function openSession(frame, origin) {
      const previous = sessions.get(frame);
      if (previous?.loaded) frame.removeEventListener("load", previous.loaded);
      const session = { token: nonce(), origin, src: frame.src };
      session.loaded = () => {
        if (sessions.get(frame) !== session || !frame.isConnected || frame.src !== session.src) return;
        session.token = nonce();
        session.seenAt = 0;
        remotes.delete(frame);
        if (activeFrame === frame) {
          activeFrame = null;
          remote = null;
        }
        if (relayFrame === frame) relayFrame = null;
        hello(frame, session);
      };
      sessions.set(frame, session);
      frame.addEventListener("load", session.loaded);
      return session;
    }
    function validRemote(frame) {
      const receiver = remotes.get(frame);
      const session = sessions.get(frame);
      return receiver && receiver.session === session && frame.isConnected && frame.src === session.src && Date.now() - (session.seenAt || 0) <= 1e4 ? receiver : void 0;
    }
    function relayRemote() {
      if (remote && validRemote(remote.frame)) return remote;
      if (!managed) return null;
      const wantedRole = documentRole();
      const selected = frames().map(validRemote).find(
        (receiver) => receiver && (receiver.state.role === wantedRole || receiver.frame.dataset.mcRole === wantedRole)
      );
      return selected || relayFrame && validRemote(relayFrame) || null;
    }
    class RemoteVideo extends EventTarget {
      constructor(frame, session) {
        super();
        this.frame = frame;
        this.session = session;
        this.state = {};
      }
      get currentTime() {
        return this.state.position || 0;
      }
      set currentTime(value) {
        this.command("seek", value);
      }
      get duration() {
        return this.state.duration || 0;
      }
      get readyState() {
        return this.state.readyState ?? (this.duration > 0 ? 1 : 0);
      }
      get paused() {
        return this.state.paused !== false;
      }
      get ended() {
        return !!this.state.ended;
      }
      get playbackRate() {
        return this.state.playbackRate || 1;
      }
      set playbackRate(value) {
        this.command("rate", value);
      }
      get muted() {
        return !!this.state.muted;
      }
      get volume() {
        const value = this.state.volume;
        return Number.isFinite(value) && value >= 0 && value <= 1 ? value : void 0;
      }
      set muted(value) {
        this.command("mute", !!value);
      }
      get isConnected() {
        return this.frame.isConnected && sites2.visible(this.frame) && this.frame.src === this.session.src;
      }
      closest() {
        return null;
      }
      play() {
        this.command("play");
        return Promise.resolve();
      }
      pause() {
        this.command("pause");
      }
      replaceMedia(value, signal) {
        if (validRemote(this.frame) !== this || !this.state.localPresentation || !this.state.playlist || !value?.playlist || signal?.aborted)
          return Promise.reject(new Error("Ngu\u1ED3n kh\xF4ng c\xF2n hi\u1EC7n h\xE0nh"));
        const id = nonce(), mediaId = this.state.mediaId, token = this.session.token, frame = this.frame, origin = this.session.origin;
        return new Promise((resolve, reject) => {
          const finish = (fn, result) => {
            clearTimeout(timer);
            signal?.removeEventListener("abort", cancel);
            replacementRequests.delete(id);
            fn(result);
          };
          const cancel = () => {
            frame.contentWindow?.postMessage({ tag: channel, type: "cancel-replace", token, id }, origin);
          };
          const timer = setTimeout(() => {
            cancel();
            finish(reject, new Error("Ch\u01B0a x\xE1c nh\u1EADn \u0111\u1ED5i ngu\u1ED3n"));
          }, 43e3);
          replacementRequests.set(id, {
            frame,
            token,
            resolve: (result) => finish(resolve, result),
            reject: (error) => finish(reject, signal?.aborted ? Object.assign(error, { name: "AbortError" }) : error)
          });
          signal?.addEventListener("abort", cancel, { once: true });
          frame.contentWindow.postMessage({ tag: channel, type: "replace-media", token, id, mediaId, value }, origin);
        });
      }
      command(action, value) {
        if (validRemote(this.frame) !== this) return false;
        if (action === "start-zero") this.state = { ...this.state, startedAtZero: false, paused: true };
        this.frame.contentWindow?.postMessage(
          { tag: channel, type: "command", token: this.session.token, mediaId: this.state.mediaId, action, value },
          this.session.origin
        );
        return true;
      }
    }
    function state() {
      const currentRole = documentRole();
      const video = sites2.findVideo();
      observeLocal(video);
      if (video) {
        const page = sites2.read();
        return {
          position: Number.isFinite(video.currentTime) ? video.currentTime : 0,
          duration: Number.isFinite(video.duration) ? video.duration : 0,
          paused: video.paused,
          readyState: video.readyState,
          playbackRate: video.playbackRate,
          muted: video.muted,
          volume: video.volume,
          error: video.error ? { code: video.error.code } : null,
          buffered: video.buffered?.length ? video.buffered.end(0) : 0,
          startedAtZero: lastStarted,
          managed,
          role: currentRole,
          nativeGestures,
          ended: video.ended,
          played: video.played?.length > 0,
          ad: !!video.closest(".jw-flag-ads,[data-ad]"),
          mediaId: video.currentSrc || video.src || "",
          mediaSource: localMediaSource(video),
          sourceFrames: [],
          page,
          direct: !!page && !!video.closest(".jwplayer") && sites2.adapter().directSource,
          ...options.customState?.(video) || {}
        };
      }
      if (local?.isConnected && local.closest(".jw-flag-ads,[data-ad]"))
        return { position: 0, duration: 0, paused: true, ad: true, direct: false, page: null };
      const selected = relayRemote();
      return selected?.state ? {
        ...selected.state,
        sourceFrames: sourceFrames([selected.frame.src, ...sourceFrames(selected.state.sourceFrames)]),
        page: sites2.read() || selected.state.page,
        managed,
        role: currentRole
      } : null;
    }
    function sendState() {
      if (!upstream) return;
      const value = state();
      window.parent.postMessage({ tag: channel, type: "state", token: upstream.token, value }, upstream.origin);
    }
    function requestFullscreen() {
      if (documentRole() !== "current") return;
      if (upstream)
        window.parent.postMessage({ tag: channel, type: "fullscreen-toggle", token: upstream.token }, upstream.origin);
      else document.dispatchEvent(new CustomEvent("mc-fullscreen-request"));
    }
    function requestNext() {
      if (documentRole() !== "current") return false;
      if (upstream) {
        if (nextRequests.size) return false;
        const id = nonce(), mediaId = state()?.mediaId;
        if (!mediaId) return false;
        return new Promise((resolve) => {
          const timer = setTimeout(() => {
            nextRequests.delete(id);
            resolve("timeout");
          }, 45e3);
          nextRequests.set(id, { resolve, timer, mediaId, token: upstream.token });
          window.parent.postMessage(
            { tag: channel, type: "next-episode", token: upstream.token, id, mediaId },
            upstream.origin
          );
        });
      }
      return options.onNext?.() || false;
    }
    function requestIntro() {
      const value = state();
      if (documentRole() !== "current" || !upstream || !value?.mediaId || value.ad) return false;
      window.parent.postMessage(
        { tag: channel, type: "intro-episode", token: upstream.token, mediaId: value.mediaId },
        upstream.origin
      );
      return true;
    }
    window.addEventListener("message", (event) => {
      const data = event.data;
      if (!data || data.tag !== channel || !trustedOrigin(event.origin)) return;
      if (event.source === window.parent && window.parent !== window && parentOrigin === event.origin) {
        if (data.type === "cancel-replace" && upstream?.token === data.token && localReplacement?.id === data.id) {
          localReplacement.controller.abort();
          return;
        }
        if (data.type === "replace-media" && upstream?.token === data.token) {
          const video = sites2.findVideo(), value2 = data.value, provider = providerIdentity(value2?.provider), playlist = mediaPlaylist(value2?.playlist);
          if (localReplacement || !options.replaceMedia || !video || video.closest(".jw-flag-ads,[data-ad]") || typeof data.mediaId !== "string" || !data.mediaId || data.mediaId !== (video.currentSrc || video.src || "") || typeof data.id !== "string" || !/^[a-f0-9-]{16,100}$/.test(data.id) || !playlist || !provider || !Number.isFinite(value2.position) || value2.position < 0 || typeof value2.paused !== "boolean" || typeof value2.muted !== "boolean" || !Number.isFinite(value2.volume) || value2.volume < 0 || value2.volume > 1)
            return;
          const job = { id: data.id, token: data.token, controller: new AbortController() };
          localReplacement = job;
          Promise.resolve(
            options.replaceMedia(
              video,
              {
                playlist,
                provider,
                position: value2.position,
                paused: value2.paused,
                muted: value2.muted,
                volume: value2.volume
              },
              job.controller.signal
            )
          ).then(
            () => {
              if (localReplacement === job && upstream?.token === job.token && !job.controller.signal.aborted) {
                sendState();
                window.parent.postMessage(
                  { tag: channel, type: "replace-result", token: job.token, id: job.id, ok: true },
                  upstream.origin
                );
              }
            },
            () => {
              if (localReplacement === job && upstream?.token === job.token) {
                sendState();
                window.parent.postMessage(
                  { tag: channel, type: "replace-result", token: job.token, id: job.id, ok: false },
                  upstream.origin
                );
              }
            }
          ).finally(() => {
            if (localReplacement === job) localReplacement = null;
          });
          return;
        }
        if (data.type === "next-result" && upstream?.token === data.token && typeof data.id === "string") {
          const request = nextRequests.get(data.id);
          if (request && request.token === data.token && data.mediaId === request.mediaId && (data.status === "navigating" || request.mediaId === state()?.mediaId) && ["navigating", "missing", "error"].includes(data.status)) {
            clearTimeout(request.timer);
            nextRequests.delete(data.id);
            request.resolve(data.status);
          }
          return;
        }
        if (data.type === "hello" && typeof data.token === "string" && data.token.length < 100) {
          if (upstream?.token !== data.token) localReplacement?.controller.abort();
          upstream = { token: data.token, origin: event.origin };
          parentContext = readParentContext(data.context, event.origin);
          parentFullscreen = data.fullscreen === true;
          parentPresented = data.presented !== false;
          if (data.managed && ["prepared", "current"].includes(data.role)) {
            managed = true;
            role = data.role;
            roleFromParent = true;
            for (const frame2 of frames()) setRole(frame2, role);
            document.dispatchEvent(new CustomEvent("mc-player-role", { detail: { role, managed } }));
          }
          options.onHello?.();
          sendState();
        }
        if (data.type === "role" && upstream?.token === data.token && data.managed && ["prepared", "current"].includes(data.role)) {
          managed = true;
          role = data.role;
          roleFromParent = true;
          if (typeof data.presented === "boolean") parentPresented = data.presented;
          for (const frame2 of frames()) setRole(frame2, role);
          document.dispatchEvent(new CustomEvent("mc-player-role", { detail: { role, managed } }));
        }
        if (data.type === "command" && upstream?.token === data.token) {
          if (data.action === "play-audible" && (typeof data.mediaId !== "string" || !data.mediaId || documentRole() === "prepared"))
            return;
          if (data.action === "initialize-play-audible" && documentRole() === "prepared") return;
          if (data.action === "restore-audio" && (typeof data.mediaId !== "string" || !data.mediaId || documentRole() === "prepared" || typeof data.value?.muted !== "boolean" || !Number.isFinite(data.value?.volume) || data.value.volume < 0 || data.value.volume > 1))
            return;
          const video = sites2.findVideo();
          observeLocal(video);
          if (!video) {
            const relay = relayRemote();
            if (data.mediaId && data.mediaId !== relay?.state?.mediaId) return;
            return relay?.command(data.action, data.value);
          }
          if (data.mediaId && data.mediaId !== (video.currentSrc || video.src || "")) return;
          if (data.action === "initialize-play-audible") {
            if (video.closest(".jw-flag-ads,[data-ad]") || video.error || video.readyState !== 0) return;
            options.initializePlayAudible?.(video);
            return;
          }
          if (data.action === "play-audible") {
            if (video.closest(".jw-flag-ads,[data-ad]") || video.error || video.readyState < 1) return;
            options.playAudible?.(video);
            return;
          }
          if (data.action === "restore-audio") {
            if (video.closest(".jw-flag-ads,[data-ad]") || video.error || video.readyState < 1) return;
            options.restoreAudio?.(video, data.value);
            return;
          }
          if (typeof data.action === "string" && data.action.startsWith("track-")) {
            if (typeof data.mediaId !== "string" || !data.mediaId || data.mediaId !== (video.currentSrc || video.src || "") || video.closest(".jw-flag-ads,[data-ad]") || video.error || video.readyState < 1)
              return;
            options.selectTrack?.(video, data.action.slice(6), data.value);
            return;
          }
          if (data.action === "seek" && Number.isFinite(data.value) && data.value >= 0 && data.value < video.duration) {
            video.currentTime = data.value;
          }
          if (data.action === "play") video.play()?.catch(() => {
          });
          if (data.action === "pause") video.pause();
          if (data.action === "reveal-controls") document.dispatchEvent(new CustomEvent("mc-reveal-controls"));
          if (data.action === "mute" && typeof data.value === "boolean") {
            if (!options.setMute?.(video, data.value)) video.muted = data.value;
          }
          if (data.action === "rate" && Number.isFinite(data.value) && data.value >= 0.25 && data.value <= 4)
            video.playbackRate = data.value;
          if (data.action === "start-zero") {
            const operation = ++startGeneration;
            lastStarted = false;
            seekStartOff();
            const enforceMute = () => {
              if (operation === startGeneration && !parentPresented && !video.muted) video.muted = true;
            };
            video.muted = true;
            let sought = false;
            try {
              const jwRoot = video.closest?.(".jwplayer");
              const pageWin = typeof unsafeWindow === "undefined" ? window : unsafeWindow;
              const jwApi = jwRoot?.id && typeof pageWin.jwplayer === "function" ? pageWin.jwplayer(jwRoot.id) : null;
              if (jwApi && typeof jwApi.seek === "function") {
                jwApi.setMute?.(true);
                jwApi.seek(0);
                sought = true;
              }
            } catch (_) {
            }
            if (!sought) video.currentTime = 0;
            const source = video.currentSrc || video.src || "";
            const start2 = () => {
              if (operation !== startGeneration) return;
              enforceMute();
              if (video.currentTime > 0.5 || video.seeking) return;
              video.removeEventListener("seeked", start2);
              video.removeEventListener("volumechange", enforceMute);
              seekStartOff = () => {
              };
              Promise.resolve(video.play()).then(() => {
                if (operation !== startGeneration || video !== local || !video.isConnected || source !== (video.currentSrc || video.src || "") || video.currentTime > 3 || video.paused)
                  return;
                enforceMute();
                lastStarted = true;
                sendState();
              }).catch(() => {
                if (operation === startGeneration) {
                  lastStarted = false;
                  sendState();
                }
              });
            };
            video.addEventListener("seeked", start2);
            video.addEventListener("volumechange", enforceMute);
            seekStartOff = () => {
              video.removeEventListener("seeked", start2);
              video.removeEventListener("volumechange", enforceMute);
            };
            start2();
          }
        }
        return;
      }
      const frame = frames().find((el) => el.contentWindow === event.source);
      if (!frame || sites2.url(frame.src)?.origin !== event.origin) return;
      let session = sessions.get(frame);
      if (data.type === "intro-episode") {
        const receiver2 = validRemote(frame);
        if (!session || data.token !== session.token || session.src !== frame.src || session.origin !== event.origin || !receiver2?.state.localPresentation || receiver2.state.ad || receiver2.state.changing || frame.dataset.mcRole === "prepared" || receiver2.state.role === "prepared" || !data.mediaId || data.mediaId !== receiver2.state.mediaId || Date.now() - (session.lastIntro || 0) < 500)
          return;
        session.lastIntro = Date.now();
        if (upstream) requestIntro();
        else options.onIntro?.();
        return;
      }
      if (data.type === "replace-result") {
        const request = replacementRequests.get(data.id);
        if (!request || request.frame !== frame || request.token !== data.token || session?.token !== data.token || session.src !== frame.src || session.origin !== event.origin)
          return;
        if (data.ok === true) request.resolve(true);
        else request.reject(new Error("Kh\xF4ng \u0111\u1ED5i \u0111\u01B0\u1EE3c ngu\u1ED3n trong phi\xEAn"));
        return;
      }
      if (data.type === "next-episode") {
        const receiver2 = validRemote(frame);
        if (!session || data.token !== session.token || session.src !== frame.src || session.origin !== event.origin || !(receiver2?.state?.nativeEnhanced || receiver2?.state?.localPresentation) || !receiver2.state.customCapable || receiver2.state.ad || frame.dataset.mcRole === "prepared" || receiver2.state.role === "prepared" || !data.mediaId || data.mediaId !== receiver2.state.mediaId || typeof data.id !== "string" || !/^[a-f0-9-]{16,100}$/.test(data.id) || session.nextPending)
          return;
        const currentSession = session;
        session.nextPending = true;
        Promise.resolve(upstream ? requestNext() : options.onNext?.()).then((ok) => {
          if (validRemote(frame) !== receiver2 || sessions.get(frame) !== currentSession || receiver2.state.mediaId !== data.mediaId && ok !== true && ok !== "navigating")
            return;
          const status = ok === true || ok === "navigating" ? "navigating" : ok === "error" || ok === "timeout" ? "error" : "missing";
          frame.contentWindow.postMessage(
            { tag: channel, type: "next-result", token: session.token, id: data.id, mediaId: data.mediaId, status },
            session.origin
          );
        }).catch(() => {
          if (validRemote(frame) === receiver2 && sessions.get(frame) === currentSession)
            frame.contentWindow.postMessage(
              {
                tag: channel,
                type: "next-result",
                token: session.token,
                id: data.id,
                mediaId: data.mediaId,
                status: "error"
              },
              session.origin
            );
        }).finally(() => {
          currentSession.nextPending = false;
        });
        return;
      }
      if (data.type === "fullscreen-toggle") {
        const receiver2 = validRemote(frame);
        if (!session || session.token !== data.token || session.origin !== event.origin || session.src !== frame.src || !receiver2 || frame.dataset.mcRole === "prepared" || receiver2.state.role === "prepared")
          return;
        requestFullscreen();
        return;
      }
      if (data.type === "ready") {
        remotes.delete(frame);
        if (relayFrame === frame) relayFrame = null;
        if (activeFrame === frame) {
          activeFrame = null;
          remote = null;
        }
        session = openSession(frame, event.origin);
        hello(frame, session);
        return;
      }
      if (data.type !== "state" || !session || session.token !== data.token || session.origin !== event.origin || session.src !== frame.src)
        return;
      let value = data.value;
      if (value === null) {
        remotes.delete(frame);
        if (frame === activeFrame) {
          remote = null;
          activeFrame = null;
        }
        return;
      }
      if (!value || !Number.isFinite(value.position) || !Number.isFinite(value.duration) || value.position < 0 || value.duration < 0 || value.position > value.duration + 1)
        return;
      const load2 = validLoadMetrics(value.load) ? Object.fromEntries(
        ["ahead", "status", "bytesPerSecond", "online", "bufferPolicy"].map((key) => [key, value.load[key]])
      ) : null;
      value = { ...value, load: load2 };
      const tracks = {};
      for (const group of ["quality", "audio", "captions"]) {
        const items = value.tracks?.[group];
        if (Array.isArray(items) && items.length <= 100 && items.every(
          (item) => item && Number.isInteger(item.id) && item.id >= 0 && item.id < 100 && typeof item.label === "string" && item.label.length <= 100 && typeof item.active === "boolean"
        ))
          tracks[group] = items.map(({ id, label, active }) => ({ id, label, active }));
      }
      const adBreaks = Array.isArray(value.adBreaks) && value.adBreaks.length <= 20 ? value.adBreaks.filter(
        (b) => b && Number.isFinite(b.start) && Number.isFinite(b.end) && b.start >= 0 && b.end > b.start && Number.isFinite(b.duration) && b.duration > 0 && b.source === "hls"
      ).map(({ start: start2, end, duration, source }) => ({ start: start2, end, duration, source })) : [];
      value = {
        ...value,
        mediaSource: mediaSource(value.mediaSource),
        nativeEnhanced: value.nativeEnhanced === true,
        customCapable: value.customCapable === true,
        initializable: value.initializable === true,
        played: value.played === true,
        tracks,
        adBreaks,
        localPresentation: value.localPresentation === true,
        playlist: channel === "motchill-player-controls-v2" ? mediaPlaylist(value.playlist) : null,
        provider: providerIdentity(value.provider),
        changing: value.changing === true
      };
      if (sites2.embedHosts.has(sites2.url(frame.src).hostname))
        value = {
          ...value,
          page: null,
          direct: false,
          sourceFrames: sourceFrames(value.sourceFrames).filter((value2) => sites2.knownEmbedPage(value2))
        };
      else value = { ...value, sourceFrames: sourceFrames(value.sourceFrames) };
      session.seenAt = Date.now();
      let receiver = remotes.get(frame);
      if (!receiver || receiver.session !== session) {
        receiver = new RemoteVideo(frame, session);
        remotes.set(frame, receiver);
      }
      const previous = receiver.state;
      const changedMedia = previous.mediaId && value.mediaId && previous.mediaId !== value.mediaId;
      if (changedMedia || previous.ad !== value.ad && (previous.ad || value.ad))
        receiver.dispatchEvent(new Event("emptied"));
      receiver.state = value;
      relayFrame = frame;
      const prepared = frame.dataset.mcRole === "prepared" || value.role === "prepared";
      if (!prepared) {
        activeFrame = frame;
        remote = receiver;
      } else if (frame === activeFrame) {
        activeFrame = null;
        remote = null;
      }
      if ((!previous.duration || changedMedia || previous.ad && !value.ad) && value.duration)
        receiver.dispatchEvent(new Event("loadedmetadata"));
      receiver.dispatchEvent(new Event("timeupdate"));
      if (!previous.paused && value.paused) receiver.dispatchEvent(new Event("pause"));
      if (value.ended && !previous.ended) receiver.dispatchEvent(new Event("ended"));
      sendState();
    });
    function observeLocal(video) {
      if (!video || video === local) return;
      localOff();
      local = video;
      lastStarted = false;
      startGeneration++;
      seekStartOff();
      seekStartOff = () => {
      };
      const invalidateStart = () => {
        if (video !== local) return;
        startGeneration++;
        lastStarted = false;
        seekStartOff();
        seekStartOff = () => {
        };
        sendState();
      };
      const events = ["loadedmetadata", "timeupdate", "pause", "ended", "playing", "error", "ratechange"];
      video.addEventListener("loadstart", invalidateStart);
      video.addEventListener("emptied", invalidateStart);
      for (const type of events) video.addEventListener(type, sendState);
      localOff = () => {
        video.removeEventListener("loadstart", invalidateStart);
        video.removeEventListener("emptied", invalidateStart);
        for (const type of events) video.removeEventListener(type, sendState);
      };
    }
    function poll() {
      const currentFrames = frames();
      for (const [frame, session] of sessions) {
        if (!currentFrames.includes(frame) || frame.src !== session.src || Date.now() - (session.seenAt || Date.now()) > 1e4) {
          frame.removeEventListener("load", session.loaded);
          sessions.delete(frame);
          remotes.delete(frame);
        }
      }
      if (remote && (!currentFrames.includes(activeFrame) || !validRemote(activeFrame))) {
        remote = null;
        activeFrame = null;
      }
      for (const frame of currentFrames) {
        if (!sessions.has(frame)) {
          const target = sites2.url(frame.src);
          const session = openSession(frame, target.origin);
          hello(frame, session);
        } else if (channel === "motchill-player-controls-v2") hello(frame, sessions.get(frame));
      }
      if (parentOrigin && window.parent !== window && trustedOrigin(parentOrigin) && !upstream)
        window.parent.postMessage({ tag: channel, type: "ready" }, parentOrigin);
      const video = sites2.findVideo();
      observeLocal(video);
      sendState();
      return video || (remote?.isConnected ? remote : null);
    }
    return {
      poll,
      state,
      setRole,
      requestFullscreen,
      requestNext,
      requestIntro,
      get parentContext() {
        return parentContext;
      },
      get parentFullscreen() {
        return parentFullscreen;
      },
      get parentPresented() {
        return parentPresented;
      },
      getFrame: validRemote,
      setNativeGestures(value) {
        nativeGestures = value === true;
      },
      get role() {
        return documentRole();
      },
      get managed() {
        documentRole();
        return managed;
      },
      get remote() {
        return remote;
      }
    };
  }

  // motchill/history/finder.js
  var FETCH_TIMEOUT = 1e4;
  function createFilmFinder(sites2) {
    function hasFilmConflict(a, b) {
      if (!a || !b) return true;
      const seasonOf = (item) => item.season || sites2.normalize([item.title, item.originalTitle, item.slug].filter(Boolean).join(" ")).match(/(?:^|-)(?:phan|season|part)-(\d{1,3})(?:-|$)/)?.[1] || "";
      const sa = seasonOf(a);
      const sb = seasonOf(b);
      if (sa && sb && String(sa) !== String(sb)) return true;
      if (a.year && b.year && String(a.year) !== String(b.year)) return true;
      return ["imdb", "tmdb"].some(
        (k) => a.externalIds?.[k] && b.externalIds?.[k] && a.externalIds[k] !== b.externalIds[k]
      );
    }
    function candidateMatches(show, cand) {
      if (hasFilmConflict(show, cand)) return false;
      if (sites2.sameFilm(show, cand)) return true;
      const st = sites2.normalize(show.title);
      const ct = sites2.normalize(cand.title);
      const so = sites2.normalize(show.originalTitle);
      const co = sites2.normalize(cand.originalTitle);
      return !!(st && ct && st === ct || so && co && so === co);
    }
    function verifiedSameFilm(show, detail) {
      if (!detail || hasFilmConflict(show, detail)) return false;
      if (sites2.sameFilm(show, detail)) return true;
      const so = sites2.normalize(show.originalTitle);
      const doTitle = sites2.normalize(detail.originalTitle);
      if (so && doTitle && so !== doTitle) return false;
      const st = sites2.normalize(show.title);
      const dt = sites2.normalize(detail.title);
      return !!(show.year && detail.year && String(show.year) === String(detail.year) && String(show.season || "") === String(detail.season || "") && st && dt && st === dt);
    }
    function pickEpisode(episodes, show) {
      const list = Array.isArray(episodes) ? episodes : [];
      const exact = list.find(
        (ep) => ep.episodeKey === show.episodeKey && (!show.language || ep.language === show.language)
      );
      if (exact) return exact;
      return null;
    }
    async function fetchDoc(targetUrl, signal) {
      const target = sites2.url(targetUrl, location.href);
      if (!target || target.origin !== location.origin) throw new Error("cross-origin-blocked");
      const controller = new AbortController();
      const makeErr = (msg, name) => {
        try {
          return new DOMException(msg, name);
        } catch (e) {
          const err = new Error(msg);
          err.name = name;
          return err;
        }
      };
      const timer = setTimeout(() => controller.abort(makeErr("Qu\xE1 th\u1EDDi gian ch\u1EDD", "TimeoutError")), FETCH_TIMEOUT);
      const onAbort = () => controller.abort(signal.reason || makeErr("\u0110\xE3 h\u1EE7y", "AbortError"));
      if (signal) {
        if (signal.aborted) {
          clearTimeout(timer);
          throw signal.reason || makeErr("\u0110\xE3 h\u1EE7y", "AbortError");
        }
        signal.addEventListener("abort", onAbort, { once: true });
      }
      try {
        const response = await sites2.fetch(target.href, { signal: controller.signal, credentials: "same-origin" });
        if (!response.ok) throw new Error("HTTP " + response.status);
        if (response.url && sites2.url(response.url)?.origin !== location.origin)
          throw new Error("cross-origin-redirect-blocked");
        const html = await response.text();
        return new DOMParser().parseFromString(html, "text/html");
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", onAbort);
      }
    }
    function rankCandidates(show, list) {
      const unique = /* @__PURE__ */ new Map();
      for (const item of list) {
        if (!item?.url || !candidateMatches(show, item)) continue;
        if (!unique.has(item.url)) unique.set(item.url, item);
      }
      return [...unique.values()].sort((a, b) => (sites2.sameFilm(show, b) ? 1 : 0) - (sites2.sameFilm(show, a) ? 1 : 0));
    }
    async function resolveShow(show, signal) {
      const candidates = [...rankCandidates(show, sites2.readCatalog(document, location.href))];
      if (!candidates.length) {
        const { searchCatalog: searchCatalog2 } = sites2.adapter();
        for (const query of [show.title, show.originalTitle].filter(Boolean)) {
          if (searchCatalog2) {
            try {
              candidates.push(...rankCandidates(show, await searchCatalog2(query, { signal, fetch: sites2.fetch })));
              if (candidates.length) break;
            } catch (e) {
              if (e?.name === "AbortError") throw e;
            }
          }
          const queryUrl = sites2.searchUrl(query, void 0, location.href, document);
          if (!queryUrl) continue;
          const searchDoc = await fetchDoc(queryUrl, signal);
          candidates.push(...rankCandidates(show, sites2.readCatalog(searchDoc, queryUrl)));
          if (candidates.length) break;
        }
      }
      let matchedDetail = null;
      for (const cand of candidates.slice(0, 3)) {
        const detailDoc = await fetchDoc(cand.url, signal);
        let detail = sites2.readDetail(detailDoc, cand.url);
        if (!verifiedSameFilm(show, detail)) continue;
        matchedDetail = detail;
        let episode = pickEpisode(detail.episodes, show);
        if (!episode && !detail.isWatch && detail.episodes.length > 0) {
          const probeEp = detail.episodes.find((ep) => ep.episodeKey === show.episodeKey) || detail.episodes[0];
          const watchDoc = await fetchDoc(probeEp.url, signal);
          const watchDetail = sites2.readDetail(watchDoc, probeEp.url);
          if (verifiedSameFilm(show, watchDetail)) {
            episode = pickEpisode(watchDetail.episodes, show);
            if (episode) return { status: "found", url: episode.url, detailUrl: detail.url, detail: watchDetail };
          }
        }
        if (episode) return { status: "found", url: episode.url, detailUrl: detail.url, detail };
      }
      if (matchedDetail) {
        if (!matchedDetail.episodes.length)
          return { status: "needs-hydration", detailUrl: matchedDetail.url, detail: matchedDetail };
        return {
          status: "missing-episode",
          detailUrl: matchedDetail.url,
          detail: matchedDetail,
          searchUrl: sites2.searchUrl(show.title || show.originalTitle || show.slug, null, location.href, document)
        };
      }
      return {
        status: "not-found",
        searchUrl: sites2.searchUrl(show.title || show.originalTitle || show.slug, null, location.href, document)
      };
    }
    return { resolveShow, pickEpisode, verifiedSameFilm };
  }

  // motchill/history/home-section.js
  var MAX_SHOWS = 20;
  var CSS = `
.mh-continue{box-sizing:border-box;width:100%;max-width:1200px;margin:12px auto 20px;padding:12px;border-radius:8px;color:#fff;background:#171717;position:relative;z-index:1;overflow:hidden}
.mh-continue h2{font:600 18px/1.3 sans-serif;margin:0 0 10px}
.mh-status{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:0 0 10px;padding:8px 10px;border-radius:6px;background:#242424;font:13px/1.4 sans-serif;color:#eee}
.mh-status a,.mh-status button{padding:4px 10px;border-radius:4px;border:1px solid #555;background:#333;color:#fff;font:12px sans-serif;text-decoration:none;cursor:pointer}
.mh-row{display:flex;gap:12px;overflow-x:auto;-webkit-overflow-scrolling:touch;scroll-snap-type:x proximity}
.mh-card{position:relative;flex:0 0 132px;scroll-snap-align:start}
.mh-card a{display:block;color:inherit;text-decoration:none}
.mh-card img{display:block;width:100%;height:186px;object-fit:cover;border-radius:6px}
.mh-card strong,.mh-card span{display:block;margin:6px 0;font:13px/1.35 sans-serif}
.mh-card span{font-size:12px;color:#bbb}
.mh-card button{position:absolute;top:4px;right:4px;min-width:28px;min-height:28px;line-height:1;border:0;border-radius:50%;background:#222d;color:#fff;font-size:20px;cursor:pointer}
.mh-menu{color:inherit;white-space:nowrap;padding:8px}
@media (min-width:640px){.mh-continue{margin:16px auto 24px;padding:16px}
.mh-continue h2{font-size:21px;margin-bottom:12px}
.mh-row{gap:14px}
.mh-card{flex:0 0 150px}
.mh-card img{height:210px}
.mh-card strong{font-size:14px}}
`;
  function createHomeSection(sites2, store, finder, resume) {
    let section = null;
    let statusBar = null;
    let rendered = "";
    let activeLookup = null;
    const style = document.createElement("style");
    style.id = "mh-style";
    function go(targetUrl) {
      const target = sites2.url(targetUrl, location.href);
      if (target && target.origin === location.origin) location.assign(target.href);
    }
    function showStatus(text2, actions = []) {
      if (!section?.isConnected) return;
      if (!statusBar || !statusBar.isConnected) {
        statusBar = document.createElement("div");
        statusBar.className = "mh-status";
        statusBar.setAttribute("role", "status");
        const row = section.querySelector(".mh-row");
        if (row) section.insertBefore(statusBar, row);
        else section.append(statusBar);
      }
      statusBar.replaceChildren();
      const msg = document.createElement("span");
      msg.textContent = text2;
      statusBar.append(msg);
      for (const act of actions) {
        if (act.href) {
          const a = document.createElement("a");
          a.className = act.className || "mh-action";
          a.href = act.href;
          a.textContent = act.label;
          statusBar.append(a);
        } else if (act.onClick) {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = act.className || "mh-action";
          btn.textContent = act.label;
          btn.addEventListener("click", act.onClick);
          statusBar.append(btn);
        }
      }
    }
    function clearStatus() {
      statusBar?.remove();
      statusBar = null;
    }
    function resumeUrl(show) {
      const local = show.sources?.[location.hostname]?.[store.episodeSlot(show)] || !show.language && show.sources?.[location.hostname]?.[show.episodeKey];
      if (local) {
        const localUrl = sites2.url(local, location.href);
        if (localUrl?.origin === location.origin && sites2.route(localUrl.href)) return localUrl.href;
      }
      const last = sites2.url(show.url);
      if (last && last.origin === location.origin && sites2.route(last.href)) return last.href;
      for (const entry of sites2.readCatalog(document, location.href)) {
        if (entry.isWatch && sites2.sameFilm(show, entry) && entry.episodeKey === show.episodeKey && (!show.language || entry.language === show.language))
          return entry.url;
      }
      return null;
    }
    async function openCrossOriginResume(show) {
      activeLookup?.abort();
      const controller = new AbortController();
      activeLookup = controller;
      const label = show.title || show.slug;
      showStatus(`\u0110ang t\xECm "${label}" tr\xEAn ${location.hostname}...`, [
        {
          label: "H\u1EE7y",
          className: "mh-cancel",
          onClick: () => {
            controller.abort();
            if (activeLookup === controller) activeLookup = null;
            showStatus("\u0110\xE3 h\u1EE7y t\xECm phim.", [{ label: "\u0110\xF3ng", className: "mh-dismiss", onClick: clearStatus }]);
          }
        }
      ]);
      try {
        const result = await finder.resolveShow(show, controller.signal);
        if (controller.signal.aborted || activeLookup !== controller) return;
        activeLookup = null;
        if (result.status === "found") {
          if (show.language) resume.request(show, result.url);
          showStatus(`\u0110ang m\u1EDF tr\xEAn ${location.hostname}...`, [
            { label: "M\u1EDF ngay", className: "mh-target-link", href: result.url }
          ]);
          go(result.url);
        } else if (result.status === "needs-hydration") {
          resume.request(show, result.detailUrl);
          showStatus(`\u0110ang m\u1EDF trang phim tr\xEAn ${location.hostname}...`, [
            { label: "M\u1EDF trang phim", className: "mh-detail-link", href: result.detailUrl }
          ]);
          go(result.detailUrl);
        } else if (result.status === "missing-episode") {
          const actions = [{ label: "M\u1EDF trang phim", className: "mh-detail-link", href: result.detailUrl }];
          if (result.searchUrl)
            actions.push({ label: "T\xECm tr\xEAn trang", className: "mh-search-link", href: result.searchUrl });
          actions.push({ label: "\u0110\xF3ng", className: "mh-dismiss", onClick: clearStatus });
          showStatus(`\u0110\xE3 th\u1EA5y "${label}" nh\u01B0ng ch\u01B0a c\xF3 \u0111\xFAng t\u1EADp/b\u1EA3n d\u1ECBch tr\xEAn ${location.hostname}.`, actions);
        } else {
          const actions = [];
          if (result.searchUrl)
            actions.push({
              label: `T\xECm "${label}" tr\xEAn ${location.hostname}`,
              className: "mh-search-link",
              href: result.searchUrl
            });
          actions.push({ label: "\u0110\xF3ng", className: "mh-dismiss", onClick: clearStatus });
          showStatus(`Kh\xF4ng t\xECm th\u1EA5y \u0111\xFAng phim kh\u1EDBp tr\xEAn ${location.hostname}.`, actions);
        }
      } catch (err) {
        if (controller.signal.aborted || activeLookup !== controller) return;
        activeLookup = null;
        const searchFallback = sites2.searchUrl(
          show.title || show.originalTitle || show.slug,
          null,
          location.href,
          document
        );
        const isTimeout = err?.name === "TimeoutError";
        const actions = [{ label: "Th\u1EED l\u1EA1i", className: "mh-retry", onClick: () => openCrossOriginResume(show) }];
        if (searchFallback) actions.push({ label: "T\xECm tr\xEAn trang", className: "mh-search-link", href: searchFallback });
        actions.push({ label: "\u0110\xF3ng", className: "mh-dismiss", onClick: clearStatus });
        showStatus(
          `${isTimeout ? "H\u1EBFt th\u1EDDi gian ch\u1EDD" : "Kh\xF4ng t\u1EA3i \u0111\u01B0\u1EE3c d\u1EEF li\u1EC7u"} khi t\xECm "${label}" tr\xEAn ${location.hostname}.`,
          actions
        );
      }
    }
    function isMountedAt(el, mount) {
      if (!el?.isConnected || !mount?.anchor) return false;
      return mount.position === "before" ? el.nextElementSibling === mount.anchor : el.parentElement === mount.anchor && mount.anchor.firstElementChild === el;
    }
    function clearFixedHeader(el) {
      if (!el?.isConnected || typeof el.getBoundingClientRect !== "function") return;
      let headerBottom = 0;
      for (const h of document.querySelectorAll("header,.apx-site-header,.myui-header__top,.head-main-nav")) {
        const pos = getComputedStyle(h).position;
        if (pos !== "fixed" && pos !== "sticky") continue;
        const r = h.getBoundingClientRect();
        if (r.height > 0 && r.height < 220 && r.top <= 4) headerBottom = Math.max(headerBottom, r.bottom);
      }
      if (!headerBottom) {
        el.style.marginTop = "";
        return;
      }
      const currentOffset = parseFloat(el.style.marginTop || "0") || 0;
      const baseTop = el.getBoundingClientRect().top + (window.scrollY || 0) - currentOffset;
      if (baseTop < headerBottom + 8) el.style.marginTop = Math.ceil(headerBottom + 8 - baseTop) + "px";
      else el.style.marginTop = "";
    }
    function ensureStyle() {
      if (style.isConnected) return;
      style.textContent = CSS + (sites2.adapter().historyCss || "");
      (document.head || document.documentElement).append(style);
    }
    function render() {
      ensureStyle();
      if (window.top !== window || location.pathname !== "/" || store.failed) {
        activeLookup?.abort();
        activeLookup = null;
        clearStatus();
        section?.remove();
        section = null;
        rendered = "";
        return;
      }
      const shows = store.unfinished().slice(0, MAX_SHOWS);
      const signature = location.hostname + JSON.stringify(shows);
      if (!shows.length) {
        section?.remove();
        section = null;
        rendered = "";
        return;
      }
      const mount = sites2.homeMount();
      if (!mount) return;
      const mounted = isMountedAt(section, mount);
      if (mounted && signature === rendered) {
        clearFixedHeader(section);
        return;
      }
      if (!section) {
        section = document.createElement("section");
        section.id = "dang-xem-do";
        section.className = "mh-continue";
      }
      if (!mounted) {
        if (mount.position === "before") mount.anchor.before(section);
        else mount.anchor.prepend(section);
      }
      clearFixedHeader(section);
      if (section.isConnected && signature === rendered && section.querySelector(".mh-row")) return;
      const preservedStatus = statusBar?.isConnected ? statusBar : null;
      section.replaceChildren();
      const heading = document.createElement("h2");
      heading.textContent = "\u0110ang xem d\u1EDF";
      section.append(heading);
      if (preservedStatus) section.append(preservedStatus);
      const row = document.createElement("div");
      row.className = "mh-row";
      section.append(row);
      for (const show of shows) {
        const card = document.createElement("article");
        card.className = "mh-card";
        const link = document.createElement("a");
        const target = resumeUrl(show);
        if (target) {
          link.href = target;
          if (show.language) link.addEventListener("click", () => resume.request(show, target));
        } else {
          link.href = sites2.searchUrl(show.title || show.originalTitle || show.slug, null, location.href, document) || "#dang-xem-do";
          link.addEventListener("click", (event) => {
            event.preventDefault();
            openCrossOriginResume(show);
          });
        }
        const poster = sites2.url(show.poster);
        if (poster) {
          const img = document.createElement("img");
          img.src = poster.href;
          img.alt = "";
          img.loading = "lazy";
          link.append(img);
        }
        const title = document.createElement("strong");
        title.textContent = show.title || show.slug;
        link.append(title);
        if (show.duration > 0) {
          const progress = document.createElement("progress");
          progress.max = show.duration;
          progress.value = Math.min(show.position || 0, show.duration);
          progress.setAttribute("aria-label", "Ti\u1EBFn \u0111\u1ED9 xem");
          progress.style.width = "100%";
          link.append(progress);
        }
        const remaining = show.position > 0 ? `c\xF2n ${Math.max(0, Math.ceil(((show.duration || 0) - show.position) / 60))} ph\xFAt` : "ch\u01B0a xem";
        const note = document.createElement("span");
        note.textContent = `${show.episode || ""} \xB7 ${remaining}${target ? " \xB7 " + new URL(target).hostname : " \xB7 t\xECm tr\xEAn " + location.hostname}`;
        link.append(note);
        const close = document.createElement("button");
        close.type = "button";
        close.textContent = "\xD7";
        close.setAttribute("aria-label", "X\xF3a l\u1ECBch s\u1EED " + (show.title || show.slug));
        close.addEventListener("click", () => store.remove(show.id));
        card.append(link, close);
        row.append(card);
      }
      rendered = signature;
    }
    const menuNav = () => document.querySelector(
      ".phoneContent .main-menu,.apx-primary-nav,.head-main-nav ul,.myui-header__menu,header nav,.main-menu,#main_header,.main-header ul"
    );
    function addMenu() {
      if (window.top !== window) return;
      const { historyInMenu, historyDrawer } = sites2.adapter();
      if (!historyInMenu) return;
      const nav = menuNav();
      const drawer = historyDrawer && document.querySelector(historyDrawer.selector);
      const needsDrawer = drawer && !drawer.querySelector(".mh-menu");
      const needsMenu = nav && !nav.querySelector(".mh-menu");
      if (!needsMenu && !needsDrawer) return;
      const link = document.createElement("a");
      link.className = "mh-menu";
      link.href = "/?lich-su#dang-xem-do";
      link.textContent = "L\u1ECACH S\u1EEC XEM";
      if (needsDrawer) {
        const item = document.createElement("li");
        item.className = historyDrawer.itemClass;
        item.append(link.cloneNode(true));
        drawer.insertBefore(item, drawer.children[1] || null);
      }
      if (!needsMenu) return;
      const list = /^(UL|OL)$/.test(nav.tagName) ? nav : nav.querySelector(":scope > ul");
      if (list) {
        const li = document.createElement("li");
        li.className = "menu-item";
        li.append(link);
        list.append(li);
      } else nav.append(link);
    }
    return {
      render,
      addMenu,
      ensureStyle,
      /** True when a site rerender removed something we had mounted. */
      get needsRepair() {
        const lostSection = location.pathname === "/" && store.unfinished().length > 0 && !isMountedAt(section, sites2.homeMount());
        const lostMenu = !document.querySelector(".mh-menu") && sites2.adapter().historyInMenu && !!menuNav();
        return !style.isConnected || lostSection || lostMenu;
      },
      realign: () => clearFixedHeader(section)
    };
  }

  // motchill/history/legacy-position.js
  var SERVER3 = ".streaming-server[data-id]";
  function clearLegacyPosition(sites2, clicked) {
    const { legacyPositionKey } = sites2.adapter();
    if (!legacyPositionKey) return;
    const info = sites2.read();
    if (!info?.film || !/^ep:\d+$/.test(info.episodeKey)) return;
    for (const node of clicked ? [clicked] : document.querySelectorAll(SERVER3)) {
      const { id } = node.dataset;
      if (!node.isConnected || !/^\d+$/.test(id) || sites2.episodeKey(id) !== info.episodeKey) continue;
      try {
        localStorage.removeItem(legacyPositionKey + id);
      } catch (_) {
      }
    }
  }
  function watchLegacyPosition(sites2) {
    document.addEventListener("DOMContentLoaded", () => clearLegacyPosition(sites2), { capture: true, once: true });
    document.addEventListener(
      "click",
      (event) => {
        const server = event.target.closest?.(SERVER3);
        if (server) clearLegacyPosition(sites2, server);
      },
      true
    );
    clearLegacyPosition(sites2);
  }

  // motchill/history/progress-requests.js
  function answerProgressRequests(sites2, store, recorder) {
    document.addEventListener("mc-history-resume-request", (event) => {
      let request;
      try {
        request = JSON.parse(event.detail);
      } catch (_) {
        return;
      }
      if (!request || typeof request.id !== "string" || !/^[a-zA-Z0-9-]{8,100}$/.test(request.id)) return;
      event.preventDefault();
      const replyError = () => document.dispatchEvent(
        new CustomEvent("mc-history-resume-response", {
          detail: JSON.stringify({ id: request.id, error: true })
        })
      );
      store.ready.then(async () => {
        if (store.failed) {
          replyError();
          return;
        }
        recorder.poll();
        await store.settled();
        const active = recorder.info || sites2.read();
        const requestPageUrl = location.href;
        const target = request.info;
        if (!active || !target || !sites2.sameFilm(active, target) || target.episodeKey !== active.episodeKey) return;
        const frame = recorder.media?.frame;
        let doc = document;
        let pageUrl = location.href;
        try {
          if (frame?.dataset.mcManaged === "episode" && frame.dataset.mcRole === "current" && frame.contentDocument) {
            doc = frame.contentDocument;
            pageUrl = frame.src;
          }
        } catch (_) {
        }
        const detail = sites2.readDetail(doc, pageUrl);
        if (!detail || !sites2.sameFilm(active, detail) || !detail.episodes.some((ep) => ep.episodeKey === target.episodeKey && ep.language === target.language))
          return;
        try {
          await store.reload();
        } catch (_) {
          replyError();
          return;
        }
        const latest = recorder.info || sites2.read();
        if (location.href !== requestPageUrl || !latest || !sites2.sameEpisode(latest, active)) return;
        const saved = store.find(active)?.episodes?.[store.episodeSlot(target)];
        const value = saved && Number.isFinite(saved.position) && Number.isFinite(saved.duration) ? { position: saved.position, duration: saved.duration } : null;
        document.dispatchEvent(
          new CustomEvent("mc-history-resume-response", {
            detail: JSON.stringify({ id: request.id, value })
          })
        );
      }).catch(replyError);
    });
  }

  // motchill/history/media-identity.js
  var loadCounters = /* @__PURE__ */ new WeakMap();
  function loadCount(video) {
    let counter = loadCounters.get(video);
    if (!counter) {
      counter = { value: 0 };
      loadCounters.set(video, counter);
      for (const event of ["loadstart", "emptied", "loadedmetadata"])
        video.addEventListener(event, () => {
          counter.value++;
        });
    }
    return counter.value;
  }
  var mediaIdentity = (video) => video?.state?.mediaId || video?.currentSrc || video?.src || "";

  // motchill/history/recorder.js
  var MIN_SECONDS = 10;
  var MIN_DURATION = 120;
  function skipPreferences(info) {
    try {
      return JSON.parse(localStorage.getItem("media.skip.prefs.v1"))?.films?.[info.film] || {};
    } catch (_) {
      return {};
    }
  }
  function createProgressRecorder(sites2, bridge, store, { isBlocked }) {
    let attached = null;
    let activeKey = "";
    let currentInfo = null;
    let nativeBinding = null;
    let switchedEpisode = false;
    let detach = () => {
    };
    function release() {
      if (!attached) return;
      detach();
      attached = null;
      activeKey = "";
      currentInfo = null;
    }
    function poll() {
      const media = bridge.poll();
      if (isBlocked()) return;
      if (sites2.isPrepared(media)) {
        release();
        return;
      }
      let info = sites2.read();
      const remoteInfo = media?.state?.page;
      const remoteUrl = sites2.url(remoteInfo?.url);
      const remoteRoute = remoteUrl && remoteInfo && sites2.route(remoteUrl.href, remoteInfo.family);
      const outerRoute = remoteInfo && sites2.route(location.href, remoteInfo.family);
      const epMatch = (infoKey, parsedRoute, family) => {
        const routeKey = parsedRoute && sites2.episodeKey(parsedRoute.episode);
        return infoKey === routeKey || sites2.adapter(family).fullIsFirstEpisode && infoKey === "full" && routeKey === "ep:1";
      };
      if (media?.frame?.dataset.mcManaged === "episode" && media.frame.dataset.mcRole === "current" && remoteUrl?.origin === location.origin && remoteUrl.pathname === location.pathname && remoteRoute && outerRoute && epMatch(remoteInfo.episodeKey, remoteRoute, remoteInfo.family) && epMatch(remoteInfo.episodeKey, outerRoute, remoteInfo.family))
        info = { ...remoteInfo, url: location.href };
      if (!info && sites2.adapter().wrapper && bridge.state()?.direct) info = bridge.state().page;
      if (info && media?.state?.page && !sites2.sameEpisode(info, media.state.page)) info = null;
      if (!info || !media || !sites2.url(info.url) || !sites2.isMotchill(sites2.url(info.url).hostname)) {
        release();
        return;
      }
      if (window.top !== window) return;
      if (media.tagName === "VIDEO") {
        const source2 = mediaIdentity(media);
        const epoch = loadCount(media);
        if (nativeBinding?.video === media && !sites2.sameEpisode(nativeBinding.info, info) && (source2 === nativeBinding.source && epoch === nativeBinding.epoch || media.readyState < 1)) {
          release();
          return;
        }
        nativeBinding = { video: media, source: source2, info, epoch };
      } else nativeBinding = null;
      const source = mediaIdentity(media);
      const key = [location.href, info.film, info.episodeKey, info.language, source].join("|");
      if (media === attached && key === activeKey) return;
      detach();
      attached = media;
      activeKey = key;
      currentInfo = info;
      const watchUrl = location.href;
      detach = watch(
        media,
        info,
        () => attached === media && activeKey === key && location.href === watchUrl && mediaIdentity(media) === source && media.isConnected && !sites2.isPrepared(media) && !bridge.state()?.ad && // A persistent provider publishes a new server before history's next
        // interval. Old media listeners cannot seek/save that new translation.
        (!sites2.nextProviderState() || sites2.sameEpisode(info, sites2.read()))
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
      const isAd = () => !!video.closest?.(".jw-flag-ads,[data-ad]") || !!video.state?.ad;
      const isPrepared2 = () => sites2.isPrepared(video);
      const startsFromZero = () => video.frame?.dataset.mcStartZero === "1" || video.closest?.('[data-mc-start-zero="1"]');
      function start2() {
        if (ready || !isActive() || isAd() || isPrepared2() || !Number.isFinite(video.duration) || video.duration < MIN_DURATION)
          return;
        ready = true;
        const saved = store.savedEpisode(info);
        const prefs = skipPreferences(info);
        const tail = Math.max(MIN_SECONDS, prefs.autoSkipOutro === true ? (Number(prefs.outroRemaining) || 0) + 15 : 0);
        const similarDuration = !saved?.duration || Math.abs(saved.duration - video.duration) <= Math.max(30, video.duration * 0.03);
        if (!startsFromZero() && saved && similarDuration && saved.position > MIN_SECONDS && saved.position < (info.next && !switchedEpisode ? video.duration - tail : video.duration * 0.95)) {
          restored = true;
          awaitingSeek = {
            target: saved.position,
            retryAt: Date.now() + 3e3,
            until: Date.now() + 8e3,
            startZone: Math.max(90, Number(prefs.introMark?.end) || 0) + 15
          };
          video.currentTime = saved.position;
        }
      }
      function save() {
        start2();
        if (!ready || !isActive() || isAd() || isPrepared2() || !Number.isFinite(video.duration) || video.duration < MIN_DURATION)
          return;
        const position = Math.floor(video.currentTime);
        if (!Number.isFinite(position)) return;
        if (awaitingSeek !== null) {
          const matched = video.readyState >= 3 && Math.abs(position - awaitingSeek.target) <= 12;
          if (!matched && awaitingSeek.retryAt && Date.now() > awaitingSeek.retryAt && video.readyState >= 3 && position < Math.min(awaitingSeek.startZone, awaitingSeek.target)) {
            awaitingSeek.retryAt = 0;
            awaitingSeek.until = Date.now() + 8e3;
            video.currentTime = awaitingSeek.target;
            return;
          }
          const expired = Date.now() > awaitingSeek.until + (position < awaitingSeek.target ? 12e4 : 0) && position > MIN_SECONDS;
          if (!matched && !expired) return;
          awaitingSeek = null;
        }
        if (restored && position <= MIN_SECONDS) return;
        if (position < MIN_SECONDS) return;
        lastSave = Date.now();
        if (position >= video.duration * 0.95) {
          store.save({ ...info, finished: !info.next }, position, Math.floor(video.duration));
        } else store.save({ ...info, finished: false }, position, Math.floor(video.duration));
      }
      listen(video, "loadedmetadata", start2);
      listen(video, "emptied", () => {
        ready = false;
        restored = false;
        awaitingSeek = null;
      });
      listen(video, "timeupdate", () => {
        if (Date.now() - lastSave >= 5e3) save();
      });
      listen(video, "pause", save);
      listen(video, "ended", save);
      listen(window, "pagehide", save);
      listen(document, "mc-before-server-change", save);
      listen(document, "visibilitychange", () => {
        if (document.hidden) save();
      });
      start2();
      return () => {
        events.forEach((off) => off());
      };
    }
    document.addEventListener("mc-episode-changed", () => {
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
      }
    };
  }

  // motchill/history/store.js
  var DB_KEY = "history-v2";
  function createHistoryStore(sites2, { onChange }) {
    const journalKey = DB_KEY + "-journal:" + crypto.randomUUID();
    const journal = { version: 2, records: {}, removed: {} };
    let db = { version: 2, shows: [] };
    let failed = false;
    async function readDB() {
      const raw = await GM.getValue(DB_KEY, "");
      const keys = (await GM.listValues()).filter((key) => key.startsWith(DB_KEY + "-journal:"));
      if (!raw && !keys.length) return null;
      const value = raw ? JSON.parse(raw) : { version: 2, shows: [] };
      if (value.version !== 2 || !Array.isArray(value.shows)) throw new Error("\u0110\u1ECBnh d\u1EA1ng l\u1ECBch s\u1EED ch\u01B0a h\u1ED7 tr\u1EE3");
      const records = [...value.shows];
      const removed = {};
      for (const rawPart of await Promise.all(keys.map((key) => GM.getValue(key, "{}")))) {
        const part = JSON.parse(rawPart);
        if (part.version !== 2) throw new Error("Journal kh\xF4ng \u0111\u1ECDc \u0111\u01B0\u1EE3c");
        records.push(...Object.values(part.records || {}));
        for (const [id, time] of Object.entries(part.removed || {})) removed[id] = Math.max(removed[id] || 0, time);
      }
      const merged = [];
      for (const row of records.sort((a, b) => (a.updatedAt || 0) - (b.updatedAt || 0))) {
        if (!row || typeof row.slug !== "string" || (removed[row.id] || 0) >= (row.updatedAt || 1)) continue;
        const other = merged.find((s) => sites2.sameFilm(s, row));
        if (!other) {
          merged.push({ ...row, ids: [.../* @__PURE__ */ new Set([row.id, ...row.ids || []])] });
          continue;
        }
        const sources = { ...other.sources };
        for (const [host, paths] of Object.entries(row.sources || {})) sources[host] = { ...sources[host], ...paths };
        const episodes = { ...other.episodes };
        for (const [slot, entry] of Object.entries(row.episodes || {})) {
          if (!episodes[slot] || (entry.updatedAt || row.updatedAt || 0) >= (episodes[slot].updatedAt || 0))
            episodes[slot] = entry;
        }
        const metadata = {
          year: row.year || other.year || "",
          season: row.season || other.season || "",
          originalTitle: row.originalTitle || other.originalTitle || "",
          externalIds: { ...other.externalIds, ...row.externalIds }
        };
        Object.assign(other, row, {
          sources,
          episodes,
          ...metadata,
          aliases: [.../* @__PURE__ */ new Set([...other.aliases || [], ...row.aliases || []])],
          ids: [.../* @__PURE__ */ new Set([other.id, row.id, ...other.ids || [], ...row.ids || []])]
        });
      }
      return { version: 2, shows: merged.sort((a, b) => b.updatedAt - a.updatedAt) };
    }
    const episodeSlot = (info) => info.episodeKey + "|" + (info.language || "");
    function migrate(raw) {
      const list = JSON.parse(raw || "[]");
      return {
        version: 2,
        shows: (Array.isArray(list) ? list : []).filter((s) => s && typeof s.slug === "string").map((s) => {
          const key = sites2.episodeKey(s.path?.split("/").filter(Boolean).pop() || s.episode);
          return {
            ...s,
            id: "legacy:" + s.slug,
            film: sites2.filmSlug(s.slug),
            episodeKey: key,
            aliases: [sites2.filmSlug(s.slug)],
            sources: {},
            language: "",
            episodes: { [key + "|"]: { position: s.position || 0, duration: s.duration || 0 } }
          };
        })
      };
    }
    const loaded = (async () => {
      try {
        const current2 = await readDB();
        if (current2) {
          db = current2;
          return;
        }
        const legacy = await GM.getValue("history", "[]");
        db = migrate(legacy);
        if (await GM.getValue("history-v1-backup", null) === null) await GM.setValue("history-v1-backup", legacy);
        await GM.setValue(DB_KEY, JSON.stringify(db));
      } catch (error) {
        failed = true;
        console.warn("[Motchill history] Kh\xF4ng ghi \u0111\xE8 kho l\u1ECBch s\u1EED kh\xF4ng \u0111\u1ECDc \u0111\u01B0\u1EE3c.", error);
      }
    })();
    let queue = loaded;
    function change(fn) {
      const operation = queue.then(async () => {
        if (failed) return;
        db = await readDB() || db;
        const before = new Map(db.shows.map((s) => [s.id, JSON.stringify(s)]));
        fn(db.shows);
        for (const [id, value] of before) {
          if (!db.shows.some((s) => s.id === id)) {
            for (const alias of [id, ...JSON.parse(value).ids || []]) journal.removed[alias] = Date.now();
          }
        }
        for (const show of db.shows) {
          if (before.get(show.id) !== JSON.stringify(show)) journal.records[show.id] = show;
        }
        db.shows.sort((a, b) => b.updatedAt - a.updatedAt);
        await GM.setValue(journalKey, JSON.stringify(journal));
        onChange();
      });
      queue = operation.catch((error) => console.warn("[Motchill history] Kh\xF4ng l\u01B0u \u0111\u01B0\u1EE3c l\u1ECBch s\u1EED.", error));
      return queue;
    }
    const find = (info) => db.shows.find((s) => sites2.sameFilm(s, info));
    function savedEpisode(info) {
      const show = find(info);
      if (!show) return null;
      const exact = show.episodes?.[episodeSlot(info)];
      if (exact) return exact;
      return show.episodes?.[info.episodeKey + "|"] || null;
    }
    function save(info, position, duration) {
      return change((shows) => {
        const existing = shows.find((s) => sites2.sameFilm(s, info));
        const next = {
          ...existing,
          ...info,
          id: existing?.id || crypto.randomUUID(),
          position,
          duration,
          year: info.year || existing?.year || "",
          season: info.season || existing?.season || "",
          originalTitle: info.originalTitle || existing?.originalTitle || "",
          externalIds: { ...existing?.externalIds, ...info.externalIds },
          updatedAt: Date.now(),
          aliases: [.../* @__PURE__ */ new Set([...existing?.aliases || [], sites2.filmSlug(info.slug)])],
          episodes: { ...existing?.episodes, [episodeSlot(info)]: { position, duration, updatedAt: Date.now() } },
          sources: { ...existing?.sources }
        };
        const target = sites2.url(info.url);
        if (target && sites2.isMotchill(target.hostname)) {
          next.sources[target.hostname] = { ...existing?.sources?.[target.hostname], [episodeSlot(info)]: target.href };
        }
        if (existing) shows.splice(shows.indexOf(existing), 1, next);
        else shows.push(next);
      });
    }
    function remove(id) {
      return change((shows) => {
        const index = shows.findIndex((s) => s.id === id);
        if (index >= 0) shows.splice(index, 1);
      });
    }
    async function reload() {
      if (failed) return;
      db = await readDB() || db;
    }
    return {
      /** Resolves once the first read finished, even if it failed. */
      ready: loaded,
      /** Resolves after every write requested so far. */
      settled: () => queue,
      get failed() {
        return failed;
      },
      list: () => db.shows,
      unfinished: () => db.shows.filter((show) => !show.finished),
      episodeSlot,
      find,
      savedEpisode,
      save,
      remove,
      reload
    };
  }

  // motchill/history/translation-resume.js
  var PENDING_KEY = "motchill-history-pending-v1";
  var MIN_DURATION2 = 120;
  var SELECT_TIMEOUT = 2e4;
  function createTranslationResume(sites2, bridge, finder, { recorder }) {
    let selection = null;
    let notice = null;
    function clear() {
      try {
        sessionStorage.removeItem(PENDING_KEY);
      } catch (_) {
      }
      if (selection?.node) delete selection.node.dataset.mcHistoryResume;
      selection = null;
      notice?.remove();
      notice = null;
    }
    function showNotice(node, text2, retry) {
      if (!node?.isConnected) node = sites2.translationServers(document, sites2.detect())[0]?.node;
      if (!notice?.isConnected) {
        notice = document.createElement("div");
        notice.className = "mh-resume-selection";
        notice.setAttribute("role", "status");
        notice.style.cssText = "padding:8px 12px;margin:8px 0;background:#242424;color:white;font:14px sans-serif";
        (node?.closest(".tip-change-server,#playeroptions,.apx-flat-subtabs,.player-controls") || node?.parentElement)?.after(notice);
      }
      notice.replaceChildren(document.createTextNode(text2));
      if (retry) {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = "Th\u1EED l\u1EA1i";
        button.addEventListener("click", retry);
        notice.append(" ", button);
      }
    }
    function verifiedMediaSource(video, target) {
      if (!target) return false;
      const lineage = Array.isArray(video?.state?.sourceFrames) ? video.state.sourceFrames : [];
      const proof = video?.state || (video?.tagName === "VIDEO" && sites2.findVideo() === video ? bridge.state() : null);
      const source = proof?.mediaId === mediaIdentity(video) ? proof.mediaSource : "";
      const provider = sites2.nextProviderState();
      if (provider && provider.frame === video?.frame && provider.frame.dataset.mcProviderFile && sites2.mediaSourceMatches(source, provider.frame.dataset.mcProviderFile) && sites2.mediaSourceMatches(new URL("/embed/" + provider.episode.id, provider.source).href, target))
        return true;
      if (video?.frame && video.frame.src === video.session?.src && sites2.mediaSourceMatches(video.frame.src, target))
        return true;
      return [source, mediaIdentity(video), ...lineage].some((value) => sites2.mediaSourceMatches(value, target));
    }
    function request(show, detailUrl) {
      try {
        sessionStorage.setItem(
          PENDING_KEY,
          JSON.stringify({
            origin: location.origin,
            detailUrl,
            expiresAt: Date.now() + 6e4,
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
              language: show.language
            }
          })
        );
      } catch (e) {
      }
    }
    function readRequest() {
      try {
        return JSON.parse(sessionStorage.getItem(PENDING_KEY) || "null");
      } catch (e) {
        return null;
      }
    }
    function check() {
      if (window.top !== window || location.pathname === "/") return;
      const pending = readRequest();
      if (!pending) return;
      const expired = !selection && (pending.expiresAt || 0) <= Date.now();
      if (pending.origin !== location.origin || expired) {
        clear();
        return;
      }
      const { show } = pending;
      const detail = sites2.readDetail(document, location.href);
      if (!detail || !finder.verifiedSameFilm(show, detail)) return;
      const current2 = sites2.read();
      if (!selection && current2 && show.language && current2.language === show.language && current2.episodeKey === show.episodeKey && sites2.adapter().servers.areRoutes) {
        clear();
        return;
      }
      const episode = finder.pickEpisode(detail.episodes, show);
      if (!episode) {
        if (detail.episodes.length) clear();
        return;
      }
      const target = sites2.url(episode.url);
      if (!target || target.origin !== location.origin) return;
      if (target.pathname !== location.pathname || target.search !== location.search) {
        openEpisode(target, show);
        return;
      }
      if (!current2 || current2.episodeKey !== show.episodeKey) return;
      if (selection) superviseSelection(current2, show);
      else if (!show.language || current2.language === show.language) clear();
      else selectTranslation(current2, show);
    }
    function openEpisode(target, show) {
      if (sites2.adapter().episodeInQuery && target.pathname === location.pathname) {
        const link = [...document.querySelectorAll(sites2.adapter().episodeLinks || ":not(*)")].find(
          (a) => !a.closest(".mh-continue") && sites2.url(a.getAttribute("href"))?.href === target.href
        );
        if (link) {
          if (!show.language || sites2.read()?.language === show.language) clear();
          link.click();
          return;
        }
      }
      if (!show.language) clear();
      location.assign(target.href);
    }
    const declaredSource = (choice) => sites2.url(choice.source || choice.node.dataset.link || choice.node.dataset.src)?.href || "";
    const savedChoices = (show, siteId) => sites2.translationServers(document, siteId).filter((choice) => choice.language === show.language);
    const loadCountOf = (media) => media?.tagName === "VIDEO" ? loadCount(media) : null;
    function clickServer(choice, media) {
      selection = {
        node: choice.node,
        previous: mediaIdentity(media),
        epoch: loadCountOf(media),
        expectedSource: declaredSource(choice),
        until: Date.now() + SELECT_TIMEOUT,
        failed: false,
        pageUrl: location.href
      };
      choice.node.dataset.mcHistoryResume = "1";
      showNotice(choice.node, "\u0110ang m\u1EDF b\u1EA3n d\u1ECBch \u0111\xE3 l\u01B0u\u2026");
      choice.node.click();
    }
    function selectTranslation(current2, show) {
      const media = bridge.poll();
      const choices = savedChoices(show, current2.family);
      const choice = choices.find((item) => item.selected) || choices[0];
      if (!choice || !mediaIdentity(media) && !declaredSource(choice)) return;
      recorder.release();
      clickServer(choice, media);
    }
    function superviseSelection(current2, show) {
      const media = bridge.poll();
      const changed = mediaIdentity(media) !== selection.previous || selection.epoch != null && media?.tagName === "VIDEO" && loadCount(media) !== selection.epoch;
      const confirmed = !selection.expectedSource || verifiedMediaSource(media, selection.expectedSource);
      const playable = media?.readyState >= 1 && Number.isFinite(media.duration) && media.duration >= MIN_DURATION2;
      if (current2.language === show.language && mediaIdentity(media) && changed && confirmed && playable) {
        clear();
        return;
      }
      if (selection.failed || Date.now() <= selection.until) return;
      selection.failed = true;
      showNotice(selection.node, "Ch\u01B0a t\u1EA3i \u0111\u01B0\u1EE3c b\u1EA3n d\u1ECBch \u0111\xE3 l\u01B0u. H\xE3y th\u1EED l\u1EA1i ho\u1EB7c ch\u1ECDn server kh\xE1c.", () => {
        const [choice] = savedChoices(show);
        if (!choice) {
          showNotice(selection.node, "Trang hi\u1EC7n ch\u01B0a c\xF3 server c\u1EE7a b\u1EA3n d\u1ECBch \u0111\xE3 l\u01B0u. H\xE3y ch\u1ECDn server kh\xE1c.");
          return;
        }
        delete selection.node.dataset.mcHistoryResume;
        clickServer(choice, bridge.poll());
      });
    }
    document.addEventListener(
      "click",
      (event) => {
        if (!selection) return;
        const differentServer = sites2.translationServers(document, sites2.detect()).some((choice) => choice.node !== selection.node && choice.node.contains(event.target));
        if (differentServer) clear();
      },
      true
    );
    function dropStale() {
      if (!selection || selection.pageUrl === location.href) return;
      const sameFilmPage = sites2.adapter().episodeInQuery && sites2.url(selection.pageUrl)?.pathname === location.pathname;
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
      }
    };
  }

  // motchill/lib/ownership.js
  var ownership = (sites2, feature) => ({
    family: "motchill",
    feature,
    isSiteURL: (value) => sites2.isMotchill(sites2.url(value)?.hostname || ""),
    isFrameURL: (value) => sites2.knownEmbedPage(value),
    isFrameOrigin: (value) => sites2.embedHosts.has(sites2.url(value)?.hostname)
  });

  // motchill/history/entry.js
  var sites = createMotchillSites();
  runFamily(window, ownership(sites, "history"), () => sites.runWhenAllowed(start));
  function start() {
    const bridge = createMotchillVideoBridge(sites, "motchill-history-video-v1");
    watchLegacyPosition(sites);
    if (window.top !== window) {
      setInterval(() => bridge.poll(), 1e3);
      bridge.poll();
      return;
    }
    startHistory(bridge);
  }
  function startHistory(bridge) {
    let resume = null, home = null;
    const finder = createFilmFinder(sites);
    const store = createHistoryStore(sites, { onChange: () => home.render() });
    const recorder = createProgressRecorder(sites, bridge, store, {
      isBlocked() {
        resume.dropStale();
        return resume.isSelecting;
      }
    });
    resume = createTranslationResume(sites, bridge, finder, { recorder });
    home = createHomeSection(sites, store, finder, resume);
    answerProgressRequests(sites, store, recorder);
    function refresh() {
      try {
        resume.check();
      } catch (error) {
        console.warn("[Motchill history] Kh\xF4ng kh\xF4i ph\u1EE5c \u0111\u01B0\u1EE3c b\u1EA3n d\u1ECBch \u0111\xE3 l\u01B0u.", error);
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
      window.addEventListener("popstate", repair);
      window.addEventListener("resize", home.realign);
      setInterval(refresh, 1e3);
    }
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", ready, { once: true });
    else ready();
    async function reload() {
      await store.ready;
      try {
        await store.reload();
        home.render();
      } catch (error) {
        console.warn("[Motchill history] Kh\xF4ng \u0111\u1ECDc \u0111\u01B0\u1EE3c c\u1EADp nh\u1EADt t\u1EEB tab kh\xE1c.", error);
      }
    }
    window.addEventListener("pageshow", reload);
    window.addEventListener("focus", reload);
    setInterval(reload, 15e3);
  }
})();
