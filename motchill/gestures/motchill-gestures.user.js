// ==UserScript==
// @name         Motchill - thao tác trình phát
// @namespace    motchill-gestures
// @version      7.2.0
// @author       zic
// @description  Trình phát Motchill (mọi tên miền): chạm 2 lần tua 10 giây, giữ để xem x2, khóa màn hình khi xem toàn màn hình, nút bỏ qua giới thiệu và tập tiếp theo.
// @homepageURL  https://github.com/nhattruong16062003/media-userscripts/tree/main/motchill
// @supportURL   https://github.com/nhattruong16062003/media-userscripts/issues
// @downloadURL  https://raw.githubusercontent.com/nhattruong16062003/media-userscripts/refs/heads/main/motchill/gestures/motchill-gestures.user.js
// @updateURL    https://raw.githubusercontent.com/nhattruong16062003/media-userscripts/refs/heads/main/motchill/gestures/motchill-gestures.user.js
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
// @grant        unsafeWindow
// @grant        GM_getValue
// @grant        GM_setValue
// ==/UserScript==

/*
ISC License

Copyright (c) 2026 Lucide Icons and Contributors

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.

---

The following Lucide icons are derived from the Feather project:

airplay, alert-circle, alert-octagon, alert-triangle, aperture, arrow-down-circle, arrow-down-left, arrow-down-right, arrow-down, arrow-left-circle, arrow-left, arrow-right-circle, arrow-right, arrow-up-circle, arrow-up-left, arrow-up-right, arrow-up, at-sign, calendar, cast, check, chevron-down, chevron-left, chevron-right, chevron-up, chevrons-down, chevrons-left, chevrons-right, chevrons-up, circle, clipboard, clock, code, columns, command, compass, corner-down-left, corner-down-right, corner-left-down, corner-left-up, corner-right-down, corner-right-up, corner-up-left, corner-up-right, crosshair, database, divide-circle, divide-square, dollar-sign, download, external-link, feather, frown, hash, headphones, help-circle, info, italic, key, layout, life-buoy, link-2, link, loader, lock, log-in, log-out, maximize, meh, minimize, minimize-2, minus-circle, minus-square, minus, monitor, moon, more-horizontal, more-vertical, move, music, navigation-2, navigation, octagon, pause-circle, percent, plus-circle, plus-square, plus, power, radio, rss, search, server, share, shopping-bag, sidebar, smartphone, smile, square, table-2, tablet, target, terminal, trash-2, trash, triangle, tv, type, upload, x-circle, x-octagon, x-square, x, zoom-in, zoom-out

The MIT License (MIT) (for the icons listed above)

Copyright (c) 2013-present Cole Bemis

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

*/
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
  function runFamily(win, { family, feature, isSiteURL, isFrameURL, isFrameOrigin = () => false }, start) {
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

  // shared/engines/hls-access.js
  var registries = /* @__PURE__ */ new WeakMap();
  var registryKey = Symbol.for("media-userscripts.hls-owners.v1");
  function observeHlsOwners(win) {
    if (registries.has(win)) return registries.get(win);
    const existing = win[registryKey];
    if (existing?.version === 1 && typeof existing.get === "function" && typeof existing.stop === "function") {
      registries.set(win, existing);
      return existing;
    }
    const owners = /* @__PURE__ */ new WeakMap(), jwOwners = /* @__PURE__ */ new Set(), ObjectAPI = win.Object, original = ObjectAPI.defineProperty, originalAssign = ObjectAPI.assign;
    const exposeTo = (fn, target = win) => {
      try {
        return typeof exportFunction === "function" ? exportFunction(fn, target) : fn;
      } catch {
        return fn;
      }
    };
    const hostWin = typeof window !== "undefined" && (window === win || window.wrappedJSObject === win) ? window : win;
    const liveDoc = () => win.document;
    const unwrap = (v) => v?.wrappedJSObject || v;
    const sameDoc = (node) => {
      const d = liveDoc();
      return !!node && (node.ownerDocument === d || unwrap(node.ownerDocument) === unwrap(d));
    };
    let observing = true, timer, exposedObserve = null, exposedAssign = null;
    function releaseGlobal() {
      try {
        const cur = ObjectAPI.defineProperty;
        if (cur === exposedObserve || cur === observe || exposedObserve && unwrap(cur) === unwrap(exposedObserve))
          ObjectAPI.defineProperty = original;
      } catch {
      }
      try {
        const cur = ObjectAPI.assign;
        if (cur === exposedAssign || cur === observeAssign || exposedAssign && unwrap(cur) === unwrap(exposedAssign))
          ObjectAPI.assign = originalAssign;
      } catch {
      }
    }
    function stop(event) {
      if (event?.persisted) return;
      if (event?.type === "pagehide" && win.location?.href === "about:blank") return;
      releaseGlobal();
      hostWin.clearTimeout(timer);
      observing = false;
      hostWin.removeEventListener("pagehide", stop);
      registries.delete(win);
      try {
        const cur = win[registryKey];
        if (cur === registry || unwrap(cur) === unwrap(registry)) delete win[registryKey];
      } catch {
      }
    }
    function observe(target, key, descriptor) {
      const result = Reflect.apply(original, this, arguments);
      if (observing && key === "url") {
        try {
          const rawTarget = unwrap(target), rawDesc = unwrap(descriptor);
          if (typeof ObjectAPI.getOwnPropertyDescriptor(rawDesc, "get")?.value !== "function" || typeof ObjectAPI.getOwnPropertyDescriptor(rawDesc, "set")?.value !== "function")
            return result;
          const template = unwrap(ObjectAPI.getOwnPropertyDescriptor(rawTarget, "template")?.value);
          if (!template || unwrap(ObjectAPI.getOwnPropertyDescriptor(template, "art")?.value) !== rawTarget)
            return result;
          const video = ObjectAPI.getOwnPropertyDescriptor(template, "$video")?.value, root = ObjectAPI.getOwnPropertyDescriptor(template, "$player")?.value;
          if (sameDoc(video) && video.matches("video.art-video") && root?.classList.contains("art-video-player") && root.contains(video) && typeof rawTarget.on === "function") {
            owners.set(unwrap(video), rawTarget);
            releaseGlobal();
            hostWin.clearTimeout(timer);
          }
        } catch {
        }
      }
      return result;
    }
    function observeAssign(target, ...sources) {
      const result = Reflect.apply(originalAssign, this, [target, ...sources]);
      if (observing && target && jwOwners.size < 8)
        try {
          const rawTarget = unwrap(target);
          for (const source of sources) {
            const value = unwrap(source);
            if (!value || ObjectAPI.getOwnPropertyDescriptor(value, "isSetup")?.value !== false) continue;
            const model = unwrap(ObjectAPI.getOwnPropertyDescriptor(value, "model")?.value), api = unwrap(ObjectAPI.getOwnPropertyDescriptor(value, "api")?.value);
            if (!model || !api || unwrap(ObjectAPI.getOwnPropertyDescriptor(rawTarget, "model")?.value) !== model || unwrap(ObjectAPI.getOwnPropertyDescriptor(rawTarget, "api")?.value) !== api)
              continue;
            if (typeof model.getVideo !== "function" || typeof model.get !== "function" || typeof api.getContainer !== "function" || !sameDoc(api.getContainer()) || model.get("id") !== api.id)
              continue;
            jwOwners.add({ model, api });
            releaseGlobal();
            hostWin.clearTimeout(timer);
            break;
          }
        } catch {
        }
      return result;
    }
    const registry = new ObjectAPI();
    registry.version = 1;
    registry.get = exposeTo(function(video) {
      const rawVideo = unwrap(video);
      const owner = owners.get(rawVideo) || owners.get(video);
      if (owner && unwrap(owner.template?.$video) === rawVideo && !owner.isDestroy) return owner.hls;
      for (const { model, api } of jwOwners) {
        const provider = model.getVideo(), root = api.getContainer();
        if (unwrap(provider?.video) === rawVideo && sameDoc(rawVideo) && unwrap(rawVideo.closest(".jwplayer")) === unwrap(root) && root?.contains(rawVideo))
          return provider.hlsjs || provider.hls || null;
      }
      return null;
    }, win);
    registry.stop = exposeTo(stop, win);
    registries.set(win, registry);
    try {
      exposedObserve = exposeTo(observe, win);
      exposedAssign = exposeTo(observeAssign, win);
      const desc = new ObjectAPI();
      desc.value = registry;
      desc.configurable = true;
      Reflect.apply(original, ObjectAPI, [win, registryKey, desc]);
      ObjectAPI.defineProperty = exposedObserve;
      ObjectAPI.assign = exposedAssign;
      timer = hostWin.setTimeout(releaseGlobal, 9e4);
      hostWin.addEventListener("pagehide", stop);
    } catch {
      releaseGlobal();
      observing = false;
    }
    return registry;
  }
  function accessibleHls(candidate) {
    const { video, kind, api } = candidate, win = video.ownerDocument.defaultView;
    const pageWin = win?.wrappedJSObject || null, rawVideo = video.wrappedJSObject || video;
    const provider = kind === "jw" ? api?.getProvider?.() : null;
    const views = [win, pageWin].filter((v, i, a) => v && a.indexOf(v) === i);
    const captured = [];
    for (const view of views) {
      const registry = registries.get(view) || view[registryKey];
      if (registry?.version === 1) {
        const item = registry.get(rawVideo) || registry.get(video);
        if (item) captured.push(item);
      }
    }
    for (const h of [...captured, provider?.hlsjs, provider?.hls, ...views.flatMap((view) => [view.hls, view.art?.hls])])
      if (h && (h.media === video || h.media === rawVideo) && h.config && typeof h.on === "function" && typeof h.off === "function")
        return h;
    return null;
  }

  // motchill/lib/ownership.js
  var ownership = (sites2, feature) => ({
    family: "motchill",
    feature,
    isSiteURL: (value) => sites2.isMotchill(sites2.url(value)?.hostname || ""),
    isFrameURL: (value) => sites2.knownEmbedPage(value),
    isFrameOrigin: (value) => sites2.embedHosts.has(sites2.url(value)?.hostname)
  });

  // shared/player/media-network.js
  var probes = /* @__PURE__ */ new WeakMap();
  var http = (value, base) => {
    if (typeof value !== "string" || !value || value.length > 8192) return "";
    try {
      const u = new URL(value, base);
      return /^https?:$/.test(u.protocol) ? u.href : "";
    } catch {
      return "";
    }
  };
  function manifestLinks(text2, base) {
    if (typeof text2 !== "string" || text2.length > 5e5 || !text2.trimStart().startsWith("#EXTM3U")) return null;
    const manifests = [], segments = [];
    let variant = false;
    for (const line of text2.split(/\r?\n/)) {
      const s = line.trim();
      if (!s) continue;
      if (s.startsWith("#EXT-X-STREAM-INF:")) {
        variant = true;
        continue;
      }
      if (s.startsWith("#EXT-X-MEDIA:") || s.startsWith("#EXT-X-I-FRAME-STREAM-INF:")) {
        const u = http(s.match(/URI="([^"]+)"/)?.[1], base);
        if (u) manifests.push(u);
      } else if (s.startsWith("#EXT-X-MAP:") || s.startsWith("#EXT-X-PART:")) {
        const u = http(s.match(/URI="([^"]+)"/)?.[1], base);
        if (u) segments.push(u);
      } else if (!s.startsWith("#")) {
        const u = http(s, base);
        if (u) (variant ? manifests : segments).push(u);
        variant = false;
      }
      if (manifests.length + segments.length > 6e3) return null;
    }
    return { manifests, segments };
  }
  function mediaNetworkProbe(win) {
    if (probes.has(win)) return probes.get(win).acquire();
    const manifests = /* @__PURE__ */ new Map(), samples = [], pending = /* @__PURE__ */ new Set();
    let disposed = false, observer = null, refs = 0, revision = 0, lastRevision = -1, lastSource = "", lastFiles = /* @__PURE__ */ new Set(), knownSegments = /* @__PURE__ */ new Set();
    const clock = () => win.performance?.now?.() ?? 0;
    const later = (fn) => typeof win.requestIdleCallback === "function" ? win.requestIdleCallback(
      () => {
        if (!disposed) fn();
      },
      { timeout: 2e3 }
    ) : win.setTimeout(() => {
      if (!disposed) fn();
    }, 0);
    const wanted = (url2) => /\.m3u8(?:$|[?#])/i.test(url2) || pending.has(url2);
    function accept(url2, text2, alias = "") {
      if (disposed) return;
      const links = manifestLinks(text2, url2);
      if (!links) return;
      manifests.set(url2, links);
      if (alias && alias !== url2) manifests.set(alias, links);
      revision++;
      for (const child of links.manifests) pending.add(child);
      while (manifests.size > 24) manifests.delete(manifests.keys().next().value);
      knownSegments = new Set([...manifests.values()].flatMap((v) => v.segments));
      while (knownSegments.size > 12e3 && manifests.size > 1) {
        manifests.delete(manifests.keys().next().value);
        knownSegments = new Set([...manifests.values()].flatMap((v) => v.segments));
      }
      if (pending.size > 96) pending.clear();
    }
    const originalFetch = win.fetch;
    const fetch = typeof originalFetch === "function" ? function(...args) {
      const result = Reflect.apply(originalFetch, this, args), url2 = http(
        typeof args[0] === "string" ? args[0] : args[0]?.url || String(args[0] || ""),
        win.location.href
      );
      if (wanted(url2))
        result.then((response) => {
          if (disposed || !response.ok || Number(response.headers?.get("content-length")) > 5e5) return;
          const copy = response.clone(), reader = copy.body?.getReader?.();
          if (!reader) return;
          later(
            () => (async () => {
              let bytes = 0, text2 = "", decoder = new (win.TextDecoder || globalThis.TextDecoder)();
              try {
                for (; ; ) {
                  const part = await reader.read();
                  if (part.done) break;
                  bytes += part.value.byteLength;
                  if (disposed || bytes > 5e5) {
                    await reader.cancel();
                    return;
                  }
                  text2 += decoder.decode(part.value, { stream: true });
                }
                text2 += decoder.decode();
                later(() => accept(http(response.url, win.location.href) || url2, text2, url2));
              } catch {
              } finally {
                reader.releaseLock();
              }
            })().catch(() => {
            })
          );
        }).catch(() => {
        });
      return result;
    } : null;
    if (fetch)
      try {
        win.fetch = fetch;
      } catch {
      }
    const proto = win.XMLHttpRequest?.prototype, originalOpen = proto?.open, requests = /* @__PURE__ */ new WeakMap();
    const open = originalOpen ? function(method, url2, ...rest) {
      const absolute = http(url2, win.location.href);
      const previous = requests.get(this);
      if (previous) for (const [type, fn] of previous) this.removeEventListener(type, fn);
      const listeners = [];
      requests.set(this, listeners);
      const listen = (type, fn) => {
        listeners.push([type, fn]);
        this.addEventListener(type, fn, { once: true });
      };
      if (knownSegments.has(absolute)) {
        let start = clock();
        listen("loadstart", () => {
          start = clock();
        });
        listen("load", (event) => {
          const end = clock();
          if (this.status >= 200 && this.status < 300 && event.loaded > 0 && end > start)
            collect({
              entryType: "resource",
              name: absolute,
              responseStart: start,
              responseEnd: end,
              transferSize: event.loaded,
              actual: true
            });
        });
      }
      if (wanted(absolute)) {
        const loaded = () => {
          try {
            if (this.status >= 200 && this.status < 300 && (!this.responseType || this.responseType === "text")) {
              const url3 = this.responseURL || absolute, text2 = this.responseText;
              if (text2.length <= 5e5) later(() => accept(url3, text2, absolute));
            }
          } catch {
          }
        };
        listen("load", loaded);
      }
      return Reflect.apply(originalOpen, this, [method, url2, ...rest]);
    } : null;
    if (open)
      try {
        proto.open = open;
      } catch {
      }
    const collect = (entry) => {
      if (disposed || entry.entryType !== "resource" || !Number.isFinite(entry.responseEnd) || entry.responseEnd <= 0)
        return;
      samples.push({
        url: entry.name,
        start: entry.responseStart,
        end: entry.responseEnd,
        bytes: entry.transferSize,
        actual: entry.actual === true
      });
      const cutoff = clock() - 6e3;
      while (samples.length && (samples[0].end < cutoff || samples.length > 160)) samples.shift();
    };
    try {
      if (win.PerformanceObserver) {
        observer = new win.PerformanceObserver((list) => {
          for (const entry of list.getEntries()) collect(entry);
        });
        observer.observe({ type: "resource", buffered: false });
      }
    } catch {
    }
    function urls(source) {
      if (source === lastSource && revision === lastRevision) return lastFiles;
      const files = /* @__PURE__ */ new Set(), seen = /* @__PURE__ */ new Set();
      const visit = (url2, depth) => {
        if (depth > 3 || seen.has(url2)) return;
        seen.add(url2);
        const item = manifests.get(url2);
        if (!item) return;
        for (const file of item.segments) files.add(file);
        for (const child of item.manifests) visit(child, depth + 1);
      };
      visit(source, 0);
      if (!manifests.has(source) && source && !/\.m3u8(?:$|[?#])/i.test(source)) files.add(source);
      lastSource = source;
      lastRevision = revision;
      lastFiles = files;
      return files;
    }
    const probe = {
      speed(source, since = 0) {
        const files = urls(source), now = clock(), active = samples.filter((s) => s.end >= Math.max(since, now - 5e3) && files.has(s.url));
        const actual = active.filter((s) => s.actual), measured = (actual.length ? actual : active).filter(
          (s) => s.bytes > 0 && Number.isFinite(s.start) && s.end > s.start
        );
        if (!measured.length) return null;
        const intervals = measured.map((s) => [s.start, s.end]).sort((a, b) => a[0] - b[0]);
        let ms = 0, end = -Infinity;
        for (const [start, stop] of intervals) {
          ms += Math.max(0, stop - Math.max(start, end));
          end = Math.max(end, stop);
        }
        return ms > 0 ? measured.reduce((sum, s) => sum + s.bytes, 0) * 1e3 / ms : null;
      },
      source(declared) {
        return manifests.has(declared) ? declared : "";
      },
      acquire() {
        refs++;
        let released = false;
        return {
          speed: probe.speed,
          source: probe.source,
          dispose() {
            if (released) return;
            released = true;
            if (--refs > 0) return;
            disposed = true;
            observer?.disconnect();
            if (win.fetch === fetch) win.fetch = originalFetch;
            if (proto?.open === open) proto.open = originalOpen;
            manifests.clear();
            samples.length = 0;
            pending.clear();
            knownSegments.clear();
            probes.delete(win);
          }
        };
      }
    };
    probes.set(win, probe);
    return probe.acquire();
  }

  // shared/player/player-ui.js
  function playerIcon(name) {
    const paths = {
      play: '<path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z" />',
      pause: '<rect x="14" y="3" width="5" height="18" rx="1" /><rect x="5" y="3" width="5" height="18" rx="1" />',
      forward: '<path d="m6 17 5-5-5-5" /><path d="m13 17 5-5-5-5" />',
      back: '<path d="m11 17-5-5 5-5" /><path d="m18 17-5-5 5-5" />',
      close: '<path d="M18 6 6 18" /><path d="m6 6 12 12" />'
    };
    const filled = {
      next: '<path d="M18 4h3v16h-3zM3 4l13 8-13 8z"/>',
      volume: '<path d="M3 9h4l6-5v16l-6-5H3zM15 8v2a2.5 2.5 0 0 1 0 4v2a4.5 4.5 0 0 0 0-8zm0-4v2a6.5 6.5 0 0 1 0 12v2a8.5 8.5 0 0 0 0-16z"/>',
      muted: '<path d="M3 9h4l6-5v16l-6-5H3zm12-1 3 3 3-3 1 1-3 3 3 3-1 1-3-3-3 3-1-1 3-3-3-3z"/>',
      settings: '<path fill-rule="evenodd" d="m10 2-.7 3-1.5.9-3-.9-2 3.5L5 10.7v2.6l-2.2 2.2 2 3.5 3-.9 1.5.9.7 3h4l.7-3 1.5-.9 3 .9 2-3.5-2.2-2.2v-2.6l2.2-2.2-2-3.5-3 .9-1.5-.9L14 2zm2 6a4 4 0 1 0 0 8 4 4 0 0 0 0-8z"/>',
      fullscreen: '<path d="M14 3h7v7l-2.5-2.5-4 4-2-2 4-4zM3 14l2.5 2.5 4-4 2 2-4 4L10 21H3z"/>',
      shrink: '<path d="m21 3-5.5 5.5L13 6v7h7l-2.5-2.5L23 5zM3 21l5.5-5.5L11 18v-7H4l2.5 2.5L1 19z"/>'
    };
    const simple = {
      lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
      unlock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.5-2"/>'
    };
    const solid = Object.hasOwn(filled, name);
    return `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" fill="${solid ? "currentColor" : "none"}" stroke="${solid ? "none" : "currentColor"}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${filled[name] || (simple[name] ? `<g transform="translate(0 -1.3)">${simple[name]}</g>` : paths[name]) || ""}</svg>`;
  }
  function playerUIStyle(doc) {
    if (doc.getElementById("rp-player-style")) return;
    const style = doc.createElement("style");
    style.id = "rp-player-style";
    style.textContent = `
  html[data-rp-controls-boot] .art-notice,html[data-rp-controls-boot] .art-info,html[data-rp-controls-boot] .art-loading,html[data-rp-controls-boot] .art-layer-auto-playback,html[data-rp-controls-boot] .jw-title,html[data-rp-controls-boot] .jw-logo,html[data-rp-controls-boot] .jw-error-msg,html[data-rp-controls-boot] .jw-nextup-container,html[data-rp-controls-boot] .art-bottom,html[data-rp-controls-boot] .art-mask,html[data-rp-controls-boot] .art-vtitle-bar,html[data-rp-controls-boot] .art-settings,html[data-rp-controls-boot] .art-contextmenus,html[data-rp-controls-boot] .art-layer-lock,html[data-rp-controls-boot] .art-layer-fastForward,html[data-rp-controls-boot] .art-layer-autoOrientation,html[data-rp-controls-boot] .jw-controls,html[data-rp-controls-boot] .jw-settings-menu,html[data-rp-controls-boot] .jw-rightclick,html[data-rp-controls-boot] .jw-display,html[data-rp-controls-boot] .guildline,html[data-rp-controls-boot] .loading-screen{display:none!important;pointer-events:none!important}
  html[data-rp-controls-boot] video::-webkit-media-controls{display:none!important}
  html[data-rp-frame-guard] .player-ratio iframe#embed-player:not([data-rp-display="custom"]),html[data-rp-frame-guard] iframe#player.player-iframe:not([data-rp-display="custom"]){opacity:0!important;pointer-events:none!important}
  [data-rp-frame-host]{position:relative}[data-rp-frame-host]:fullscreen{width:100vw!important;height:100vh!important;min-height:0!important;max-width:none!important;max-height:none!important;padding:0!important;margin:0!important;border:0!important;aspect-ratio:auto!important;box-sizing:border-box!important;background:#000!important;overflow:hidden!important}[data-rp-frame-host]:fullscreen::before,[data-rp-frame-host]:fullscreen::after{display:none!important;content:none!important;padding:0!important}[data-rp-frame-host]:fullscreen>iframe{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;border:0!important}
  .rp-watch-loading{position:absolute;inset:0;z-index:2147483645;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;background:#000;color:#fff;font:14px/1.4 Arial,sans-serif;pointer-events:auto}.rp-watch-loading.rp-loading-fixed{position:fixed}.rp-watch-loading [hidden]{display:none!important}.rp-loading-retry{font:inherit;padding:8px 18px;border:1px solid #ffffff55;border-radius:6px;background:#ffffff18;color:#fff;cursor:pointer;min-height:42px}.rp-watch-spinner{width:28px;height:28px;border:2px solid #ffffff38;border-top-color:#fff;border-radius:50%;animation:rp-watch-spin .8s linear infinite}@keyframes rp-watch-spin{to{transform:rotate(360deg)}}@media(prefers-reduced-motion:reduce){.rp-watch-spinner{animation:none}}
  [data-rp-custom-controls="1"] .art-bottom,[data-rp-custom-controls="1"] .art-mask,[data-rp-custom-controls="1"] .art-vtitle-bar,[data-rp-custom-controls="1"] .art-settings,[data-rp-custom-controls="1"] .art-contextmenus,[data-rp-custom-controls="1"] .art-layer-lock,[data-rp-custom-controls="1"] .art-layer-fastForward,[data-rp-custom-controls="1"] .jw-controls,[data-rp-custom-controls="1"] .jw-settings-menu,[data-rp-custom-controls="1"] .jw-rightclick,[data-rp-custom-controls="1"] .guildline,[data-rp-custom-controls="1"] #controls,[data-rp-custom-controls="1"] #play-overlay,[data-rp-custom-controls="1"] #spinner,[data-rp-custom-controls="1"] #next-overlay,[data-rp-custom-controls="1"] #toast{display:none!important;pointer-events:none!important}
  [data-rp-custom-controls="1"] .loading-screen{pointer-events:none!important}
  [data-rp-native-enhancement="1"] #skip-intro,[data-rp-native-enhancement="1"] #skip-outro,[data-rp-native-enhancement="1"] .item-next,[data-rp-native-enhancement="1"] #toggle-eps,[data-rp-native-enhancement="1"] #video_eps,[data-rp-native-enhancement="1"] .jw-audio-button,[data-rp-native-enhancement="1"] .jw-audio-menu{display:none!important;pointer-events:none!important}
  [data-rp-native-enhancement="1"][data-rp-native-chrome="true"][data-rp-native-locked="false"] .jw-controls{visibility:visible!important;opacity:1!important}
  [data-rp-native-enhancement="1"][data-rp-native-chrome="true"][data-rp-native-locked="false"] .jw-controlbar,[data-rp-native-enhancement="1"][data-rp-native-chrome="true"][data-rp-native-locked="false"] .custom-control,[data-rp-native-enhancement="1"][data-rp-native-chrome="true"][data-rp-native-locked="false"] #player_top{visibility:visible!important;opacity:1!important;pointer-events:auto!important;transform:none!important}
  [data-rp-native-chrome="false"] .custom-control,[data-rp-native-chrome="false"] .jw-controls,[data-rp-native-chrome="false"] #player_top,[data-rp-native-chrome="false"] .jw-display,[data-rp-native-locked="true"] .custom-control,[data-rp-native-locked="true"] .jw-controls,[data-rp-native-locked="true"] #player_top,[data-rp-native-locked="true"] .jw-display,[data-rp-native-locked="true"] .player-dm,[data-rp-native-locked="true"] #video_pop{visibility:hidden!important;pointer-events:none!important}
  [data-rp-ui="player"].rp-player-shell{position:absolute;inset:0;z-index:2147483642;pointer-events:none;font:14px/1.4 Arial,sans-serif;color:#fff;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
  .rp-player-shell *{box-sizing:border-box}.rp-player-shell[hidden],.rp-player-shell [hidden]{display:none!important}
  .rp-player-shell button{font:inherit;color:#fff;cursor:pointer;touch-action:manipulation}.rp-player-shell button:focus-visible,.rp-player-shell input:focus-visible{outline:2px solid #fff;outline-offset:2px}.rp-player-shell button:disabled{cursor:default}
  .rp-gesture-surface{position:absolute;inset:0;pointer-events:auto;touch-action:none}
  .rp-player-shell .rp-icon{display:inline-flex;align-items:center;justify-content:center;min-width:40px;min-height:40px;margin:0;padding:8px;border:0;border-radius:0;background:transparent;color:#eee;pointer-events:auto}.rp-player-shell .rp-icon svg{width:20px;height:20px}
  .rp-player-shell .rp-center-play{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);display:grid;place-items:center;width:60px;height:60px;padding:12px;border-radius:50%;background:rgba(0,0,0,.5);box-shadow:0 2px 14px rgba(0,0,0,.35);color:#fff}.rp-player-shell .rp-center-play svg{width:36px;height:36px;stroke-width:2.5;fill:currentColor;filter:drop-shadow(0 1px 2px rgba(0,0,0,.6))}
  .rp-player-chrome{position:absolute;bottom:0;left:0;right:0;padding:12px 12px 2px;background:linear-gradient(transparent,rgba(0,0,0,.8));pointer-events:auto}
  .rp-load-readout{display:block;max-width:100%;font:11px/1.4 Arial,sans-serif;font-variant-numeric:tabular-nums;color:#ddd;text-shadow:0 1px 3px #000;pointer-events:none;white-space:nowrap;text-align:left}
  .rp-buffering{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;gap:10px;max-width:calc(100% - 24px);pointer-events:none;text-align:center;text-shadow:0 1px 4px #000}
  .rp-buffering output{font:12px/1.4 Arial,sans-serif;color:#fff;white-space:nowrap;font-variant-numeric:tabular-nums;background:#0009;border-radius:4px;padding:3px 8px}
  .rp-loading-stats{font:12px/1.4 Arial,sans-serif;color:#eee;font-variant-numeric:tabular-nums}
  .rp-player-shell[data-rp-buffering="true"] .rp-center-play{visibility:hidden;pointer-events:none}
  .rp-load-detail{margin-top:12px;padding-top:8px;border-top:1px solid #ffffff24;font-size:11px;line-height:1.5;color:#ccc}
  .rp-player-timeline{display:flex;align-items:center;height:18px}.rp-player-shell input[type="range"]{appearance:none;-webkit-appearance:none;display:block;width:100%;height:4px;margin:0;padding:0;border:0;border-radius:1px;background:linear-gradient(to right,#fff 0%,#fff var(--rp-played,0%),#626262 var(--rp-played,0%),#626262 100%);touch-action:none;cursor:ew-resize}.rp-player-shell input[type="range"]::-webkit-slider-thumb{appearance:none;width:10px;height:10px;border:0;border-radius:50%;background:#fff}.rp-player-shell input[type="range"]::-moz-range-thumb{width:10px;height:10px;border:0;border-radius:50%;background:#fff}
  .rp-player-line{display:flex;align-items:center;gap:0;min-height:42px}.rp-player-time{font:12px/1 Arial,sans-serif;white-space:nowrap;font-variant-numeric:tabular-nums;color:#eee}.rp-player-spacer{flex:1}
  .rp-player-line .rp-icon[data-rp-status="true"]{max-width:160px;font-size:12px;line-height:1.2;white-space:normal}
  .rp-player-shell .rp-pill{color:#fff;font:500 14px sans-serif;border:.5px solid rgba(255,255,255,.28);border-radius:999px;background:rgba(255,255,255,.12);backdrop-filter:blur(10px) saturate(140%);-webkit-backdrop-filter:blur(10px) saturate(140%);padding:6px 14px;display:flex;align-items:center;gap:6px;white-space:nowrap}
  .rp-context-action{position:absolute;right:16px;bottom:88px;min-height:32px;pointer-events:auto}.rp-context-action svg{width:16px;height:16px}
  .rp-player-shell .rp-lock{position:absolute;left:48px;top:50%;transform:translateY(-50%);width:48px;height:48px;padding:0;border-radius:50%;background:rgba(0,0,0,.12);border:.5px solid rgba(255,255,255,.35);color:#fff}.rp-player-shell .rp-lock svg{width:24px;height:24px}
  .rp-feedback-seek{position:absolute;top:40%;left:78%;transform:translate(-50%,-50%);pointer-events:none}.rp-feedback-seek svg{width:16px;height:16px}.rp-feedback-seek[data-side="right"] svg{animation:rp-nudge-right .35s ease-out}.rp-feedback-seek[data-side="left"] svg{animation:rp-nudge-left .35s ease-out}
  .rp-feedback-hold{position:absolute;left:50%;top:12%;transform:translate(-50%,-50%);pointer-events:none}.rp-chevrons{display:flex}.rp-chevrons svg{width:9px;height:12px;fill:currentColor;stroke-width:0;margin-left:-1px;opacity:.3;animation:rp-run 1s ease-in-out infinite}.rp-chevrons svg:nth-child(2){animation-delay:.15s}.rp-chevrons svg:nth-child(3){animation-delay:.3s}
  .rp-feedback-notice{position:absolute;left:50%;top:12%;transform:translate(-50%,-50%);pointer-events:none;max-width:calc(100% - 32px);overflow:hidden;text-overflow:ellipsis;animation:rp-notice-in .2s ease-out}.rp-feedback-notice svg{width:15px;height:15px;flex:0 0 auto}
  .rp-player-settings{position:absolute;bottom:64px;right:16px;z-index:2;width:224px;max-height:70%;overflow-y:auto;padding:4px 12px 10px;border:0;border-radius:2px;background:#1a1a1a;color:#fff;pointer-events:auto}.rp-player-settings-header{display:flex;align-items:center;justify-content:space-between;font-size:13px}.rp-player-speed-options{display:flex;flex-wrap:wrap;gap:4px}.rp-player-shell .rp-speed{padding:6px 10px;min-height:38px;border:0;border-radius:2px;background:#303030;color:#eee;font-size:13px}.rp-player-shell .rp-speed[aria-pressed="true"]{background:#555}.rp-track-label{font-size:13px;margin:10px 0 4px}.rp-player-tracks .rp-speed{margin:2px}.rp-skip-section{margin-top:10px;padding-top:8px;border-top:1px solid #ffffff24;display:flex;flex-direction:column;gap:6px}.rp-skip-row{display:flex;gap:4px}.rp-player-shell .rp-skip-btn{width:100%;text-align:left;padding:7px 10px;min-height:36px;border:0;border-radius:2px;background:#303030;color:#eee;font-size:12px;display:flex;align-items:center;justify-content:space-between;gap:8px}.rp-player-shell .rp-skip-btn[aria-pressed="true"]{background:#2e6b40;color:#fff}.rp-player-shell .rp-skip-clear{flex:0 0 auto;width:auto;background:#552b2b}
  .rp-player-error{position:absolute;bottom:76px;left:12px;right:12px;padding:6px 10px;border-radius:4px;background:#151515ed;color:#fff;font-size:12px;pointer-events:none}
  .rp-player-shell[data-rp-chrome="false"] .rp-player-chrome,.rp-player-shell[data-rp-chrome="false"] .rp-center-play,.rp-player-shell[data-rp-chrome="false"][data-rp-locked="false"] .rp-lock,.rp-player-shell[data-rp-locked="true"] .rp-player-chrome,.rp-player-shell[data-rp-locked="true"] .rp-center-play{visibility:hidden;pointer-events:none}
  @keyframes rp-run{0%,100%{opacity:.3;transform:translateX(0)}35%{opacity:1;transform:translateX(2px)}}@keyframes rp-nudge-right{from{transform:translateX(-4px);opacity:.3}to{transform:none;opacity:1}}@keyframes rp-nudge-left{from{transform:translateX(4px);opacity:.3}to{transform:none;opacity:1}}@keyframes rp-notice-in{from{opacity:0;transform:translate(-50%,-62%)}to{opacity:1;transform:translate(-50%,-50%)}}
  @media(max-width:480px){.rp-player-shell .rp-lock{left:24px}.rp-player-chrome{padding:8px 8px 0}.rp-player-shell .rp-icon:not(.rp-center-play):not(.rp-lock){min-width:36px;padding:6px}.rp-player-time{font-size:11px}.rp-player-line[data-rp-next-status="true"] .rp-player-time{display:none}.rp-player-shell .rp-pill{font-size:13px}}
  @media(pointer:coarse){.rp-player-shell .rp-icon{min-width:44px;min-height:44px}.rp-player-timeline{height:24px}.rp-context-action{bottom:96px;min-height:38px}.rp-player-settings{bottom:74px}}
  @media(prefers-reduced-motion:reduce){.rp-chevrons svg,.rp-feedback-seek svg,.rp-feedback-notice{animation:none;opacity:1}}
  `;
    (doc.head || doc.documentElement).append(style);
  }
  function playerStartupGuard(win) {
    const doc = win.document;
    playerUIStyle(doc);
    doc.documentElement.dataset.rpControlsBoot = "1";
    const network = mediaNetworkProbe(win);
    const suppress = () => {
      for (const video of doc.querySelectorAll("video[controls]")) video.removeAttribute("controls");
    };
    const observer = new win.MutationObserver(suppress);
    observer.observe(doc, { childList: true, subtree: true, attributes: true, attributeFilter: ["controls"] });
    suppress();
    return () => {
      observer.disconnect();
      network.dispose();
      delete doc.documentElement.dataset.rpControlsBoot;
    };
  }

  // shared/player/gestures.js
  function installGestures(win, player, notify = () => {
  }, options = {}) {
    const { video } = player, root = options.surface || player.root, doc = win.document;
    const interactive = (target) => options.surface?.contains(target) ? false : options.isInteractive?.(target) || !!target?.closest?.(
      '[data-rp-ui],a,button,input,select,textarea,[contenteditable="true"],[role="slider"],[role="button"],.jw-controlbar,.jw-settings-menu,.jw-rightclick,.art-controls,.art-settings,.art-contextmenus'
    );
    let press = null, lastTap = null, holdTimer = 0, tapTimer = 0, suppressUntil = 0;
    const source = () => player.fingerprint?.() || video.currentSrc || video.src;
    const consume = (e) => {
      if (options.exclusive) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    };
    function restore() {
      win.clearTimeout(holdTimer);
      holdTimer = 0;
      const previous = press;
      press = null;
      if (previous)
        try {
          if (root.hasPointerCapture?.(previous.id)) root.releasePointerCapture(previous.id);
        } catch {
        }
      const shouldRestoreRate = previous?.held && (video.nodeType === 1 ? video.playbackRate === 2 : video.playbackRate === 2 || video.playbackRate === previous.rate);
      if (shouldRestoreRate) {
        let restored = false;
        try {
          if (previous.source === source()) restored = player.command("rate", previous.rate);
        } catch {
        }
        if (!restored && video.nodeType === 1)
          try {
            video.playbackRate = previous.rate;
          } catch {
          }
      }
      if (previous?.held) options.onHoldChange?.(false);
    }
    function cancel() {
      restore();
      lastTap = null;
      win.clearTimeout(tapTimer);
      tapTimer = 0;
    }
    const pointerCancel = (e) => {
      if (e.pointerId == null || press?.id === e.pointerId) cancel();
    };
    const lostCapture = (e) => {
      if (press && e.pointerId === press.id) cancel();
    };
    const point = (event) => {
      const box = player.bounds?.() || video.getBoundingClientRect();
      if (box.width <= 0 || box.height <= 0 || event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom - (options.surface ? 0 : 60))
        return null;
      const ratio = (event.clientX - box.left) / box.width;
      return ratio < 0.4 ? -1 : ratio > 0.6 ? 1 : 0;
    };
    const down = (e) => {
      if (e.isPrimary === false) {
        cancel();
        return;
      }
      const st = player.state(), isLocked = !!options.isLocked?.();
      if (interactive(e.target) || e.button !== 0 || !st.ready && !(isLocked && st.initializable)) return;
      const side = point(e);
      if (side === null) return;
      consume(e);
      restore();
      press = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        side,
        at: Date.now(),
        source: source(),
        rate: st.rate,
        held: false,
        moved: false,
        locked: isLocked
      };
      try {
        root.setPointerCapture?.(e.pointerId);
      } catch {
      }
      if (!st.ready || press.locked && !options.allowLockedMediaGestures || st.paused) return;
      holdTimer = win.setTimeout(() => {
        if (!press || !player.state().ready || player.state().paused || options.isLocked?.() && !options.allowLockedMediaGestures || source() !== press.source)
          return cancel();
        if (player.command("rate", 2)) {
          press.held = true;
          lastTap = null;
          win.clearTimeout(tapTimer);
          options.onHoldChange?.(true);
          notify("Gi\u1EEF 2\xD7");
        }
      }, 450);
    };
    const move = (e) => {
      if (!press || e.pointerId !== press.id) return;
      consume(e);
      if (point(e) === null) return cancel();
      if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > 30) press.moved = true;
    };
    const up = (e) => {
      if (!press || e.pointerId !== press.id) return;
      const p = press, now = Date.now();
      restore();
      consume(e);
      const locked = p.locked || !!options.isLocked?.();
      if (locked && !options.allowLockedMediaGestures) {
        lastTap = null;
        win.clearTimeout(tapTimer);
        if (p.locked && !p.moved && now - p.at <= 350 && source() === p.source) options.onLockedTap?.();
        return;
      }
      if (p.held) {
        suppressUntil = now + 400;
        notify("\u0110\xE3 kh\xF4i ph\u1EE5c t\u1ED1c \u0111\u1ED9");
        e.preventDefault();
        e.stopImmediatePropagation();
        return;
      }
      if (p.moved || point(e) === null || Math.hypot(e.clientX - p.x, e.clientY - p.y) > 30) {
        lastTap = null;
        win.clearTimeout(tapTimer);
        tapTimer = 0;
        return;
      }
      if (now - p.at > 350 || source() !== p.source) return;
      const st = player.state();
      if (!st.ready) {
        if (locked && st.initializable) options.onLockedTap?.();
        return;
      }
      const onTap = locked ? options.onLockedTap : options.onTap;
      if (!p.side) {
        win.clearTimeout(tapTimer);
        tapTimer = 0;
        lastTap = null;
        onTap?.();
        return;
      }
      if (lastTap && now - lastTap.at < 320 && p.side === lastTap.side && Math.hypot(p.x - lastTap.x, p.y - lastTap.y) < 48) {
        win.clearTimeout(tapTimer);
        if (player.command("seek", player.state().time + p.side * 10)) {
          options.onSeek?.(p.side);
          notify(p.side > 0 ? "+10 gi\xE2y" : "\u221210 gi\xE2y");
        }
        lastTap = null;
        suppressUntil = now + 400;
        e.preventDefault();
        e.stopImmediatePropagation();
      } else {
        lastTap = { ...p, at: now };
        if (onTap) {
          win.clearTimeout(tapTimer);
          tapTimer = win.setTimeout(() => {
            lastTap = null;
            onTap();
          }, 320);
        }
      }
    };
    const click = (e) => {
      if (!interactive(e.target) && (options.exclusive || Date.now() < suppressUntil)) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    };
    const menu = (e) => {
      if (!interactive(e.target) && (options.exclusive || press?.held)) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    };
    const touch = (e) => {
      if (!interactive(e.target)) consume(e);
    };
    const visibility = () => {
      if (doc.hidden) cancel();
    };
    for (const [name, fn] of [
      ["pointerdown", down],
      ["pointermove", move],
      ["pointerup", up],
      ["pointercancel", pointerCancel],
      ["lostpointercapture", lostCapture],
      ["click", click],
      ["dblclick", click],
      ["contextmenu", menu]
    ])
      root.addEventListener(name, fn, true);
    if (options.exclusive)
      for (const name of ["touchstart", "touchmove", "touchend", "touchcancel"])
        root.addEventListener(name, touch, { passive: false });
    win.addEventListener("blur", cancel);
    win.addEventListener("pointerup", up, true);
    win.addEventListener("pointermove", move, true);
    win.addEventListener("pointercancel", pointerCancel, true);
    doc.addEventListener("visibilitychange", visibility);
    video.addEventListener("emptied", cancel);
    video.addEventListener("loadstart", cancel);
    return () => {
      cancel();
      for (const [name, fn] of [
        ["pointerdown", down],
        ["pointermove", move],
        ["pointerup", up],
        ["pointercancel", pointerCancel],
        ["lostpointercapture", lostCapture],
        ["click", click],
        ["dblclick", click],
        ["contextmenu", menu]
      ])
        root.removeEventListener(name, fn, true);
      for (const name of ["touchstart", "touchmove", "touchend", "touchcancel"]) root.removeEventListener(name, touch);
      win.removeEventListener("blur", cancel);
      win.removeEventListener("pointerup", up, true);
      win.removeEventListener("pointermove", move, true);
      win.removeEventListener("pointercancel", pointerCancel, true);
      doc.removeEventListener("visibilitychange", visibility);
      video.removeEventListener("emptied", cancel);
      video.removeEventListener("loadstart", cancel);
    };
  }

  // shared/media.js
  var finite = (value) => typeof value === "number" && Number.isFinite(value);
  function clampSeek(time, duration) {
    return Math.max(0, Math.min(Math.max(0, duration - 0.25), time));
  }
  function audioPreference(value) {
    return value && typeof value === "object" && typeof value.muted === "boolean" && finite(value.volume) && value.volume >= 0 && value.volume <= 1 ? { muted: value.muted, volume: value.volume } : null;
  }

  // shared/player/audio-preferences.js
  function audioPreferenceStore(storage, key) {
    let saved = null;
    try {
      const value = JSON.parse(storage?.getItem(key) || "null");
      if (value?.version === 1) saved = audioPreference(value);
    } catch {
    }
    return {
      read: () => saved && { ...saved },
      write(value) {
        const next = audioPreference(value);
        if (!next) return false;
        if (saved && next.muted === saved.muted && next.volume === saved.volume) return true;
        saved = next;
        try {
          storage?.setItem(key, JSON.stringify({ version: 1, ...next }));
        } catch {
        }
        return true;
      }
    };
  }
  function audioPreferenceSession(win, player, store) {
    let attempted = false, learning = false;
    const source = player.fingerprint?.();
    const current2 = () => !source || source === player.fingerprint?.();
    const sound = () => player.audio?.() || { muted: player.video.muted, volume: player.video.volume };
    return {
      checkpoint(state, enabled) {
        if (!enabled || !current2() || !state.ready || state.ad) return;
        const value = audioPreference(sound()), saved = store.read();
        if (value && (!saved && !value.muted && value.volume > 0 || saved && value.muted === saved.muted))
          store.write(value);
      },
      intent(muted) {
        const currentState = player.state();
        if (!current2() || !currentState.ready && !currentState.initializable || currentState.ad) return;
        attempted = true;
        learning = false;
        const value = sound(), volume = Number.isFinite(value.volume) ? value.volume : 1;
        store.write({ muted, volume: !muted && volume <= 0 ? 1 : volume });
      },
      update(state, enabled) {
        if (!enabled || !current2() || !state.ready || state.ad || state.paused || !state.played || win.document.hidden)
          return;
        const saved = store.read();
        if (!attempted) {
          attempted = true;
          if (saved)
            try {
              player.command("restore-audio", saved);
            } catch {
            }
        }
        if (!saved || learning) {
          const value = audioPreference(sound());
          if (value && !value.muted && value.volume > 0) {
            learning = true;
            store.write(value);
          }
        }
      }
    };
  }

  // shared/player/buffer-policy.js
  function hlsBufferTarget(config, bitrate) {
    if (!Number.isFinite(bitrate) || bitrate < 0 || !Number.isFinite(config.maxBufferSize) || config.maxBufferSize <= 0 || !Number.isFinite(config.maxBufferLength) || config.maxBufferLength <= 0 || !Number.isFinite(config.maxMaxBufferLength) || config.maxMaxBufferLength <= 0)
      return null;
    return Math.min(
      bitrate ? Math.max(config.maxBufferLength, 8 * config.maxBufferSize / bitrate) : config.maxBufferLength,
      config.maxMaxBufferLength
    );
  }
  function bufferExpansionPlan(config, bitrate, otherBufferedSeconds = 0, loadingBitrate = bitrate) {
    if (!Number.isFinite(bitrate) || bitrate <= 0) return null;
    const native = hlsBufferTarget(config, loadingBitrate);
    if (native === null) return null;
    if (!Number.isFinite(otherBufferedSeconds) || otherBufferedSeconds < 0) return null;
    const bytesPerSecond = bitrate * 1.15 / 8;
    const target = Math.floor(
      Math.min(
        240,
        native * 4,
        native + 16 * 1024 * 1024 / bytesPerSecond,
        96 * 1024 * 1024 / bytesPerSecond - otherBufferedSeconds
      )
    );
    if (target < native + 10) return null;
    return {
      before: { maxBufferLength: config.maxBufferLength, maxMaxBufferLength: config.maxMaxBufferLength },
      after: {
        maxBufferLength: Math.max(config.maxBufferLength, target),
        maxMaxBufferLength: Math.max(config.maxMaxBufferLength, target)
      }
    };
  }
  function bufferExpansionStep(original, current2, bitrate, otherBufferedSeconds = 0, loadingBitrate = bitrate) {
    const plan = bufferExpansionPlan(original, bitrate, otherBufferedSeconds, loadingBitrate), now = hlsBufferTarget(current2, loadingBitrate);
    if (!plan || now === null) return null;
    const maximum = hlsBufferTarget({ ...original, ...plan.after }, loadingBitrate), target = Math.min(maximum, Math.floor(now + 10));
    if (target <= now) return null;
    return {
      ...plan,
      after: {
        maxBufferLength: Math.max(original.maxBufferLength, target),
        maxMaxBufferLength: Math.max(original.maxMaxBufferLength, target)
      }
    };
  }
  function observedMediaBitrate(fragments) {
    const samples = fragments.filter(
      (s) => Number.isFinite(s.duration) && s.duration >= 0.1 && s.duration <= 60 && Number.isFinite(s.bytes) && s.bytes > 0
    );
    if (samples.length < 5 || samples.reduce((n, s) => n + s.duration, 0) < 10) return null;
    return Math.max(...samples.map((s) => s.bytes * 8 / s.duration));
  }

  // shared/player/ssai-breaks.js
  var AD_SEGMENT_RE = /\/v\d+\/[0-9a-f]{32}\/segment_\d{3,5}\.ts(?:[?#]|$)/i;
  function fragUrl(frag) {
    const raw = frag?.url || frag?.relurl || "";
    return typeof raw === "string" ? raw : "";
  }
  function fragDir(url2) {
    if (!url2) return "";
    const clean = url2.split(/[?#]/)[0];
    const idx = clean.lastIndexOf("/");
    return idx >= 0 ? clean.slice(0, idx + 1) : "";
  }
  function isUnencrypted(frag) {
    const d = frag?.decryptdata;
    if (!d) return true;
    if (d.method && d.method !== "NONE") return false;
    return !d.uri;
  }
  function detectHlsAdBreaks(fragments) {
    if (!Array.isArray(fragments) || fragments.length < 5) return [];
    const runs = [];
    let current2 = null;
    for (const frag of fragments) {
      if (!frag || !Number.isFinite(frag.start) || !Number.isFinite(frag.duration) || frag.duration <= 0) continue;
      const cc = Number.isFinite(frag.cc) ? frag.cc : 0;
      if (!current2 || current2.cc !== cc) {
        current2 = { cc, start: frag.start, end: frag.start + frag.duration, duration: frag.duration, frags: [frag] };
        runs.push(current2);
      } else {
        current2.end = frag.start + frag.duration;
        current2.duration += frag.duration;
        current2.frags.push(frag);
      }
    }
    if (runs.length < 3) return [];
    const breaks = [];
    for (let i = 1; i < runs.length - 1; i++) {
      const prev = runs[i - 1], run = runs[i], next = runs[i + 1];
      if (run.duration < 15 || run.duration > 60 || run.frags.length < 2) continue;
      const prevDir = fragDir(fragUrl(prev.frags.at(-1))), nextDir = fragDir(fragUrl(next.frags[0]));
      if (prevDir !== nextDir) continue;
      const allAd = run.frags.every((f) => {
        const u = fragUrl(f);
        return AD_SEGMENT_RE.test(u) && fragDir(u) !== prevDir && isUnencrypted(f);
      });
      if (allAd) breaks.push({ start: run.start, end: run.end, duration: Math.round(run.duration), source: "hls" });
    }
    return breaks;
  }
  function parseM3u8Fragments(text2, baseUrl) {
    if (typeof text2 !== "string" || !text2.includes("#EXTINF:")) return [];
    const lines = text2.split(/\r?\n/), fragments = [];
    let cc = 0, t = 0, dur = 0, decryptdata = { method: "NONE", uri: null };
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;
      if (line.startsWith("#EXT-X-DISCONTINUITY")) {
        cc++;
        continue;
      }
      if (line.startsWith("#EXT-X-KEY:")) {
        const method = line.match(/METHOD=([^,\s]+)/i)?.[1] || "NONE";
        const uri = line.match(/URI="([^"]+)"/i)?.[1] || null;
        decryptdata = { method: method.toUpperCase(), uri };
        continue;
      }
      if (line.startsWith("#EXTINF:")) {
        dur = parseFloat(line.slice(8)) || 0;
        continue;
      }
      if (!line.startsWith("#")) {
        let url2 = line;
        if (baseUrl)
          try {
            url2 = new URL(line, baseUrl).href;
          } catch {
          }
        if (dur > 0) {
          fragments.push({ cc, start: t, duration: dur, url: url2, decryptdata });
          t += dur;
        }
        dur = 0;
      }
    }
    return fragments;
  }
  var breakCache = /* @__PURE__ */ new WeakMap();
  var manifestCache = /* @__PURE__ */ new Map();
  function fetchManifestBreaks(win, playlistUrl) {
    if (!playlistUrl || typeof win?.fetch !== "function") return [];
    const entry = manifestCache.get(playlistUrl);
    if (entry) return entry.breaks;
    const record = { breaks: [] };
    manifestCache.set(playlistUrl, record);
    if (manifestCache.size > 32) {
      const first = manifestCache.keys().next().value;
      manifestCache.delete(first);
    }
    const load2 = async (url2, depth = 0) => {
      const res = await win.fetch(url2, { credentials: "omit" });
      if (!res.ok) return [];
      const text2 = await res.text();
      if (text2.length > 2e6) return [];
      if (text2.includes("#EXT-X-STREAM-INF") && depth < 2) {
        const sub = text2.split(/\r?\n/).map((l) => l.trim()).find((l) => l && !l.startsWith("#"));
        if (sub) return load2(new URL(sub, res.url || url2).href, depth + 1);
        return [];
      }
      return detectHlsAdBreaks(parseM3u8Fragments(text2, res.url || url2));
    };
    load2(playlistUrl).then((found) => {
      if (Array.isArray(found)) record.breaks = found;
    }).catch(() => {
    });
    return record.breaks;
  }
  function readPlayerAdBreaks(candidate) {
    if (typeof candidate?.adBreaks === "function") {
      try {
        const bridged = candidate.adBreaks();
        if (Array.isArray(bridged)) return bridged;
      } catch {
      }
    }
    if (!candidate || !candidate.video || candidate.video.nodeType !== 1) return [];
    let hls = null;
    try {
      hls = accessibleHls(candidate);
    } catch {
      hls = null;
    }
    const fragments = hls?.levels?.[hls.currentLevel]?.details?.fragments;
    if (Array.isArray(fragments) && fragments.length) {
      if (breakCache.has(fragments)) return breakCache.get(fragments);
      const found = detectHlsAdBreaks(fragments);
      breakCache.set(fragments, found);
      return found;
    }
    let playlistUrl = "";
    try {
      const item = candidate.kind === "jw" ? candidate.api?.getPlaylistItem?.() : null;
      const raw = item?.file || item?.sources?.[0]?.file || "";
      if (/^https:\/\/[^"'\s]+\.m3u8(?:[?#]|$)/i.test(raw)) playlistUrl = raw;
    } catch {
    }
    if (playlistUrl) return fetchManifestBreaks(candidate.video.ownerDocument?.defaultView, playlistUrl);
    return [];
  }

  // shared/player/buffering.js
  function bufferedAhead(video, time = video.currentTime) {
    if (!Number.isFinite(time) || time < 0) return 0;
    try {
      for (let i = 0; i < video.buffered.length; i++)
        if (video.buffered.start(i) <= time && time <= video.buffered.end(i))
          return Math.max(0, video.buffered.end(i) - time);
    } catch {
    }
    return 0;
  }
  var nonnegative = (n) => Number.isFinite(n) && n >= 0 && n <= 1e12;
  function validLoadMetrics(value) {
    return !!value && nonnegative(value.ahead) && ["loading", "buffering", "playing", "paused", "ready", "ended", "error"].includes(value.status) && (value.bytesPerSecond === null || nonnegative(value.bytesPerSecond)) && typeof value.online === "boolean" && ["native", "observed", "expanded", "limited"].includes(value.bufferPolicy);
  }
  function loadMetricsText(value) {
    if (!validLoadMetrics(value)) return "\u2193 \u2014 \xB7 T\u1EA3i tr\u01B0\u1EDBc \u2014";
    const speed = value.bytesPerSecond;
    const rate = speed === null ? "\u2014" : speed >= 1e6 ? (speed / 1e6).toLocaleString("vi-VN", { maximumFractionDigits: 1 }) + " MB/s" : Math.round(speed / 1e3).toLocaleString("vi-VN") + " kB/s";
    return "\u2193 " + rate + " \xB7 T\u1EA3i tr\u01B0\u1EDBc " + Math.floor(value.ahead) + " gi\xE2y";
  }
  function mediaLoadMonitor(candidate, { active = () => true, allowExpansion = false } = {}) {
    const { video, kind, api } = candidate, doc = video.ownerDocument, win = doc.defaultView, clock = () => win.performance.now();
    const network = mediaNetworkProbe(win);
    let source = "", since = clock(), waiting = false, disposed = false;
    let stableSince = null, lastTime = null, lastAdvance = clock(), engine = null, engineOff = null, fragments = [], policy = "native", tuning = null, limited = false;
    let levelIndex = null, qualityBaseline = null, lastPolicyCheck = -Infinity, stableTime = null, cooldownUntil = 0, healthyFrames = false;
    const events = [
      "waiting",
      "stalled",
      "playing",
      "canplay",
      "pause",
      "ended",
      "error",
      "emptied",
      "loadstart",
      "seeking",
      "seeked",
      "ratechange"
    ];
    const onEvent = (event) => {
      if (["emptied", "loadstart"].includes(event.type)) {
        reset();
        waiting = false;
      } else if (["waiting", "stalled", "seeking"].includes(event.type)) {
        waiting = true;
        stableSince = null;
        if (tuning && event.type !== "seeking") limited = true;
        restore();
        qualityBaseline = null;
        healthyFrames = false;
      } else if (event.type === "ratechange") {
        restore();
        stableSince = null;
        qualityBaseline = null;
        healthyFrames = false;
      } else if (["playing", "canplay", "seeked", "pause", "ended"].includes(event.type)) {
        waiting = false;
        if (["pause", "ended"].includes(event.type)) {
          restore();
          stableSince = null;
          qualityBaseline = null;
          healthyFrames = false;
        }
      }
    };
    for (const type of events) video.addEventListener(type, onEvent);
    const onHidden = () => {
      if (doc.hidden) {
        restore();
        stableSince = null;
        qualityBaseline = null;
        healthyFrames = false;
      }
    };
    doc.addEventListener("visibilitychange", onHidden);
    function restore() {
      if (tuning) {
        for (const [key, value] of Object.entries(tuning.before))
          if (tuning.engine.config[key] === tuning.after[key]) tuning.engine.config[key] = value;
        tuning = null;
      }
      policy = limited || clock() < cooldownUntil ? "limited" : engine ? "observed" : "native";
    }
    function reset() {
      restore();
      source = "";
      since = clock();
      fragments = [];
      stableSince = null;
      lastTime = null;
      lastAdvance = clock();
      limited = false;
      cooldownUntil = 0;
      qualityBaseline = null;
      healthyFrames = false;
      levelIndex = null;
    }
    function bindEngine() {
      let next = null;
      try {
        next = accessibleHls(candidate);
      } catch {
      }
      if (next === engine) return;
      restore();
      engineOff?.();
      engine = next;
      engineOff = null;
      fragments = [];
      stableSince = null;
      qualityBaseline = null;
      healthyFrames = false;
      levelIndex = null;
      limited = false;
      cooldownUntil = 0;
      since = clock();
      lastPolicyCheck = -Infinity;
      policy = engine ? "observed" : "native";
      if (engine) {
        const pageWin = win?.wrappedJSObject || win;
        const exposeTo = (fn) => {
          try {
            return typeof exportFunction === "function" ? exportFunction(fn, pageWin) : fn;
          } catch {
            return fn;
          }
        };
        const fragment = exposeTo((_event, raw) => {
          const data = raw?.wrappedJSObject || raw, stats = data?.stats || data?.frag?.stats, s = stats?.loading;
          if (!active() || data?.frag?.type && data.frag.type !== "main" || !s || !nonnegative(stats.loaded) || !(s.end > s.start) || s.start < since)
            return;
          fragments.push({
            bytes: stats.loaded,
            start: s.start,
            end: s.end,
            duration: data.part ? null : data.frag?.duration
          });
          if (fragments.length > 32) fragments.shift();
        });
        const error = exposeTo((_event, raw) => {
          const data = raw?.wrappedJSObject || raw;
          if (data?.fatal || data?.details === "bufferFullError" || data?.error?.name === "QuotaExceededError") {
            limited = true;
            restore();
          }
        });
        const bound = engine;
        bound.on("hlsFragLoaded", fragment);
        bound.on("hlsError", error);
        engineOff = () => {
          bound.off("hlsFragLoaded", fragment);
          bound.off("hlsError", error);
        };
      }
    }
    function bitrates() {
      const level = engine?.levels?.[engine.currentLevel], loading = level?.maxBitrate || level?.bitrate;
      return { loading, budget: loading > 0 ? loading : loading === 0 ? observedMediaBitrate(fragments) : null };
    }
    function snapshot(state) {
      const now = clock(), time = state.time;
      const current2 = (kind === "jw" ? api?.getPlaylistItem?.()?.file || api?.getPlaylistItem?.()?.sources?.[0]?.file : video.currentSrc || video.src) || "";
      if (current2 !== source) {
        reset();
        source = current2;
        waiting = false;
      }
      bindEngine();
      const ahead = bufferedAhead(video, time), enabled = active() && !state.ad;
      if (lastTime === null || Math.abs(time - lastTime) > 0.02) {
        lastTime = time;
        lastAdvance = now;
      }
      const stalled = !video.paused && !video.ended && (video.readyState < 3 && (waiting || now - lastAdvance > 900) || now - lastAdvance > 1500 && ahead < 0.25);
      const status = state.failed ? "error" : video.ended ? "ended" : video.paused ? "paused" : stalled ? "buffering" : video.readyState < 2 ? "loading" : state.ready ? "playing" : "ready";
      if (engine?.currentLevel !== levelIndex) {
        restore();
        levelIndex = engine?.currentLevel;
        stableSince = null;
        qualityBaseline = null;
        healthyFrames = false;
      }
      if (!enabled || status !== "playing" || video.seeking || ahead < 15 || video.playbackRate !== 1 || doc.hidden || now < cooldownUntil || tuning && engine.levels?.[engine.currentLevel]?.details?.live !== false) {
        stableSince = null;
        qualityBaseline = null;
        healthyFrames = false;
        if (tuning && stalled) limited = true;
        restore();
      } else if (stableSince === null) {
        stableSince = now;
        stableTime = time;
        qualityBaseline = null;
        healthyFrames = false;
      }
      if (!tuning && !limited && now >= cooldownUntil && policy === "limited") policy = engine ? "observed" : "native";
      if (now - lastPolicyCheck >= 1e3) {
        const delayed = now - lastPolicyCheck > 2500 && lastPolicyCheck !== -Infinity;
        lastPolicyCheck = now;
        let quality = null;
        try {
          quality = video.getVideoPlaybackQuality?.();
        } catch {
        }
        if (stableSince !== null && quality && Number.isFinite(quality.totalVideoFrames) && Number.isFinite(quality.droppedVideoFrames)) {
          if (!qualityBaseline)
            qualityBaseline = { total: quality.totalVideoFrames, dropped: quality.droppedVideoFrames, at: now };
          const total = quality.totalVideoFrames - qualityBaseline.total, dropped = quality.droppedVideoFrames - qualityBaseline.dropped;
          if (total < 0 || dropped < 0 || total >= 100 && dropped / total > 0.01 || total < 100 && dropped >= 3 && (total < 30 || dropped / total > 0.02) || tuning && delayed) {
            if (tuning) limited = true;
            cooldownUntil = now + 15e3;
            stableSince = null;
            qualityBaseline = null;
            healthyFrames = false;
            restore();
          } else if (now - qualityBaseline.at >= 5e3) {
            healthyFrames = total >= 100 && dropped / total <= 0.01;
            qualityBaseline = { total: quality.totalVideoFrames, dropped: quality.droppedVideoFrames, at: now };
          }
        } else {
          qualityBaseline = null;
          healthyFrames = false;
        }
      }
      const supportedHls = enabled && ["1.6.5", "1.6.8", "1.7.3"].includes(engine?.constructor?.version) && engine.levels?.[engine.currentLevel]?.details?.live === false && !limited && Number.isFinite(video.duration) && video.duration > 0;
      const adBreaks = supportedHls && status === "playing" && !video.seeking && video.playbackRate === 1 && !doc.hidden && now >= cooldownUntil ? readPlayerAdBreaks(candidate) : [];
      const upcomingAd = adBreaks.find((b) => b.start > time && b.start - time <= 45) || null;
      if (tuning?.ssai && !adBreaks.some((b) => b.end > time && b.start - time <= 45)) restore();
      if (upcomingAd) {
        const { loading: loadingBitrate, budget: bitrate } = bitrates();
        let cachedSeconds = 0;
        try {
          for (let i = 0; i < video.buffered.length; i++)
            cachedSeconds += video.buffered.end(i) - video.buffered.start(i);
        } catch {
          cachedSeconds = Infinity;
        }
        const original = tuning ? { ...engine.config, ...tuning.before } : engine.config;
        const plan = bufferExpansionPlan(original, bitrate, Math.max(0, cachedSeconds - ahead), loadingBitrate);
        const native = hlsBufferTarget(engine.config, loadingBitrate), actual = engine.streamController?.getMaxBufferLength?.(loadingBitrate);
        const owned = !tuning || Object.entries(tuning.after).every(([key, value]) => engine.config[key] === value);
        if (!owned) {
          limited = true;
          restore();
        } else if (plan && Number.isFinite(actual) && Math.abs(actual - native) < 0.01) {
          const maximum = hlsBufferTarget({ ...original, ...plan.after }, loadingBitrate);
          const desired = Math.ceil(upcomingAd.end + 10 - time);
          const target = Math.min(maximum, desired);
          if (target > native && engine.config.maxBufferLength < upcomingAd.end + 10 - time) {
            const after = {
              maxBufferLength: Math.max(original.maxBufferLength, target),
              maxMaxBufferLength: Math.max(original.maxMaxBufferLength, target)
            };
            Object.assign(engine.config, after);
            tuning = {
              engine,
              before: plan.before,
              after,
              since: tuning?.since ?? now,
              lastStep: tuning?.lastStep ?? now,
              ssai: !tuning || !!tuning.ssai
            };
            policy = "expanded";
          }
        }
      } else if (allowExpansion && supportedHls && (!tuning || now - tuning.lastStep >= 15e3) && healthyFrames && qualityBaseline && stableSince !== null && now - stableSince >= 15e3 && time - stableTime >= 12) {
        const { loading: loadingBitrate, budget: bitrate } = bitrates();
        let cachedSeconds = 0;
        try {
          for (let i = 0; i < video.buffered.length; i++)
            cachedSeconds += video.buffered.end(i) - video.buffered.start(i);
        } catch {
          cachedSeconds = Infinity;
        }
        const original = tuning ? { ...engine.config, ...tuning.before } : engine.config;
        const plan = bufferExpansionStep(
          original,
          engine.config,
          bitrate,
          Math.max(0, cachedSeconds - ahead),
          loadingBitrate
        );
        const measured = fragments.filter((s) => s.end >= now - 3e4), seconds = measured.reduce((n, s) => n + (s.end - s.start) / 1e3, 0), bytes = measured.reduce((n, s) => n + s.bytes, 0);
        const native = hlsBufferTarget(engine.config, loadingBitrate), actual = engine.streamController?.getMaxBufferLength?.(loadingBitrate);
        const owned = !tuning || Object.entries(tuning.after).every(([key, value]) => engine.config[key] === value);
        if (!owned) {
          limited = true;
          restore();
        } else if (plan && measured.length >= 3 && seconds > 0 && bytes * 8 / seconds > bitrate * 2 && Number.isFinite(actual) && Math.abs(actual - native) < 0.01) {
          Object.assign(engine.config, plan.after);
          tuning = { engine, ...plan, since: tuning?.since ?? now, lastStep: now };
          policy = "expanded";
        }
      }
      if (tuning) {
        let cached = 0;
        try {
          for (let i = 0; i < video.buffered.length; i++) cached += video.buffered.end(i) - video.buffered.start(i);
        } catch {
          cached = Infinity;
        }
        const { budget: bitrate } = bitrates();
        const recent2 = fragments.filter((s) => s.start >= tuning.since && s.end >= now - 3e4).slice(-3);
        const loadingSeconds = recent2.reduce((n, s) => n + (s.end - s.start) / 1e3, 0), loadedBytes = recent2.reduce((n, s) => n + s.bytes, 0);
        const slow = recent2.length === 3 && loadingSeconds >= 3 && loadedBytes * 8 / loadingSeconds < bitrate * 1.25;
        if (!(bitrate > 0) || cached * bitrate * 1.15 / 8 > 96 * 1024 * 1024 || slow) {
          limited = true;
          restore();
        }
      }
      const diagnosticSource = /^https?:\/\//.test(source) ? source : network.source(candidate.declaredSource);
      let speed = enabled ? network.speed(diagnosticSource, since) : null;
      const recent = fragments.filter((s) => s.end >= Math.max(since, now - 5e3));
      if (enabled && recent.length) {
        const bytes = recent.reduce((n, s) => n + s.bytes, 0);
        let duration = 0, end = -Infinity;
        for (const s of [...recent].sort((a, b) => a.start - b.start)) {
          duration += Math.max(0, s.end - Math.max(end, s.start));
          end = Math.max(end, s.end);
        }
        if (duration > 0) speed = bytes * 1e3 / duration;
      }
      return {
        ahead: enabled ? ahead : 0,
        status,
        bytesPerSecond: nonnegative(speed) ? speed : null,
        online: win.navigator.onLine !== false,
        bufferPolicy: policy
      };
    }
    return {
      snapshot(state) {
        if (disposed) return null;
        try {
          return snapshot(state);
        } catch {
          restore();
          return {
            ahead: 0,
            status: "ready",
            bytesPerSecond: null,
            online: win.navigator.onLine !== false,
            bufferPolicy: "native"
          };
        }
      },
      dispose() {
        disposed = true;
        restore();
        engineOff?.();
        network.dispose();
        doc.removeEventListener("visibilitychange", onHidden);
        for (const type of events) video.removeEventListener(type, onEvent);
      }
    };
  }

  // shared/player/skip-preferences.js
  var KEY = "media.skip.prefs.v1";
  var MAX_FILMS = 200;
  function readRaw(win) {
    for (const gm of [typeof GM_getValue === "function" ? GM_getValue : null, win?.GM_getValue]) {
      try {
        if (typeof gm === "function") {
          const v = gm(KEY, null);
          if (v) return typeof v === "string" ? JSON.parse(v) : v;
        }
      } catch {
      }
    }
    try {
      const v = win?.localStorage?.getItem(KEY);
      if (v) return JSON.parse(v);
    } catch {
    }
    return null;
  }
  function writeRaw(win, data) {
    const json = JSON.stringify(data);
    let wroteGm = false;
    for (const gm of [typeof GM_setValue === "function" ? GM_setValue : null, win?.GM_setValue]) {
      try {
        if (typeof gm === "function") {
          gm(KEY, json);
          wroteGm = true;
          break;
        }
      } catch {
      }
    }
    try {
      win?.localStorage?.setItem(KEY, json);
    } catch {
    }
    return wroteGm;
  }
  function normalizeAdMark(v) {
    if (!v || typeof v !== "object") return null;
    if (!Number.isFinite(v.start) || v.start < 0 || !Number.isFinite(v.duration) || v.duration < 5 || v.duration > 180)
      return null;
    return {
      start: Math.round(v.start),
      duration: Math.round(v.duration),
      updated: Number.isFinite(v.updated) ? v.updated : 0
    };
  }
  function normalizeIntroMark(v) {
    if (!v || typeof v !== "object") return null;
    const start = Number.isFinite(v.start) && v.start >= 0 ? Math.round(v.start) : 0;
    const end = Number.isFinite(v.end) ? Math.round(v.end) : NaN;
    if (!Number.isFinite(end) || end <= start || end - start < 5 || end > 600) return null;
    return { start, end, updated: Number.isFinite(v.updated) ? v.updated : 0 };
  }
  function normalizeOutro(v) {
    if (!Number.isFinite(v)) return null;
    const r = Math.round(v);
    return r >= 5 && r <= 600 ? r : null;
  }
  function normalizeRate(v) {
    return Number.isFinite(v) && v >= 0.25 && v <= 4 && v !== 1 ? v : null;
  }
  function emptyFilm() {
    return {
      autoSkipIntro: false,
      autoSkipAd: false,
      autoSkipOutro: false,
      introMark: null,
      adMark: null,
      outroRemaining: null,
      rate: null,
      updated: 0
    };
  }
  function normalizeData(raw) {
    const out = { films: {} };
    if (!raw || typeof raw !== "object") return out;
    if (raw.films && typeof raw.films === "object" && !Array.isArray(raw.films)) {
      for (const [k, v] of Object.entries(raw.films)) {
        if (typeof k !== "string" || !k || !v || typeof v !== "object" || Array.isArray(v)) continue;
        const entry = {
          autoSkipIntro: v.autoSkipIntro === true,
          autoSkipAd: v.autoSkipAd === true,
          autoSkipOutro: v.autoSkipOutro === true,
          introMark: normalizeIntroMark(v.introMark),
          adMark: normalizeAdMark(v.adMark),
          outroRemaining: normalizeOutro(v.outroRemaining),
          rate: normalizeRate(v.rate),
          updated: Number.isFinite(v.updated) ? v.updated : 0
        };
        if (entry.autoSkipIntro || entry.autoSkipAd || entry.autoSkipOutro || entry.introMark || entry.adMark || entry.outroRemaining !== null || entry.rate !== null) {
          out.films[k] = entry;
        }
      }
    }
    if (raw.adMarks && typeof raw.adMarks === "object" && !Array.isArray(raw.adMarks)) {
      for (const [k, v] of Object.entries(raw.adMarks)) {
        if (typeof k !== "string" || !k) continue;
        const mark = normalizeAdMark(v);
        if (!mark) continue;
        if (!out.films[k]) out.films[k] = { ...emptyFilm(), adMark: mark, updated: mark.updated };
        else if (!out.films[k].adMark) out.films[k].adMark = mark;
      }
    }
    return out;
  }
  function filmKeyFromContext(context) {
    if (!context || typeof context !== "object") return "";
    for (const field of ["film", "movie", "slug"]) {
      if (typeof context[field] === "string" && context[field].trim()) return context[field].trim().toLowerCase();
    }
    if (typeof context.url === "string") {
      try {
        const p = new URL(context.url).pathname.replace(/\/+$/, "");
        const m = p.match(/\/(?:xem-phim|phim-le|phim-bo|phim|tap-phim|play|movies|tvshows|episodes)\/([^/]+)/i);
        if (m)
          return m[1].replace(/\.\d+$/, "").replace(/-tap-\d+.*$/i, "").toLowerCase();
      } catch {
      }
    }
    return "";
  }
  function createSkipPreferences(win) {
    let data = normalizeData(readRaw(win));
    const refresh = () => {
      const fresh = readRaw(win);
      if (fresh) data = normalizeData(fresh);
    };
    const ensureFilm = (filmKey) => {
      if (!data.films[filmKey]) data.films[filmKey] = emptyFilm();
      return data.films[filmKey];
    };
    const save = () => {
      for (const [k, v] of Object.entries(data.films)) {
        if (!v.autoSkipIntro && !v.autoSkipAd && !v.autoSkipOutro && !v.introMark && !v.adMark && v.outroRemaining === null && v.rate === null)
          delete data.films[k];
      }
      const entries = Object.entries(data.films);
      if (entries.length > MAX_FILMS) {
        entries.sort((a, b) => (b[1].updated || 0) - (a[1].updated || 0));
        data.films = Object.fromEntries(entries.slice(0, MAX_FILMS));
      }
      writeRaw(win, data);
    };
    return {
      get(filmKey) {
        refresh();
        const entry = filmKey ? data.films[filmKey] : null;
        return {
          autoSkipIntro: entry?.autoSkipIntro === true,
          autoSkipAd: entry?.autoSkipAd === true,
          autoSkipOutro: entry?.autoSkipOutro === true
        };
      },
      set(filmKey, patch) {
        if (!filmKey) return { autoSkipIntro: false, autoSkipAd: false, autoSkipOutro: false };
        refresh();
        const entry = ensureFilm(filmKey);
        if (typeof patch?.autoSkipIntro === "boolean") entry.autoSkipIntro = patch.autoSkipIntro;
        if (typeof patch?.autoSkipAd === "boolean") entry.autoSkipAd = patch.autoSkipAd;
        if (typeof patch?.autoSkipOutro === "boolean") entry.autoSkipOutro = patch.autoSkipOutro;
        entry.updated = Date.now();
        save();
        return {
          autoSkipIntro: entry.autoSkipIntro,
          autoSkipAd: entry.autoSkipAd,
          autoSkipOutro: entry.autoSkipOutro
        };
      },
      getRate(filmKey) {
        if (!filmKey) return null;
        refresh();
        return data.films[filmKey]?.rate ?? null;
      },
      setRate(filmKey, rate) {
        if (!filmKey) return;
        refresh();
        const entry = ensureFilm(filmKey);
        entry.rate = normalizeRate(rate);
        entry.updated = Date.now();
        save();
      },
      getIntroMark(filmKey) {
        if (!filmKey) return null;
        refresh();
        return data.films[filmKey]?.introMark || null;
      },
      setIntroMark(filmKey, start, end) {
        if (!filmKey || !Number.isFinite(end)) return null;
        const s = Number.isFinite(start) && start >= 0 ? Math.round(start) : 0;
        const e = Math.round(end);
        if (e <= s || e - s < 5 || e > 600) return null;
        refresh();
        const now = Date.now();
        const mark = { start: s, end: e, updated: now };
        const entry = ensureFilm(filmKey);
        entry.introMark = mark;
        entry.updated = now;
        save();
        return mark;
      },
      clearIntroMark(filmKey) {
        if (!filmKey) return false;
        refresh();
        if (!data.films[filmKey]?.introMark) return false;
        data.films[filmKey].introMark = null;
        data.films[filmKey].updated = Date.now();
        save();
        return true;
      },
      getAdMark(filmKey) {
        if (!filmKey) return null;
        refresh();
        return data.films[filmKey]?.adMark || null;
      },
      setAdMark(filmKey, start, end) {
        if (!filmKey || !Number.isFinite(start) || !Number.isFinite(end)) return null;
        const duration = Math.round(end - start);
        if (start < 0 || duration < 5 || duration > 180) return null;
        refresh();
        const now = Date.now();
        const mark = { start: Math.round(start), duration, updated: now };
        const entry = ensureFilm(filmKey);
        entry.adMark = mark;
        entry.updated = now;
        save();
        return mark;
      },
      clearAdMark(filmKey) {
        if (!filmKey) return false;
        refresh();
        if (!data.films[filmKey]?.adMark) return false;
        data.films[filmKey].adMark = null;
        data.films[filmKey].updated = Date.now();
        save();
        return true;
      },
      getOutroRemaining(filmKey) {
        if (!filmKey) return null;
        refresh();
        const r = data.films[filmKey]?.outroRemaining;
        return typeof r === "number" ? r : null;
      },
      setOutroRemaining(filmKey, remaining) {
        if (!filmKey || !Number.isFinite(remaining)) return null;
        const r = normalizeOutro(remaining);
        if (r === null) return null;
        refresh();
        const entry = ensureFilm(filmKey);
        entry.outroRemaining = r;
        entry.updated = Date.now();
        save();
        return r;
      },
      clearOutroRemaining(filmKey) {
        if (!filmKey) return false;
        refresh();
        if (data.films[filmKey]?.outroRemaining == null) return false;
        data.films[filmKey].outroRemaining = null;
        data.films[filmKey].updated = Date.now();
        save();
        return true;
      }
    };
  }

  // shared/player/custom-controls.js
  var fullscreenLocks = /* @__PURE__ */ new WeakMap();
  function fullscreenLockRecord(doc) {
    let record = fullscreenLocks.get(doc);
    if (!record) {
      record = { scope: null, locked: false };
      fullscreenLocks.set(doc, record);
      doc.addEventListener("fullscreenchange", () => {
        if (record.scope !== doc.fullscreenElement) {
          record.scope = null;
          record.locked = false;
        }
      });
    }
    return record;
  }
  function customPlayerControls(win, player, options = {}) {
    const { video, root } = player, doc = win.document, nativeRoot = player.nativeRoot || root, element = video.nodeType === 1 ? video : null;
    playerUIStyle(doc);
    const nativeMode = options.nativeUI === true;
    const contents = /* @__PURE__ */ new WeakMap();
    const text2 = (node, value) => {
      if (node.textContent !== value) node.textContent = value;
    };
    const prop = (node, key, value) => {
      if (node[key] !== value) node[key] = value;
    };
    const attr = (node, key, value) => {
      value = String(value);
      if (node.getAttribute(key) !== value) node.setAttribute(key, value);
    };
    const data = (node, key, value) => {
      value = String(value);
      if (node.dataset[key] !== value) node.dataset[key] = value;
    };
    const content = (node, key, render) => {
      if (contents.get(node) !== key) {
        render();
        contents.set(node, key);
      }
    };
    const icon = (node, kind) => content(node, "icon:" + kind, () => {
      node.innerHTML = playerIcon(kind);
      node.dataset.rpIcon = kind;
    });
    const buttonText = (node, value) => content(node, "text:" + value, () => {
      node.textContent = value;
      delete node.dataset.rpIcon;
    });
    const shell = doc.createElement("div");
    shell.dataset.rpUi = "player";
    shell.className = "rp-player-shell";
    shell.dataset.rpLocked = "false";
    shell.dataset.rpChrome = "true";
    if (nativeMode) shell.dataset.rpMode = "native-enhancement";
    const surface = doc.createElement("div");
    surface.className = "rp-gesture-surface";
    surface.dataset.rpGestureSurface = "1";
    surface.setAttribute("aria-label", "Ch\u1EA1m \u0111\u1EC3 hi\u1EC7n \u0111i\u1EC1u khi\u1EC3n; ch\u1EA1m \u0111\xF4i hai b\xEAn tua 10 gi\xE2y; gi\u1EEF \u0111\u1EC3 ph\xE1t 2 l\u1EA7n");
    shell.append(surface);
    function button(action, label, icon2, host, className = "rp-icon") {
      const node = doc.createElement("button");
      node.type = "button";
      node.dataset.rpAction = action;
      node.className = className;
      node.setAttribute("aria-label", label);
      node.innerHTML = playerIcon(icon2);
      contents.set(node, "icon:" + icon2);
      node.dataset.rpIcon = icon2;
      node.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        if (disposed) return;
        if (!locked || action === "context") actionClick(action, node);
        else if (action === "lock") setLocked(false);
      });
      host.append(node);
      return node;
    }
    let disposed = false, locked = false, chromeVisible = true, lockVisible = true, scrubbing = false, nativeOwned = false, lastReady = false, lastInteractive = false, lastPaused = null, context = null, autoPlayAttempted = false;
    const lockRecord = fullscreenLockRecord(doc);
    const fullscreenScope = () => inFullscreen() ? doc.fullscreenElement || root : null;
    locked = !!fullscreenScope() && (typeof options.initialLocked === "boolean" ? options.initialLocked : lockRecord.scope === fullscreenScope() && lockRecord.locked);
    let hideTimer = 0, lockTimer = 0, tipTimer = 0, noticeTimer = 0, errorTimer = 0, nextErrorTimer = 0, nextTimer = 0, scrubTimer = 0, nextPending = null, nextError = null;
    const audio = options.audioPreferences ? audioPreferenceSession(win, player, options.audioPreferences) : null;
    const savedAttributes = new Map(
      ["controls", "playsinline", "webkit-playsinline"].map((name) => [name, element?.getAttribute(name) ?? null])
    );
    const originalPosition = root.style.position;
    let positioned = false;
    const center = button("play", "T\u1EA1m d\u1EEBng", "pause", shell, "rp-icon rp-center-play");
    const lock = button("lock", "Kh\xF3a m\xE0n h\xECnh", "unlock", shell, "rp-icon rp-lock");
    lock.hidden = true;
    const contextAction = button("context", "B\u1ECF qua gi\u1EDBi thi\u1EC7u", "forward", shell, "rp-context-action rp-pill");
    contextAction.hidden = true;
    contextAction.setAttribute("aria-live", "polite");
    const seekTip = doc.createElement("output");
    seekTip.className = "rp-feedback-seek rp-pill";
    seekTip.hidden = true;
    shell.append(seekTip);
    const holdTip = doc.createElement("output");
    holdTip.className = "rp-feedback-hold rp-pill";
    holdTip.hidden = true;
    holdTip.innerHTML = '2x <span class="rp-chevrons">' + Array(3).fill(playerIcon("play")).join("") + "</span>";
    shell.append(holdTip);
    const notice = doc.createElement("output");
    notice.className = "rp-feedback-notice rp-pill";
    notice.setAttribute("role", "status");
    notice.setAttribute("aria-live", "polite");
    notice.hidden = true;
    notice.innerHTML = playerIcon("forward") + "<span></span>";
    const noticeSpan = notice.querySelector("span");
    shell.append(notice);
    const chrome = doc.createElement("div");
    chrome.className = "rp-player-chrome";
    shell.append(chrome);
    const loadReadout = doc.createElement("output");
    loadReadout.className = "rp-load-readout";
    chrome.append(loadReadout);
    const buffering = doc.createElement("div");
    buffering.className = "rp-buffering";
    buffering.hidden = true;
    buffering.setAttribute("role", "status");
    buffering.setAttribute("aria-label", "\u0110ang t\u1EA3i phim");
    shell.append(buffering);
    const spinner = doc.createElement("span");
    spinner.className = "rp-watch-spinner";
    spinner.setAttribute("aria-hidden", "true");
    buffering.append(spinner);
    const loadingStats = doc.createElement("output");
    buffering.append(loadingStats);
    const timeline = doc.createElement("label");
    timeline.className = "rp-player-timeline";
    chrome.append(timeline);
    const seek = doc.createElement("input");
    seek.type = "range";
    seek.min = "0";
    seek.max = "1";
    seek.step = ".1";
    seek.value = "0";
    seek.setAttribute("aria-label", "Tua phim");
    timeline.append(seek);
    const line = doc.createElement("div");
    line.className = "rp-player-line";
    chrome.append(line);
    const play = button("play", "T\u1EA1m d\u1EEBng", "pause", line), mute = button("mute", "T\u1EAFt ti\u1EBFng", "volume", line);
    const time = doc.createElement("output");
    time.className = "rp-player-time";
    line.append(time);
    const spacer = doc.createElement("span");
    spacer.className = "rp-player-spacer";
    line.append(spacer);
    const next = button("next", "T\u1EADp ti\u1EBFp theo", "next", line);
    next.setAttribute("aria-live", "polite");
    const settingsButton = button("settings", "C\xE0i \u0111\u1EB7t", "settings", line), fullscreen = button("fullscreen", "To\xE0n m\xE0n h\xECnh", "fullscreen", line);
    const settings = doc.createElement("section");
    settings.className = "rp-player-settings";
    settings.setAttribute("aria-label", "C\xE0i \u0111\u1EB7t t\u1ED1c \u0111\u1ED9");
    settings.hidden = true;
    shell.append(settings);
    const heading = doc.createElement("div");
    heading.className = "rp-player-settings-header";
    heading.textContent = "T\u1ED1c \u0111\u1ED9";
    settings.append(heading);
    button("settings", "\u0110\xF3ng c\xE0i \u0111\u1EB7t", "close", heading);
    const rates = doc.createElement("div");
    rates.className = "rp-player-speed-options";
    settings.append(rates);
    for (const rate of [0.75, 1, 1.25, 1.5, 2]) {
      const node = doc.createElement("button");
      node.type = "button";
      node.className = "rp-speed";
      node.dataset.rpRate = String(rate);
      node.textContent = rate + "x";
      node.addEventListener("click", () => {
        if (!locked) {
          if (command("rate", rate)) skipPrefs.setRate(filmKeyFromContext(context), rate);
          settings.hidden = true;
          show();
          update();
        }
      });
      rates.append(node);
    }
    const tracks = doc.createElement("div");
    tracks.className = "rp-player-tracks";
    settings.append(tracks);
    let trackSignature = "";
    const skipPrefs = createSkipPreferences(win);
    let pendingIntroStart = null, pendingAdStart = null, autoIntroKey = "", autoOutroKey = "", lastAutoAdKey = "", rateKey = "", activeAdTarget = null;
    const skipSection = doc.createElement("div");
    skipSection.className = "rp-skip-section";
    settings.append(skipSection);
    const skipLabel = doc.createElement("div");
    skipLabel.className = "rp-track-label";
    skipLabel.textContent = "B\u1ECF qua t\u1EF1 \u0111\u1ED9ng (theo phim)";
    skipSection.append(skipLabel);
    const autoIntroBtn = doc.createElement("button");
    autoIntroBtn.type = "button";
    autoIntroBtn.className = "rp-skip-btn";
    autoIntroBtn.dataset.rpSetting = "auto-intro";
    autoIntroBtn.textContent = "T\u1EF1 b\u1ECF qua gi\u1EDBi thi\u1EC7u";
    skipSection.append(autoIntroBtn);
    const introRow = doc.createElement("div");
    introRow.className = "rp-skip-row";
    skipSection.append(introRow);
    const markIntroStartBtn = doc.createElement("button");
    markIntroStartBtn.type = "button";
    markIntroStartBtn.className = "rp-skip-btn";
    markIntroStartBtn.dataset.rpAction = "mark-intro-start";
    markIntroStartBtn.textContent = "\u0110\u1EA7u intro";
    introRow.append(markIntroStartBtn);
    const markIntroEndBtn = doc.createElement("button");
    markIntroEndBtn.type = "button";
    markIntroEndBtn.className = "rp-skip-btn";
    markIntroEndBtn.dataset.rpAction = "mark-intro-end";
    markIntroEndBtn.textContent = "Cu\u1ED1i intro";
    introRow.append(markIntroEndBtn);
    const clearIntroBtn = doc.createElement("button");
    clearIntroBtn.type = "button";
    clearIntroBtn.className = "rp-skip-btn rp-skip-clear";
    clearIntroBtn.dataset.rpAction = "clear-intro-mark";
    clearIntroBtn.textContent = "X\xF3a";
    clearIntroBtn.hidden = true;
    introRow.append(clearIntroBtn);
    const autoAdBtn = doc.createElement("button");
    autoAdBtn.type = "button";
    autoAdBtn.className = "rp-skip-btn";
    autoAdBtn.dataset.rpSetting = "auto-ad";
    autoAdBtn.textContent = "T\u1EF1 b\u1ECF qua QC video";
    skipSection.append(autoAdBtn);
    const markRow = doc.createElement("div");
    markRow.className = "rp-skip-row";
    skipSection.append(markRow);
    const markAdBtn = doc.createElement("button");
    markAdBtn.type = "button";
    markAdBtn.className = "rp-skip-btn";
    markAdBtn.dataset.rpAction = "mark-ad";
    markAdBtn.textContent = "\u0110\xE1nh d\u1EA5u b\u1EAFt \u0111\u1EA7u QC";
    markRow.append(markAdBtn);
    const clearMarkBtn = doc.createElement("button");
    clearMarkBtn.type = "button";
    clearMarkBtn.className = "rp-skip-btn rp-skip-clear";
    clearMarkBtn.dataset.rpAction = "clear-ad-mark";
    clearMarkBtn.textContent = "X\xF3a";
    clearMarkBtn.hidden = true;
    markRow.append(clearMarkBtn);
    const autoOutroBtn = doc.createElement("button");
    autoOutroBtn.type = "button";
    autoOutroBtn.className = "rp-skip-btn";
    autoOutroBtn.dataset.rpSetting = "auto-outro";
    autoOutroBtn.textContent = "T\u1EF1 b\u1ECF qua cu\u1ED1i video";
    skipSection.append(autoOutroBtn);
    const outroRow = doc.createElement("div");
    outroRow.className = "rp-skip-row";
    skipSection.append(outroRow);
    const markOutroBtn = doc.createElement("button");
    markOutroBtn.type = "button";
    markOutroBtn.className = "rp-skip-btn";
    markOutroBtn.dataset.rpAction = "mark-outro";
    markOutroBtn.textContent = "\u0110\xE1nh d\u1EA5u cu\u1ED1i video";
    outroRow.append(markOutroBtn);
    const clearOutroBtn = doc.createElement("button");
    clearOutroBtn.type = "button";
    clearOutroBtn.className = "rp-skip-btn rp-skip-clear";
    clearOutroBtn.dataset.rpAction = "clear-outro-mark";
    clearOutroBtn.textContent = "X\xF3a";
    clearOutroBtn.hidden = true;
    outroRow.append(clearOutroBtn);
    autoIntroBtn.addEventListener("click", () => {
      if (locked) return;
      const fk = filmKeyFromContext(context);
      if (!fk) {
        report("Ch\u01B0a x\xE1c \u0111\u1ECBnh \u0111\u01B0\u1EE3c phim \u0111\u1EC3 l\u01B0u c\xE0i \u0111\u1EB7t.");
        return;
      }
      const next2 = !skipPrefs.get(fk).autoSkipIntro;
      skipPrefs.set(fk, { autoSkipIntro: next2 });
      show();
      update();
    });
    markIntroStartBtn.addEventListener("click", () => {
      if (locked || !player.state().ready) return;
      const fk = filmKeyFromContext(context);
      if (!fk) {
        report("Ch\u01B0a x\xE1c \u0111\u1ECBnh \u0111\u01B0\u1EE3c phim \u0111\u1EC3 l\u01B0u m\u1ED1c intro.");
        return;
      }
      const nowTime = Math.round(player.state().time);
      if (nowTime < 0 || nowTime >= 595) {
        report("M\u1ED1c b\u1EAFt \u0111\u1EA7u intro kh\xF4ng h\u1EE3p l\u1EC7.");
        return;
      }
      pendingIntroStart = nowTime;
      notify("\u0110\xE3 \u0111\xE1nh d\u1EA5u \u0111\u1EA7u intro t\u1EA1i " + format(nowTime) + ". B\u1EA5m Cu\u1ED1i intro khi h\u1EBFt gi\u1EDBi thi\u1EC7u.");
      show();
      update();
    });
    markIntroEndBtn.addEventListener("click", () => {
      if (locked || !player.state().ready) return;
      const fk = filmKeyFromContext(context);
      if (!fk) {
        report("Ch\u01B0a x\xE1c \u0111\u1ECBnh \u0111\u01B0\u1EE3c phim \u0111\u1EC3 l\u01B0u m\u1ED1c intro.");
        return;
      }
      const nowTime = player.state().time;
      const existing = skipPrefs.getIntroMark(fk);
      const start = pendingIntroStart !== null ? pendingIntroStart : existing && nowTime > existing.start + 5 ? existing.start : 0;
      const saved = skipPrefs.setIntroMark(fk, start, nowTime);
      pendingIntroStart = null;
      if (saved) notify("\u0110\xE3 l\u01B0u m\u1ED1c \u0111\u1EA7u video (" + format(saved.start) + " \u2192 " + format(saved.end) + ") cho phim n\xE0y.");
      else report("M\u1ED1c \u0111\u1EA7u video ph\u1EA3i d\xE0i t\u1EEB 5 gi\xE2y v\xE0 k\u1EBFt th\xFAc tr\u01B0\u1EDBc 10 ph\xFAt.");
      show();
      update();
    });
    clearIntroBtn.addEventListener("click", () => {
      if (locked) return;
      pendingIntroStart = null;
      const fk = filmKeyFromContext(context);
      if (fk) skipPrefs.clearIntroMark(fk);
      notify("\u0110\xE3 \u0111\u1EB7t l\u1EA1i m\u1ED1c \u0111\u1EA7u video v\u1EC1 m\u1EB7c \u0111\u1ECBnh (0:00 \u2192 1:30).");
      show();
      update();
    });
    autoAdBtn.addEventListener("click", () => {
      if (locked) return;
      const fk = filmKeyFromContext(context);
      if (!fk) {
        report("Ch\u01B0a x\xE1c \u0111\u1ECBnh \u0111\u01B0\u1EE3c phim \u0111\u1EC3 l\u01B0u c\xE0i \u0111\u1EB7t.");
        return;
      }
      const next2 = !skipPrefs.get(fk).autoSkipAd;
      skipPrefs.set(fk, { autoSkipAd: next2 });
      show();
      update();
    });
    autoOutroBtn.addEventListener("click", () => {
      if (locked) return;
      const fk = filmKeyFromContext(context);
      if (!fk) {
        report("Ch\u01B0a x\xE1c \u0111\u1ECBnh \u0111\u01B0\u1EE3c phim \u0111\u1EC3 l\u01B0u c\xE0i \u0111\u1EB7t.");
        return;
      }
      const next2 = !skipPrefs.get(fk).autoSkipOutro;
      skipPrefs.set(fk, { autoSkipOutro: next2 });
      if (next2 && skipPrefs.getOutroRemaining(fk) === null) notify("H\xE3y tua t\u1EDBi \u0111o\u1EA1n cu\u1ED1i r\u1ED3i b\u1EA5m \u0110\xE1nh d\u1EA5u cu\u1ED1i video.");
      show();
      update();
    });
    markAdBtn.addEventListener("click", () => {
      if (locked || !player.state().ready) return;
      const fk = filmKeyFromContext(context);
      if (!fk) {
        report("Ch\u01B0a x\xE1c \u0111\u1ECBnh \u0111\u01B0\u1EE3c phim \u0111\u1EC3 l\u01B0u m\u1ED1c QC.");
        return;
      }
      const nowTime = player.state().time;
      if (pendingAdStart === null) {
        pendingAdStart = nowTime;
        notify("\u0110\xE3 \u0111\xE1nh d\u1EA5u b\u1EAFt \u0111\u1EA7u QC t\u1EA1i " + format(nowTime) + ". B\u1EA5m l\u1EA1i khi QC k\u1EBFt th\xFAc.");
      } else {
        const saved = skipPrefs.setAdMark(fk, pendingAdStart, nowTime);
        pendingAdStart = null;
        if (saved)
          notify(
            "\u0110\xE3 l\u01B0u m\u1ED1c QC (" + format(saved.start) + " \u2192 " + format(saved.start + saved.duration) + ") cho phim n\xE0y."
          );
        else report("Kho\u1EA3ng QC ph\u1EA3i t\u1EEB 5 gi\xE2y \u0111\u1EBFn 3 ph\xFAt.");
      }
      show();
      update();
    });
    clearMarkBtn.addEventListener("click", () => {
      if (locked) return;
      pendingAdStart = null;
      const fk = filmKeyFromContext(context);
      if (fk) skipPrefs.clearAdMark(fk);
      notify("\u0110\xE3 x\xF3a m\u1ED1c QC c\u1EE7a phim n\xE0y.");
      show();
      update();
    });
    markOutroBtn.addEventListener("click", () => {
      if (locked || !player.state().ready) return;
      const fk = filmKeyFromContext(context);
      if (!fk) {
        report("Ch\u01B0a x\xE1c \u0111\u1ECBnh \u0111\u01B0\u1EE3c phim \u0111\u1EC3 l\u01B0u m\u1ED1c cu\u1ED1i.");
        return;
      }
      const st = player.state();
      const remaining = st.duration - st.time;
      const saved = skipPrefs.setOutroRemaining(fk, remaining);
      if (saved !== null) notify("\u0110\xE3 l\u01B0u m\u1ED1c cu\u1ED1i video (c\xF2n " + format(saved) + ") cho phim n\xE0y.");
      else report("M\u1ED1c cu\u1ED1i video ph\u1EA3i c\xF2n t\u1EEB 5 gi\xE2y \u0111\u1EBFn 10 ph\xFAt.");
      show();
      update();
    });
    clearOutroBtn.addEventListener("click", () => {
      if (locked) return;
      const fk = filmKeyFromContext(context);
      if (fk) skipPrefs.clearOutroRemaining(fk);
      notify("\u0110\xE3 x\xF3a m\u1ED1c cu\u1ED1i video c\u1EE7a phim n\xE0y.");
      show();
      update();
    });
    const loadDetail = doc.createElement("div");
    loadDetail.className = "rp-load-detail";
    settings.append(loadDetail);
    function updateTracks() {
      const groups = player.tracks?.() || {}, signature = JSON.stringify(groups);
      if (signature === trackSignature) return;
      trackSignature = signature;
      tracks.replaceChildren();
      for (const [group, title] of Object.entries({ quality: "Ch\u1EA5t l\u01B0\u1EE3ng", audio: "\xC2m thanh", captions: "Ph\u1EE5 \u0111\u1EC1" })) {
        const items = groups[group];
        if (!Array.isArray(items) || !items.length || items.length > 100) continue;
        const label = doc.createElement("div");
        label.className = "rp-track-label";
        label.textContent = title;
        tracks.append(label);
        for (const item of items) {
          if (!Number.isInteger(item.id) || typeof item.label !== "string") continue;
          const node = doc.createElement("button");
          node.type = "button";
          node.className = "rp-speed";
          node.dataset.rpTrack = group;
          node.dataset.rpTrackId = String(item.id);
          node.textContent = item.label.slice(0, 100);
          node.setAttribute("aria-pressed", String(item.active === true));
          node.addEventListener("click", () => {
            if (!locked && player.state().ready) {
              if (player.selectTrack?.(group, item.id)) {
                settings.hidden = true;
                show();
                update();
              } else report("Ch\u01B0a \u0111\u1ED5i \u0111\u01B0\u1EE3c t\xF9y ch\u1ECDn ph\xE1t.");
            }
          });
          tracks.append(node);
        }
      }
    }
    const error = doc.createElement("output");
    error.className = "rp-player-error";
    error.setAttribute("role", "status");
    error.hidden = true;
    shell.append(error);
    function notify(msg) {
      text2(noticeSpan, msg);
      prop(notice, "hidden", false);
      win.clearTimeout(noticeTimer);
      noticeTimer = win.setTimeout(() => prop(notice, "hidden", true), 2500);
    }
    function report(text3) {
      error.textContent = text3;
      error.hidden = false;
      win.clearTimeout(errorTimer);
      errorTimer = win.setTimeout(() => error.hidden = true, 5e3);
    }
    function command(action, value) {
      try {
        return !!player.command(action, value);
      } catch {
        report("Kh\xF4ng \u0111i\u1EC1u khi\u1EC3n \u0111\u01B0\u1EE3c video n\xE0y.");
        return false;
      }
    }
    function inFullscreen() {
      return options.isFullscreen?.() === true || !!doc.fullscreenElement && (doc.fullscreenElement === root || doc.fullscreenElement.contains(root));
    }
    function restoreNative() {
      if (!nativeOwned) return;
      nativeOwned = false;
      delete nativeRoot.dataset.rpCustomControls;
      delete nativeRoot.dataset.rpNativeChrome;
      delete nativeRoot.dataset.rpNativeLocked;
      if (element)
        for (const [name, value] of savedAttributes) {
          if (value === null) element.removeAttribute(name);
          else element.setAttribute(name, value);
        }
    }
    function applyChrome() {
      lockRecord.scope = fullscreenScope();
      lockRecord.locked = !!lockRecord.scope && locked;
      data(shell, "rpChrome", chromeVisible);
      data(shell, "rpLocked", locked);
      prop(lock, "hidden", !lastInteractive || !inFullscreen() || locked && !lockVisible && lastReady);
      if (nativeMode) {
        const changed2 = nativeRoot.dataset.rpNativeChrome !== String(chromeVisible);
        data(nativeRoot, "rpNativeChrome", chromeVisible);
        data(nativeRoot, "rpNativeLocked", locked);
        if (changed2 && chromeVisible && !locked) {
          const engine = root.querySelector(".jwplayer");
          engine?.classList.remove("jw-flag-user-inactive");
          engine?.dispatchEvent(new win.MouseEvent("mousemove", { bubbles: true }));
        }
      }
    }
    function show() {
      chromeVisible = true;
      win.clearTimeout(hideTimer);
      if (!locked && !player.state().paused && settings.hidden)
        hideTimer = win.setTimeout(() => {
          if (!scrubbing && settings.hidden) {
            chromeVisible = false;
            applyChrome();
          }
        }, 3e3);
      applyChrome();
    }
    function revealLock() {
      lockVisible = true;
      win.clearTimeout(lockTimer);
      lockTimer = win.setTimeout(() => {
        lockVisible = false;
        applyChrome();
      }, 2500);
      applyChrome();
    }
    function setLocked(value, notify2 = true) {
      if (value && !inFullscreen()) return;
      cancelGestures();
      const changed2 = locked !== value;
      locked = value;
      prop(settings, "hidden", true);
      win.clearTimeout(lockTimer);
      if (changed2 && notify2) options.onLockChange?.(locked);
      if (value) revealLock();
      else show();
      update();
    }
    function cancelGestures() {
      (nativeMode ? root : surface).dispatchEvent(new win.Event("pointercancel"));
      prop(holdTip, "hidden", true);
    }
    function actionClick(action, node) {
      if (action === "play" && !player.state().ready && player.state().initializable) {
        autoPlayAttempted = true;
        audio?.intent(false);
        command("initialize-play-audible");
        show();
        update();
        return;
      }
      if (!player.state().ready) return;
      switch (action) {
        case "play":
          autoPlayAttempted = true;
          if (player.state().paused) audio?.intent(false);
          command(player.state().paused ? "play-audible" : "pause");
          show();
          break;
        case "mute": {
          const muted = !(player.audio?.().muted ?? video.muted);
          audio?.intent(muted);
          command("mute", muted);
          show();
          break;
        }
        case "lock":
          setLocked(true);
          break;
        case "settings":
          settings.hidden = !settings.hidden;
          show();
          break;
        case "context":
          if (node.dataset.rpMode === "ad-hls" && activeAdTarget?.source === "hls") {
            if (command("seek", Math.min(activeAdTarget.end + 1, player.state().duration - 0.5)))
              notify("\u0110\xE3 b\u1ECF qua qu\u1EA3ng c\xE1o (" + activeAdTarget.duration + "s)");
          } else if (node.dataset.rpMode === "ad-mark" && activeAdTarget?.source === "mark") {
            if (command("seek", Math.min(activeAdTarget.end, player.state().duration - 0.5)))
              notify("\u0110\xE3 b\u1ECF qua qu\u1EA3ng c\xE1o (" + activeAdTarget.duration + "s)");
          } else if (node.dataset.rpMode === "intro") {
            const fk = filmKeyFromContext(context), im = fk ? skipPrefs.getIntroMark(fk) : null, target = Math.min(im ? im.end : introEnd(), player.state().duration - 0.5);
            if (command("seek", target)) notify("\u0110\xE3 b\u1ECF qua gi\u1EDBi thi\u1EC7u");
          } else beginNext(node);
          break;
        case "next":
          beginNext(node);
          break;
        case "fullscreen":
          try {
            if (options.onFullscreen) {
              const pending = options.onFullscreen();
              if (!pending) report("Ch\u01B0a k\u1EBFt n\u1ED1i \u0111\u01B0\u1EE3c khung ph\xE1t.");
              else
                pending.then((status) => {
                  if (!disposed && !["fullscreen", "windowed"].includes(status))
                    report("Kh\xF4ng b\u1EADt \u0111\u01B0\u1EE3c to\xE0n m\xE0n h\xECnh khung.");
                });
            } else {
              const result = inFullscreen() ? doc.exitFullscreen?.() : root.requestFullscreen?.();
              if (!result && !root.requestFullscreen) report("Tr\xECnh duy\u1EC7t ch\u01B0a h\u1ED7 tr\u1EE3 to\xE0n m\xE0n h\xECnh khung.");
              result?.catch(() => report("Kh\xF4ng b\u1EADt \u0111\u01B0\u1EE3c to\xE0n m\xE0n h\xECnh khung."));
            }
          } catch {
            report("Kh\xF4ng b\u1EADt \u0111\u01B0\u1EE3c to\xE0n m\xE0n h\xECnh khung.");
          }
          break;
      }
      update();
    }
    function finishNext(status) {
      if (!nextPending) return;
      win.clearTimeout(nextTimer);
      nextError = {
        node: nextPending.node,
        text: status === "missing" ? "Ch\u01B0a c\xF3 t\u1EADp c\xF9ng b\u1EA3n d\u1ECBch" : status === "timeout" ? "Ch\u01B0a nh\u1EADn \u0111\u01B0\u1EE3c ph\u1EA3n h\u1ED3i" : "Kh\xF4ng chuy\u1EC3n \u0111\u01B0\u1EE3c t\u1EADp"
      };
      nextPending = null;
      update();
      win.clearTimeout(nextErrorTimer);
      nextErrorTimer = win.setTimeout(() => {
        nextError = null;
        update();
      }, 5e3);
    }
    function beginNext(node) {
      if (nextPending) return;
      nextError = null;
      settings.hidden = true;
      chromeVisible = true;
      win.clearTimeout(hideTimer);
      cancelGestures();
      nextPending = { node, source: player.fingerprint?.(), key: context?.episodeID };
      update();
      const nextTimeout = Number.isFinite(options.nextTimeoutMs) && options.nextTimeoutMs >= 15e3 && options.nextTimeoutMs <= 6e4 ? options.nextTimeoutMs : nativeMode ? 45e3 : 15e3;
      nextTimer = win.setTimeout(() => finishNext("timeout"), nextTimeout);
      const active = nextPending;
      try {
        const result = options.onNext?.();
        if (result === false || !options.onNext) finishNext("unavailable");
        else if (result?.then)
          result.then(
            (status) => {
              if (disposed || nextPending !== active) return;
              if (status === "navigating") win.clearTimeout(nextTimer);
              else if (status) finishNext(status);
            },
            () => {
              if (!disposed && nextPending === active) finishNext("error");
            }
          );
      } catch {
        finishNext("error");
      }
    }
    const offGestures = installGestures(win, player, () => {
    }, {
      surface: nativeMode ? void 0 : surface,
      exclusive: true,
      isLocked: () => locked,
      allowLockedMediaGestures: true,
      isInteractive: nativeMode ? (target) => !!target?.closest?.(".custom-control,.player-control,.item-btn,.player-dm,#player_top,#video_pop,#video_eps") : void 0,
      onLockedTap: () => {
        if (lockVisible) {
          lockVisible = false;
          win.clearTimeout(lockTimer);
          applyChrome();
        } else revealLock();
      },
      onTap: () => {
        if (chromeVisible) {
          chromeVisible = false;
          settings.hidden = true;
          win.clearTimeout(hideTimer);
          applyChrome();
        } else {
          show();
          update();
        }
      },
      onHoldChange: (active) => {
        holdTip.hidden = !active;
        if (active) {
          chromeVisible = false;
          applyChrome();
        }
      },
      onSeek: (side) => {
        seekTip.style.left = side > 0 ? "78%" : "22%";
        seekTip.dataset.side = side > 0 ? "right" : "left";
        seekTip.innerHTML = side > 0 ? "10s " + playerIcon("forward") : playerIcon("back") + " 10s";
        seekTip.hidden = false;
        win.clearTimeout(tipTimer);
        tipTimer = win.setTimeout(() => seekTip.hidden = true, 700);
      }
    });
    const block = (event) => event.stopPropagation();
    const inputEvents = [
      "pointerdown",
      "pointermove",
      "pointerup",
      "touchstart",
      "touchmove",
      "touchend",
      "touchcancel",
      "mousedown",
      "mouseup",
      "click",
      "dblclick",
      "contextmenu",
      "keydown",
      "keyup"
    ];
    for (const name of inputEvents) shell.addEventListener(name, block);
    seek.addEventListener("pointerdown", () => {
      scrubbing = true;
      win.clearTimeout(hideTimer);
    });
    seek.addEventListener("input", () => {
      scrubbing = true;
      paintTime(Number(seek.value), player.state().duration);
    });
    seek.addEventListener("change", () => {
      if (!locked) command("seek", Number(seek.value));
      scrubbing = false;
      show();
      update();
    });
    const cancelScrub = () => {
      scrubbing = false;
      update();
    };
    seek.addEventListener("pointercancel", cancelScrub);
    win.addEventListener("blur", cancelScrub);
    const releaseScrub = () => {
      if (scrubbing) {
        win.clearTimeout(scrubTimer);
        scrubTimer = win.setTimeout(() => {
          if (!disposed) {
            scrubbing = false;
            update();
          }
        }, 0);
      }
    };
    win.addEventListener("pointerup", releaseScrub);
    chrome.addEventListener("pointerdown", () => win.clearTimeout(hideTimer));
    const fsChanged = () => {
      if (!inFullscreen() && locked) setLocked(false);
      show();
      update();
    };
    doc.addEventListener("fullscreenchange", fsChanged);
    const changed = () => update();
    const mediaEvents = [
      "error",
      "loadedmetadata",
      "canplay",
      "timeupdate",
      "play",
      "pause",
      "ratechange",
      "volumechange",
      "durationchange",
      "emptied",
      "loadstart",
      "waiting",
      "stalled",
      "playing",
      "progress",
      "seeking",
      "seeked"
    ];
    for (const name of mediaEvents) video.addEventListener(name, changed);
    const loadTimer = win.setInterval(() => {
      if (!doc.hidden) update();
    }, 1e3);
    const checkpointAudio = () => {
      try {
        audio?.checkpoint(player.state(), !!context && options.canRestoreAudio?.() !== false);
      } catch {
      }
    };
    win.addEventListener("pagehide", checkpointAudio);
    doc.addEventListener("visibilitychange", changed);
    const offPlayer = player.subscribe?.(changed);
    const lockedKey = (event) => {
      if (locked && inFullscreen() && !event.ctrlKey && !event.metaKey && !event.altKey && [
        " ",
        "k",
        "j",
        "l",
        "m",
        "f",
        "ArrowLeft",
        "ArrowRight",
        "ArrowUp",
        "ArrowDown",
        "Home",
        "End",
        "<",
        ">",
        "0",
        "1",
        "2",
        "3",
        "4",
        "5",
        "6",
        "7",
        "8",
        "9"
      ].includes(event.key)) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    };
    win.addEventListener("keydown", lockedKey, true);
    win.addEventListener("keyup", lockedKey, true);
    const nativeObserver = new win.MutationObserver(() => {
      if (nativeOwned && element?.controls) element.controls = false;
    });
    if (element) nativeObserver.observe(element, { attributes: true, attributeFilter: ["controls"] });
    const introEnd = () => {
      const value = options.introSeconds?.() ?? 90;
      return Number.isFinite(value) && value >= 0 && value <= 300 ? value : 90;
    };
    function format(value) {
      const seconds = Math.max(0, Math.floor(Number(value) || 0));
      return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
    }
    function paintTime(position, duration) {
      text2(time, format(position) + " / " + format(duration));
      const value = (duration > 0 ? 100 * position / duration : 0) + "%";
      if (seek.style.getPropertyValue("--rp-played") !== value) seek.style.setProperty("--rp-played", value);
    }
    function update() {
      if (disposed) return;
      const state = player.state(), becameReady = state.ready && !lastReady;
      lastReady = state.ready;
      lastInteractive = state.ready || state.initializable === true;
      prop(shell, "hidden", !lastInteractive);
      const metrics = validLoadMetrics(state.load) ? state.load : null, loading = !!metrics && state.ready && !state.ad && ["loading", "buffering"].includes(metrics.status) && !state.paused && !state.ended;
      const loadText = loadMetricsText(metrics);
      text2(loadReadout, loadText);
      prop(loadReadout, "hidden", !metrics || loading);
      prop(buffering, "hidden", !loading);
      text2(loadingStats, loadText);
      data(shell, "rpBuffering", loading);
      const hint = !metrics ? "Ngu\u1ED3n ch\u01B0a cung c\u1EA5p th\xF4ng s\u1ED1 t\u1EA3i." : !metrics.online ? "Thi\u1EBFt b\u1ECB \u0111ang ngo\u1EA1i tuy\u1EBFn." : metrics.status === "error" ? "Ngu\u1ED3n ph\xE1t ho\u1EB7c gi\u1EA3i m\xE3 g\u1EB7p l\u1ED7i." : metrics.status === "buffering" ? "\u0110ang ch\u1EDD d\u1EEF li\u1EC7u; ch\u01B0a \u0111\u1EE7 b\u1EB1ng ch\u1EE9ng k\u1EBFt lu\u1EADn do m\u1EA1ng hay m\xE1y ch\u1EE7." : metrics.bytesPerSecond === null ? "Kh\xF4ng \u0111o \u0111\u01B0\u1EE3c t\u1ED1c \u0111\u1ED9 t\u1EA3i c\u1EE7a ngu\u1ED3n n\xE0y; \u2014 kh\xF4ng c\xF3 ngh\u0129a l\xE0 m\u1EA1ng ng\u1EEBng." : "T\u1ED1c \u0111\u1ED9 nh\u1EADn d\u1EEF li\u1EC7u phim trong c\xE1c l\u01B0\u1EE3t t\u1EA3i g\u1EA7n \u0111\xE2y. Engine c\xF3 th\u1EC3 t\u1EA1m ngh\u1EC9 khi \u0111\xE3 \u0111\u1EE7 b\u1ED9 \u0111\u1EC7m.";
      text2(
        loadDetail,
        hint + (metrics ? " " + (metrics.bufferPolicy === "expanded" ? "\u0110\xE3 m\u1EDF r\u1ED9ng t\u1EA3i tr\u01B0\u1EDBc c\xF3 gi\u1EDBi h\u1EA1n." : metrics.bufferPolicy === "limited" ? "Gi\u1EEF gi\u1EDBi h\u1EA1n t\u1EA3i \u0111\u1EC3 b\u1EA3o v\u1EC7 ph\xE1t phim." : "B\u1ED9 \u0111\u1EC7m do engine qu\u1EA3n l\xFD.") : "")
      );
      if (!trackSignature || !settings.hidden) updateTracks();
      for (const node of tracks.querySelectorAll("button")) prop(node, "disabled", !state.ready || locked);
      if (locked && !inFullscreen()) {
        cancelGestures();
        locked = false;
        options.onLockChange?.(false);
        prop(settings, "hidden", true);
        win.clearTimeout(lockTimer);
        show();
      }
      if (!state.ready) {
        cancelGestures();
        scrubbing = false;
        prop(settings, "hidden", true);
        nextError = null;
      }
      nativeOwned = true;
      if (!nativeMode) data(nativeRoot, "rpCustomControls", "1");
      if (element) {
        if (element.controls) element.controls = false;
        attr(element, "playsinline", "");
        attr(element, "webkit-playsinline", "");
      }
      if (becameReady || lastPaused !== null && state.paused !== lastPaused) show();
      lastPaused = state.paused;
      const playDisabled = !state.ready && !state.initializable || locked;
      for (const node of [center, play]) prop(node, "disabled", playDisabled);
      for (const node of [mute, fullscreen, settingsButton, seek, ...rates.children])
        prop(node, "disabled", !state.ready || locked);
      for (const node of [center, play]) {
        icon(node, state.paused ? "play" : "pause");
        attr(node, "aria-label", state.paused ? "Ph\xE1t" : "T\u1EA1m d\u1EEBng");
      }
      const muted = player.audio?.().muted ?? video.muted;
      icon(mute, muted ? "muted" : "volume");
      attr(mute, "aria-label", muted ? "B\u1EADt ti\u1EBFng" : "T\u1EAFt ti\u1EBFng");
      if (nativeMode)
        for (const node of root.querySelectorAll(".btn-muted")) {
          node.classList.toggle("fa-volume-mute", muted);
          node.classList.toggle("fa-volume-high", !muted);
          attr(node, "aria-label", muted ? "B\u1EADt ti\u1EBFng" : "T\u1EAFt ti\u1EBFng");
        }
      const full = inFullscreen();
      icon(fullscreen, full ? "shrink" : "fullscreen");
      attr(fullscreen, "aria-label", full ? "Thu nh\u1ECF" : "To\xE0n m\xE0n h\xECnh");
      icon(lock, locked ? "lock" : "unlock");
      attr(lock, "aria-label", locked ? "M\u1EDF kh\xF3a m\xE0n h\xECnh" : "Kh\xF3a m\xE0n h\xECnh");
      if (!scrubbing && (chromeVisible && !locked || state.paused)) {
        prop(seek, "max", String(Math.max(1, state.duration)));
        prop(seek, "value", String(state.time));
        paintTime(state.time, state.duration);
      }
      for (const node of rates.children) attr(node, "aria-pressed", Number(node.dataset.rpRate) === state.rate);
      const fk = filmKeyFromContext(context), sp = skipPrefs.get(fk), introMark = fk ? skipPrefs.getIntroMark(fk) : null, userMark = fk ? skipPrefs.getAdMark(fk) : null, outroRemaining = fk ? skipPrefs.getOutroRemaining(fk) : null;
      const introStart = introMark ? introMark.start : 0, introTarget = introMark ? introMark.end : introEnd();
      attr(autoIntroBtn, "aria-pressed", sp.autoSkipIntro);
      prop(autoIntroBtn, "disabled", locked || !fk);
      prop(markIntroStartBtn, "disabled", !state.ready || locked || !fk);
      text2(
        markIntroStartBtn,
        pendingIntroStart !== null ? "\u0110\u1EA7u: " + format(pendingIntroStart) : introMark ? "\u0110\u1EA7u: " + format(introMark.start) : "\u0110\u1EA7u intro"
      );
      prop(markIntroEndBtn, "disabled", !state.ready || locked || !fk);
      text2(markIntroEndBtn, introMark ? "Cu\u1ED1i: " + format(introMark.end) : "Cu\u1ED1i (1:30)");
      prop(clearIntroBtn, "hidden", pendingIntroStart === null && !introMark);
      prop(clearIntroBtn, "disabled", locked);
      attr(autoAdBtn, "aria-pressed", sp.autoSkipAd);
      prop(autoAdBtn, "disabled", locked || !fk);
      attr(autoOutroBtn, "aria-pressed", sp.autoSkipOutro);
      prop(autoOutroBtn, "disabled", locked || !fk);
      prop(markAdBtn, "disabled", !state.ready || locked || !fk);
      text2(
        markAdBtn,
        pendingAdStart !== null ? "K\u1EBFt th\xFAc QC (t\u1EEB " + format(pendingAdStart) + ")" : userMark ? "\u0110\xE1nh d\u1EA5u l\u1EA1i QC (" + format(userMark.start) + "\u2013" + format(userMark.start + userMark.duration) + ")" : "\u0110\xE1nh d\u1EA5u b\u1EAFt \u0111\u1EA7u QC"
      );
      prop(clearMarkBtn, "hidden", pendingAdStart === null && !userMark);
      prop(clearMarkBtn, "disabled", locked);
      prop(markOutroBtn, "disabled", !state.ready || locked || !fk);
      text2(
        markOutroBtn,
        outroRemaining !== null ? "\u0110\u1ED5i m\u1ED1c cu\u1ED1i (c\xF2n " + format(outroRemaining) + ")" : "\u0110\xE1nh d\u1EA5u cu\u1ED1i video"
      );
      prop(clearOutroBtn, "hidden", outroRemaining === null);
      prop(clearOutroBtn, "disabled", locked);
      const hlsBreaks = state.ready && !state.ad ? readPlayerAdBreaks(player) : [];
      const hlsAd = sp.autoSkipAd ? null : hlsBreaks.find((b) => state.time >= b.start - 10 && state.time < b.end - 1) || null;
      const autoHlsAd = sp.autoSkipAd ? hlsBreaks.find((b) => state.time >= b.start - 2 && state.time < b.end) || null : null;
      const markAd = !sp.autoSkipAd && !hlsAd && state.ready && !state.ad && userMark && state.time >= userMark.start - 10 && state.time < userMark.start + userMark.duration ? { ...userMark, end: userMark.start + userMark.duration, source: "mark" } : null;
      const autoMarkAd = !autoHlsAd && sp.autoSkipAd && state.ready && !state.ad && userMark && state.time >= userMark.start && state.time < userMark.start + userMark.duration ? { ...userMark, end: userMark.start + userMark.duration, source: "mark" } : null;
      activeAdTarget = hlsAd || markAd;
      const epKey = (context ? [context.url, context.episodeID, context.lane].join("|") : "") || player.fingerprint?.() || "current";
      const autoAd = autoHlsAd || autoMarkAd;
      if (state.ready && !state.ad && fk && rateKey !== epKey) {
        const rate = skipPrefs.getRate(fk);
        if (rate === null || state.rate === rate || command("rate", rate)) rateKey = epKey;
      }
      if (state.ready && !state.ad && !state.paused && sp.autoSkipAd && autoAd) {
        const adKey = epKey + "|" + autoAd.source + "|" + Math.round(autoAd.start);
        const seekTarget = autoAd.source === "hls" ? autoAd.end + 1 : autoAd.end;
        if (adKey !== lastAutoAdKey && command("seek", Math.min(seekTarget, state.duration - 0.5))) {
          lastAutoAdKey = adKey;
          notify("\u0110\xE3 b\u1ECF qua qu\u1EA3ng c\xE1o (" + autoAd.duration + "s)");
        }
      }
      const remaining = state.duration - state.time;
      const hasNext = !context || context.next !== null;
      if (state.ready && !state.ad && !state.paused && sp.autoSkipOutro && outroRemaining !== null && state.duration >= 600 && state.time >= 30 && remaining >= 0 && remaining <= outroRemaining && !nextPending && context && hasNext && autoOutroKey !== epKey) {
        autoOutroKey = epKey;
        notify("T\u1EF1 \u0111\u1ED9ng b\u1ECF qua cu\u1ED1i video");
        beginNext(contextAction);
      }
      const intro = state.ready && !state.ad && state.duration >= 600 && state.time >= Math.max(0, introStart - 5) && state.time < introTarget - 1, nearEnd = state.ready && remaining <= Math.max(180, outroRemaining ?? 0);
      const videoReady = video?.nodeType === 1 ? video.readyState >= 3 : !(video?.readyState < 2);
      const introInRange = introStart > 0 ? state.time >= introStart : state.time >= 0.5;
      if (intro && !state.paused && sp.autoSkipIntro && videoReady && introInRange && autoIntroKey !== epKey) {
        const target = Math.min(introTarget, state.duration - 0.5);
        if (command("seek", target)) {
          autoIntroKey = epKey;
          notify("\u0110\xE3 b\u1ECF qua gi\u1EDBi thi\u1EC7u");
        }
      }
      const ctxMode = nextPending?.node === contextAction || nextError?.node === contextAction ? "next" : hlsAd ? "ad-hls" : markAd ? "ad-mark" : intro ? "intro" : "next";
      data(contextAction, "rpMode", ctxMode);
      const showCtx = !!(hlsAd || markAd || intro || nearEnd && context && hasNext || nextPending?.node === contextAction || nextError?.node === contextAction);
      prop(contextAction, "hidden", !showCtx);
      data(line, "rpNextStatus", nextPending?.node === next || nextError?.node === next);
      for (const node of [contextAction, next]) {
        data(node, "rpStatus", nextPending?.node === node || nextError?.node === node);
        prop(
          node,
          "disabled",
          !state.ready || locked && node !== contextAction || !context && !(node === contextAction && (intro || hlsAd)) || !!nextPending
        );
        attr(node, "aria-busy", nextPending?.node === node);
        if (nextPending?.node === node) buttonText(node, "\u0110ang chuy\u1EC3n t\u1EADp\u2026");
        else if (nextError?.node === node) buttonText(node, nextError.text);
        else if (node === contextAction) {
          if (ctxMode === "ad-hls")
            content(node, "context:ad-hls", () => {
              node.innerHTML = "B\u1ECF qua qu\u1EA3ng c\xE1o " + playerIcon("forward");
            });
          else if (ctxMode === "ad-mark")
            content(node, "context:ad-mark:" + markAd.duration, () => {
              node.innerHTML = "B\u1ECF qua qu\u1EA3ng c\xE1o (+" + markAd.duration + "s) " + playerIcon("forward");
            });
          else
            content(node, "context:" + intro, () => {
              node.innerHTML = (intro ? "B\u1ECF qua gi\u1EDBi thi\u1EC7u" : "T\u1EADp ti\u1EBFp theo") + " " + playerIcon(intro ? "forward" : "next");
            });
        } else icon(node, "next");
      }
      applyChrome();
      if (options.autoPlay && options.canAutoPlay?.() !== false && context && !autoPlayAttempted && state.ready && video.readyState >= 3 && !doc.hidden) {
        autoPlayAttempted = true;
        if (state.paused && !state.played && !state.ended) command("play");
      }
      audio?.update(state, !!context && options.canRestoreAudio?.() !== false);
    }
    if (win.getComputedStyle(root).position === "static") {
      root.style.position = "relative";
      positioned = true;
    }
    const nativeClick = (event) => {
      if (!nativeMode || !player.state().ready) return;
      const playButton = event.target.closest?.(
        ".jw-btn-play,.jw-icon-playback,.jw-display-icon-display,.item-play,.item-pause"
      );
      const muteButton = event.target.closest?.(".btn-muted,.jw-icon-volume");
      if (!playButton && !muteButton) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!locked) actionClick(playButton ? "play" : "mute", playButton ? play : mute);
    };
    const nativeVolume = (event) => {
      if (!nativeMode || locked || !event.target.closest?.("#volume,.jw-slider-volume")) return;
      win.queueMicrotask(() => {
        if (disposed || locked || !player.state().ready) return;
        const value = player.audio?.() || {};
        audio?.intent(value.muted === true || value.volume === 0);
        update();
      });
    };
    if (nativeMode) {
      center.remove();
      chrome.remove();
      settings.remove();
      surface.remove();
      root.addEventListener("click", nativeClick, true);
      root.addEventListener("click", nativeVolume, true);
      root.addEventListener("pointerup", nativeVolume, true);
    }
    root.append(shell);
    update();
    if (locked) revealLock();
    return {
      shell,
      surface,
      update,
      syncLocked(value) {
        setLocked(!!value, false);
      },
      setContext(value) {
        const key = (c) => c ? [c.url, c.episodeID, c.lane, c.server].join("|") : "";
        const oldKey = key(context);
        context = value;
        if (oldKey && oldKey !== key(value)) {
          nextPending = null;
          nextError = null;
          pendingIntroStart = null;
          pendingAdStart = null;
          lastAutoAdKey = "";
          autoOutroKey = "";
          win.clearTimeout(nextTimer);
          cancelGestures();
          settings.hidden = true;
          if (!inFullscreen()) setLocked(false);
        }
        update();
      },
      requestResult(status) {
        if (status !== "navigating") finishNext(status);
      },
      dispose() {
        if (disposed) return;
        checkpointAudio();
        disposed = true;
        win.clearInterval(loadTimer);
        root.removeEventListener("click", nativeClick, true);
        root.removeEventListener("click", nativeVolume, true);
        root.removeEventListener("pointerup", nativeVolume, true);
        offGestures();
        offPlayer?.();
        nativeObserver.disconnect();
        for (const timer of [
          hideTimer,
          lockTimer,
          tipTimer,
          noticeTimer,
          errorTimer,
          nextErrorTimer,
          nextTimer,
          scrubTimer
        ])
          win.clearTimeout(timer);
        for (const name of mediaEvents) video.removeEventListener(name, changed);
        for (const name of inputEvents) shell.removeEventListener(name, block);
        doc.removeEventListener("fullscreenchange", fsChanged);
        doc.removeEventListener("visibilitychange", changed);
        win.removeEventListener("blur", cancelScrub);
        win.removeEventListener("pointerup", releaseScrub);
        win.removeEventListener("keydown", lockedKey, true);
        win.removeEventListener("keyup", lockedKey, true);
        win.removeEventListener("pagehide", checkpointAudio);
        restoreNative();
        if (positioned) root.style.position = originalPosition;
        shell.remove();
      }
    };
  }

  // shared/player/fullscreen.js
  function fullscreenController(win, { onChange = () => {
  }, retainOnPlayback = false } = {}) {
    const doc = win.document, orientation = win.screen?.orientation;
    let target = null, epoch = 0, attempt = -1, owned = false, inFlight = null, disposed = false, pending = null;
    let recoveryTimer = 0, recheck = false, recoveryAttempts = [];
    const mobile = () => win.matchMedia?.("(pointer: coarse)").matches === true || /Android|iPhone|iPad|iPod/i.test(win.navigator.userAgent);
    const active = () => !disposed && target?.isConnected && doc.fullscreenElement === target && !doc.hidden && mobile();
    const portrait = () => typeof orientation?.type === "string" ? orientation.type.startsWith("portrait") : win.innerHeight > win.innerWidth;
    function clearRecovery() {
      win.clearTimeout(recoveryTimer);
      recoveryTimer = 0;
      recheck = false;
      recoveryAttempts = [];
    }
    function verify() {
      win.clearTimeout(recoveryTimer);
      recoveryTimer = 0;
      if (!active()) return;
      if (!owned) {
        if (attempt !== epoch) lock();
        return;
      }
      if (!portrait()) return;
      if (inFlight) {
        recheck = true;
        return;
      }
      const now = win.Date.now();
      recoveryAttempts = recoveryAttempts.filter((at) => now - at < 5e3);
      if (recoveryAttempts.length >= 3) {
        doc.documentElement.dataset.rpOrientation = "blocked";
        return;
      }
      recoveryAttempts.push(now);
      lock(true);
    }
    function scheduleRecovery() {
      if (!active()) return;
      if (portrait()) verify();
      win.clearTimeout(recoveryTimer);
      recoveryTimer = win.setTimeout(verify, 120);
    }
    function unlock() {
      if (owned) {
        owned = false;
        try {
          orientation?.unlock?.();
        } catch {
        }
      }
    }
    function lock(recovery = false) {
      if (!active() || inFlight || !recovery && (owned || attempt === epoch)) return;
      if (typeof orientation?.lock !== "function") {
        doc.documentElement.dataset.rpOrientation = "unsupported";
        return;
      }
      const job = { epoch, node: target };
      attempt = epoch;
      inFlight = job;
      let request;
      try {
        request = orientation.lock("landscape");
      } catch {
        request = Promise.reject(new Error("orientation rejected"));
      }
      Promise.resolve(request).then(
        () => {
          if (!disposed && job.epoch === epoch && doc.fullscreenElement === job.node) {
            owned = true;
            doc.documentElement.dataset.rpOrientation = "landscape";
          } else
            try {
              orientation.unlock();
            } catch {
            }
        },
        () => {
          if (!disposed && job.epoch === epoch) doc.documentElement.dataset.rpOrientation = "blocked";
        }
      ).finally(() => {
        if (inFlight === job) inFlight = null;
        if (!disposed && job.epoch !== epoch) lock();
        else if (recheck) {
          recheck = false;
          scheduleRecovery();
        }
      });
    }
    const changed = () => {
      if (disposed) return;
      if (target && doc.fullscreenElement !== target) {
        epoch++;
        clearRecovery();
        unlock();
        target = null;
        delete doc.documentElement.dataset.rpOrientation;
      }
      lock();
      scheduleRecovery();
      onChange();
    };
    doc.addEventListener("fullscreenchange", changed);
    const retainPlayback = (node) => {
      if (!owned || !active() || !target.contains(node)) return;
      const session = epoch;
      win.queueMicrotask(() => {
        if (session === epoch && owned && active() && target.contains(node)) lock(true);
      });
    };
    const retain = (event) => {
      if (event.target.tagName === "VIDEO") retainPlayback(event.target);
    };
    if (retainOnPlayback) {
      doc.addEventListener("pause", retain, true);
      doc.addEventListener("play", retain, true);
    }
    orientation?.addEventListener?.("change", scheduleRecovery);
    win.addEventListener("orientationchange", scheduleRecovery);
    win.addEventListener("resize", scheduleRecovery);
    doc.addEventListener("visibilitychange", scheduleRecovery);
    return {
      retainPlayback,
      toggle(node) {
        if (disposed || !node?.isConnected) return Promise.resolve("unavailable");
        if (pending) return pending;
        const exiting = doc.fullscreenElement === node;
        if (!exiting) {
          epoch++;
          clearRecovery();
          unlock();
          target = node;
        }
        let request;
        try {
          request = exiting ? doc.exitFullscreen() : node.requestFullscreen();
        } catch {
          if (!exiting) {
            epoch++;
            target = null;
          }
          return Promise.resolve("error");
        }
        pending = Promise.resolve(request).then(
          () => {
            if (disposed) return "unavailable";
            changed();
            return doc.fullscreenElement === node ? "fullscreen" : "windowed";
          },
          () => {
            if (doc.fullscreenElement !== node) {
              epoch++;
              unlock();
              target = null;
            }
            return "error";
          }
        ).finally(() => pending = null);
        return pending;
      },
      dispose() {
        disposed = true;
        epoch++;
        clearRecovery();
        unlock();
        target = null;
        doc.removeEventListener("fullscreenchange", changed);
        doc.removeEventListener("pause", retain, true);
        doc.removeEventListener("play", retain, true);
        orientation?.removeEventListener?.("change", scheduleRecovery);
        win.removeEventListener("orientationchange", scheduleRecovery);
        win.removeEventListener("resize", scheduleRecovery);
        doc.removeEventListener("visibilitychange", scheduleRecovery);
        delete doc.documentElement.dataset.rpOrientation;
      }
    };
  }

  // shared/player/persistent-media.js
  function mediaPresentationRoot(win, video, root) {
    return video?.ownerDocument === win.document && root?.ownerDocument === win.document && video.isConnected && root.isConnected && root !== video && root.contains(video) ? root : null;
  }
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
  function persistentMediaSession(win, { candidate, onPending = () => {
  }, onIdentity = () => {
  } }) {
    let generation = 0, busy = false, disposed = false;
    const abort = () => Object.assign(new Error("Ngu\u1ED3n ph\xE1t \u0111\xE3 thay \u0111\u1ED5i"), { name: "AbortError" });
    const current2 = (c) => !disposed && candidate()?.api === c.api && c.root.isConnected;
    function snapshot() {
      const c = candidate();
      return c?.kind === "jw" && typeof c.api.load === "function" ? mediaPlaylist(c.api.getPlaylistItem?.()) : null;
    }
    async function load2(c, playlist, { signal, position = 0, paused = true, muted = true, volume = 1 }, epoch) {
      if (signal?.aborted || !current2(c) || epoch !== generation) throw abort();
      const check = () => {
        if (signal?.aborted || !current2(c) || epoch !== generation) throw abort();
        const item = mediaPlaylist(c.api.getPlaylistItem?.()), v2 = c.root.querySelector("video");
        if (item?.file !== playlist.file || !v2 || v2.error || v2.readyState < 2 || !Number.isFinite(v2.duration) || v2.duration <= 0)
          return null;
        return v2;
      };
      c.api.setMute(true);
      c.api.load(playlist);
      if (signal?.aborted || !current2(c) || epoch !== generation) throw abort();
      await Promise.resolve(c.api.play(true));
      const v = await new Promise((resolve, reject) => {
        let timer, deadline;
        const finish = (fn, value) => {
          win.clearInterval(timer);
          win.clearTimeout(deadline);
          signal?.removeEventListener("abort", cancel);
          fn(value);
        };
        const cancel = () => finish(reject, abort());
        const tick = () => {
          try {
            const video = check();
            if (video) finish(resolve, video);
          } catch (error) {
            finish(reject, error);
          }
        };
        signal?.addEventListener("abort", cancel, { once: true });
        timer = win.setInterval(tick, 50);
        deadline = win.setTimeout(() => finish(reject, new Error("Ngu\u1ED3n ph\xE1t ch\u01B0a s\u1EB5n s\xE0ng")), 15e3);
        tick();
      });
      if (signal?.aborted || !current2(c) || epoch !== generation) throw abort();
      c.api.pause(true);
      const safePos = Number.isFinite(position) ? position : 0;
      const target = Math.max(0, Math.min(safePos, v.duration - 0.25));
      c.api.seek(target);
      await new Promise((resolve, reject) => {
        let timer, deadline;
        const finish = (fn, value) => {
          win.clearInterval(timer);
          win.clearTimeout(deadline);
          signal?.removeEventListener("abort", cancel);
          fn(value);
        };
        const cancel = () => finish(reject, abort());
        const tick = () => {
          try {
            const video = check();
            if (video && !video.seeking && Math.abs(c.api.getPosition() - target) < 1) finish(resolve);
          } catch (error) {
            finish(reject, error);
          }
        };
        signal?.addEventListener("abort", cancel, { once: true });
        timer = win.setInterval(tick, 50);
        deadline = win.setTimeout(() => finish(reject, new Error("Ch\u01B0a x\xE1c nh\u1EADn v\u1ECB tr\xED phim")), 5e3);
        tick();
      });
      if (signal?.aborted || !current2(c) || epoch !== generation) throw abort();
      if (paused) c.api.pause(true);
      else await Promise.resolve(c.api.play(true)).catch(() => {
      });
      if (signal?.aborted || !current2(c) || epoch !== generation) throw abort();
      if (typeof c.api.setVolume === "function" && Number.isFinite(volume) && volume >= 0 && volume <= 1)
        c.api.setVolume(volume * 100);
      c.api.setMute(muted);
      return v;
    }
    return {
      snapshot,
      get busy() {
        return busy;
      },
      async replace(value, options = {}) {
        if (busy || disposed) throw new Error("\u0110ang chuy\u1EC3n ngu\u1ED3n");
        if (options.signal?.aborted) throw abort();
        const c = candidate(), playlist = mediaPlaylist(value), previous = snapshot();
        if (!playlist || !previous || !c || c.kind !== "jw" || !mediaPresentationRoot(win, c.video, c.root))
          throw new Error("Ngu\u1ED3n kh\xF4ng h\u1ED7 tr\u1EE3 \u0111\u1ED5i trong phi\xEAn");
        const rawPos = c.api.getPosition();
        const before = {
          position: Number.isFinite(rawPos) ? rawPos : 0,
          paused: c.video.paused,
          muted: c.api.getMute(),
          volume: c.api.getVolume?.() / 100
        }, epoch = ++generation;
        busy = true;
        onPending(true);
        try {
          const video = await load2(c, playlist, options, epoch);
          onIdentity(options.identity);
          return video;
        } catch (error) {
          if (current2(c) && epoch === generation)
            try {
              await load2(c, previous, { ...before, paused: options.signal?.aborted || before.paused }, epoch);
            } catch {
            }
          throw error;
        } finally {
          if (epoch === generation) {
            busy = false;
            onPending(false);
          }
        }
      },
      cancel() {
        generation++;
        busy = false;
        onPending(false);
      },
      dispose() {
        disposed = true;
        generation++;
        busy = false;
      }
    };
  }

  // shared/player/loading.js
  function loadingPanel(win, host, { fixed = false, onRetry = () => {
  } } = {}) {
    playerUIStyle(win.document);
    const node = win.document.createElement("div");
    node.dataset.rpUi = "player-loading";
    node.className = "rp-watch-loading" + (fixed ? " rp-loading-fixed" : "");
    node.setAttribute("role", "status");
    const spinner = win.document.createElement("span");
    spinner.className = "rp-watch-spinner";
    spinner.setAttribute("aria-hidden", "true");
    node.append(spinner);
    const message = win.document.createElement("span");
    message.className = "rp-loading-message";
    message.textContent = "\u0110ang t\u1EA3i phim";
    message.hidden = true;
    node.append(message);
    const stats = win.document.createElement("output");
    stats.className = "rp-loading-stats";
    stats.hidden = true;
    node.append(stats);
    const retry = win.document.createElement("button");
    retry.type = "button";
    retry.className = "rp-loading-retry";
    retry.textContent = "Th\u1EED l\u1EA1i";
    retry.hidden = true;
    retry.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (!disposed) {
        waiting();
        onRetry();
      }
    });
    node.append(retry);
    let timer = 0, disposed = false;
    function waiting() {
      win.clearTimeout(timer);
      spinner.hidden = false;
      message.hidden = true;
      retry.hidden = true;
      node.dataset.rpLoading = "waiting";
      node.setAttribute("aria-label", "\u0110ang t\u1EA3i phim");
      timer = win.setTimeout(() => {
        if (!disposed) {
          node.dataset.rpLoading = "slow";
          message.textContent = "\u0110ang ch\u1EDD tr\xECnh ph\xE1t";
          message.hidden = false;
          retry.hidden = false;
        }
      }, 2e4);
    }
    function fail(text2 = "Ch\u01B0a t\u1EA3i \u0111\u01B0\u1EE3c phim") {
      if (disposed) return;
      win.clearTimeout(timer);
      node.dataset.rpLoading = "error";
      node.setAttribute("aria-label", text2);
      spinner.hidden = true;
      message.textContent = text2;
      message.hidden = false;
      retry.hidden = false;
    }
    host.append(node);
    waiting();
    return {
      node,
      fail,
      update(metrics) {
        stats.hidden = !validLoadMetrics(metrics);
        stats.textContent = loadMetricsText(metrics);
      },
      dispose() {
        disposed = true;
        win.clearTimeout(timer);
        node.remove();
      }
    };
  }

  // shared/engines/players.js
  function mediaVisible(node, win) {
    if (!node?.isConnected) return false;
    for (let n = node; n && n.nodeType === 1; n = n.parentElement) {
      const style = win.getComputedStyle(n);
      if (n.hidden || style.display === "none" || style.visibility === "hidden") return false;
    }
    return true;
  }
  function playerCandidate(win, page = win, { nativeContract = () => false } = {}) {
    const doc = win.document;
    const videos = [...doc.querySelectorAll("video")].filter((v) => mediaVisible(v, win));
    if (videos.length !== 1) return null;
    const video = videos[0], jwRoot = video.closest(".jwplayer");
    if (jwRoot) {
      try {
        const api = typeof page.jwplayer === "function" && page.jwplayer(jwRoot.id);
        const container = api?.getContainer?.();
        if ((container?.wrappedJSObject || container) === (jwRoot.wrappedJSObject || jwRoot) && typeof api.seek === "function" && typeof api.getPosition === "function")
          return { kind: "jw", video, root: jwRoot, api };
      } catch {
      }
      return null;
    }
    const artRoot = video.closest(".art-video-player");
    if (artRoot && video.classList.contains("art-video")) {
      let declaredSource = "";
      try {
        const url2 = new URL(win.location.href).searchParams.get("url");
        if (artRoot.parentElement?.id === "player" && /^https?:\/\//.test(url2 || "")) declaredSource = new URL(url2).href;
      } catch {
      }
      return { kind: "art-native", video, root: artRoot, declaredSource };
    }
    if (video.id === "vid" && video.classList.contains("vid") && doc.querySelector(".guildline") && doc.querySelector(".loading-screen"))
      return { kind: "native-cdn", video, root: video.parentElement };
    const nativeRoot = nativeContract(video);
    if (nativeRoot?.nodeType === 1 && nativeRoot.contains(video)) return { kind: "html5", video, root: nativeRoot };
    return null;
  }
  function playerTracks(candidate) {
    if (candidate?.kind !== "jw") return {};
    const api = candidate.api, groups = {
      quality: ["getQualityLevels", "getCurrentQuality", "setCurrentQuality"],
      audio: ["getAudioTracks", "getCurrentAudioTrack", "setCurrentAudioTrack"],
      captions: ["getCaptionsList", "getCurrentCaptions", "setCurrentCaptions"]
    }, result = {};
    for (const [kind, [list, current2, set]] of Object.entries(groups))
      try {
        if (typeof api[list] !== "function" || typeof api[current2] !== "function" || typeof api[set] !== "function")
          continue;
        const items = api[list]();
        if (!Array.isArray(items) || items.length > 100) continue;
        const selected = api[current2]();
        result[kind] = items.map((item, id) => ({
          id,
          label: String(item.label || item.name || (kind === "captions" && id === 0 ? "T\u1EAFt" : id + 1)).slice(0, 100),
          active: id === selected
        }));
      } catch {
      }
    return result;
  }
  function selectPlayerTrack(candidate, kind, id) {
    const names = { quality: "setCurrentQuality", audio: "setCurrentAudioTrack", captions: "setCurrentCaptions" };
    if (candidate?.kind !== "jw" || !Object.hasOwn(names, kind) || !Number.isInteger(id) || !playerTracks(candidate)[kind]?.some((item) => item.id === id))
      return false;
    try {
      candidate.api[names[kind]](id);
      return true;
    } catch {
      return false;
    }
  }
  function attachPlayer(candidate, { canRestoreAudio = () => true, monitorLoad = true, allowExpansion = true } = {}) {
    const { kind, video, root, api } = candidate;
    const initialSource = playerFingerprint(candidate);
    let audioGeneration = 0;
    const loadMonitor = monitorLoad ? mediaLoadMonitor(candidate, { active: canRestoreAudio, allowExpansion }) : null;
    const audio = () => {
      try {
        const muted = kind === "jw" && typeof api.getMute === "function" ? api.getMute() : video.muted, volume = kind === "jw" && typeof api.getVolume === "function" ? api.getVolume() / 100 : video.volume;
        return { muted: !!muted, volume: finite(volume) && volume >= 0 && volume <= 1 ? volume : 1 };
      } catch {
        return { muted: !!video.muted, volume: finite(video.volume) ? video.volume : 1 };
      }
    };
    const pageWin = video.ownerDocument.defaultView?.wrappedJSObject || video.ownerDocument.defaultView;
    const exposeTo = (fn) => {
      try {
        return typeof exportFunction === "function" ? exportFunction(fn, pageWin) : fn;
      } catch {
        return fn;
      }
    };
    const noop = exposeTo(() => {
    });
    const setMute = (value) => kind === "jw" && typeof api.setMute === "function" ? api.setMute(value) : video.muted = value;
    const setVolume = (value) => kind === "jw" && typeof api.setVolume === "function" ? api.setVolume(value * 100) : video.volume = value;
    function restoreAudio(value) {
      const wanted = audioPreference(value);
      if (!wanted || !canRestoreAudio()) return false;
      const navigator2 = video.ownerDocument.defaultView.navigator;
      if (!wanted.muted && wanted.volume > 0 && typeof navigator2.getAutoplayPolicy === "function") {
        try {
          if (navigator2.getAutoplayPolicy(video) !== "allowed") return false;
        } catch {
        }
      }
      const previous = audio(), generation = ++audioGeneration;
      const rollback = exposeTo(() => {
        if (generation !== audioGeneration || playerFingerprint(candidate) !== initialSource || !video.isConnected || !canRestoreAudio() || !state().ready)
          return;
        try {
          setVolume(previous.volume)?.catch?.(noop);
        } catch {
        }
        try {
          setMute(previous.muted)?.catch?.(noop);
        } catch {
        }
      });
      try {
        setVolume(wanted.volume)?.catch?.(rollback);
        setMute(wanted.muted)?.catch?.(rollback);
        return true;
      } catch {
        rollback();
        return false;
      }
    }
    let adActive = false;
    const handlers = [], subscribers = /* @__PURE__ */ new Set();
    if (kind === "jw")
      for (const [event, value] of [
        ["adRequest", true],
        ["adPlay", true],
        ["adComplete", false],
        ["adSkipped", false],
        ["adError", false]
      ]) {
        const handler = exposeTo(() => {
          adActive = value;
          for (const notify of subscribers) notify();
        });
        api.on?.(event, handler);
        handlers.push([event, handler]);
      }
    const isAd = () => adActive || !!video.closest(".jw-flag-ads,.jw-ad-media") || ["loading", "playing", "paused"].includes(api?.getAdState?.());
    const state = () => {
      try {
        const duration = kind === "jw" ? api.getDuration() : video.duration;
        const time = kind === "jw" ? api.getPosition() : video.currentTime;
        const ad = !!isAd();
        const connected = video.isConnected && playerFingerprint(candidate) === initialSource && mediaVisible(video, video.ownerDocument.defaultView), engineState = kind === "jw" ? api.getState?.() : null, failed = !!video.error || engineState === "error";
        const item = kind === "jw" ? api.getPlaylistItem?.() : null, file = item?.file || item?.sources?.[0]?.file;
        const html5PlayOverlay = kind === "html5" && !!root?.querySelector?.("#play-overlay:not(.hidden)");
        const initializable = connected && !failed && !ad && video.readyState === 0 && (kind === "jw" && ["idle", "paused"].includes(engineState) && typeof file === "string" && /^(?:https?:\/\/|data:application\/vnd\.apple\.mpegurl;base64,)/i.test(file) || html5PlayOverlay);
        const value = {
          kind,
          failed,
          initializable,
          ready: connected && !failed && video.readyState >= 1 && finite(duration) && duration > 0 && finite(time) && !ad,
          ad,
          time: finite(time) ? time : 0,
          duration: finite(duration) ? duration : 0,
          rate: video.playbackRate,
          paused: video.paused,
          ended: video.ended,
          played: video.played.length > 0
        };
        return loadMonitor ? { ...value, load: loadMonitor.snapshot(value) } : value;
      } catch {
        return { kind, ready: false, ad: true, time: 0, duration: 0, rate: 1, paused: true, ended: false, played: false };
      }
    };
    const command = (action, value) => {
      const s = state();
      if (action === "initialize-play-audible") {
        if (!s.initializable) return false;
        if (kind === "jw") {
          api.setMute(false);
          const volume = api.getVolume?.();
          if (!finite(volume) || volume <= 0) api.setVolume?.(100);
          api.play(true)?.catch?.(noop);
          return true;
        }
        video.muted = false;
        if (!finite(video.volume) || video.volume <= 0) video.volume = 1;
        const btn = root?.querySelector?.("#play-btn,#play-overlay");
        if (btn)
          try {
            btn.click();
          } catch {
          }
        video.play?.()?.catch?.(noop);
        return true;
      }
      if (!s.ready || s.ad) return false;
      switch (action) {
        case "seek":
          if (!finite(value)) return false;
          if (kind === "jw") api.seek(clampSeek(value, s.duration));
          else video.currentTime = clampSeek(value, s.duration);
          break;
        case "rate":
          if (!finite(value) || value < 0.25 || value > 4) return false;
          if (kind === "jw" && typeof api.setPlaybackRate === "function") api.setPlaybackRate(value);
          else video.playbackRate = value;
          break;
        case "restore-audio":
          return restoreAudio(value);
        case "mute":
          if (typeof value !== "boolean") return false;
          audioGeneration++;
          setMute(value);
          break;
        case "play-audible": {
          audioGeneration++;
          if (kind === "jw" && typeof api.setMute === "function") api.setMute(false);
          else video.muted = false;
          const volume = kind === "jw" && typeof api.getVolume === "function" ? api.getVolume() / 100 : video.volume;
          if (!finite(volume) || volume <= 0) {
            if (kind === "jw" && typeof api.setVolume === "function") api.setVolume(100);
            else video.volume = 1;
          }
        }
        // Fall through so sound and playback are changed in the same handler.
        case "play":
          if (kind === "jw" && typeof api.play === "function") api.play(true)?.catch?.(noop);
          else video.play()?.catch(() => {
          });
          break;
        case "pause":
          if (kind === "jw" && typeof api.pause === "function") api.pause(true);
          else video.pause();
          break;
        default:
          return false;
      }
      return true;
    };
    return {
      kind,
      video,
      root,
      api,
      state,
      command,
      audio,
      tracks: () => playerTracks(candidate),
      selectTrack: (group, id) => state().ready && selectPlayerTrack(candidate, group, id),
      fingerprint: () => playerFingerprint(candidate),
      subscribe(notify) {
        subscribers.add(notify);
        return () => subscribers.delete(notify);
      },
      dispose() {
        audioGeneration++;
        loadMonitor?.dispose();
        subscribers.clear();
        for (const [event, handler] of handlers) api.off?.(event, handler);
      }
    };
  }
  function playerFingerprint(candidate) {
    try {
      const item = candidate?.kind === "jw" ? candidate.api.getPlaylistItem?.() : null;
      return [
        candidate?.video.currentSrc || candidate?.video.src || "",
        item?.file || item?.sources?.[0]?.file || ""
      ].join("\0");
    } catch {
      return "";
    }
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

  // motchill/lib/custom-player.js
  function createMotchillCustomPlayer(sites2, bridge, hooks) {
    const pageWin = typeof unsafeWindow === "undefined" ? window : unsafeWindow;
    const signedEmbed = window.top !== window && isSignedPlayer(location);
    function showProviderError() {
      const heading = document.querySelector("h1");
      if (document.title !== "403 Forbidden" || heading?.textContent.trim() !== document.title || document.querySelector("video"))
        return;
      Object.assign(document.body.style, {
        background: "#10131a",
        color: "#fff",
        textAlign: "center",
        font: "16px/1.5 system-ui"
      });
      const hint = document.createElement("p");
      hint.textContent = "M\xE1y ch\u1EE7 t\u1EEB ch\u1ED1i t\u1EA3i video. H\xE3y ch\u1ECDn server kh\xE1c ph\xEDa tr\xEAn.";
      heading.after(hint);
    }
    if (signedEmbed) {
      if (document.readyState === "loading")
        document.addEventListener("DOMContentLoaded", showProviderError, { once: true });
      else showProviderError();
    }
    function nativeContract(video) {
      const wrap = video.matches("#video") && video.closest("#player-wrap");
      if (wrap && wrap.querySelector("#controls #fs-btn")) return wrap;
      if (signedEmbed && sites2.findVideo() === video) return video.parentElement;
      const { nativePlayer } = sites2.adapter();
      return nativePlayer && video.closest(nativePlayer.root) || false;
    }
    const enhancementRoot = () => document.querySelector("#rp-player:has(.main-player > #player):has(#video_eps):has(#player_top)");
    const candidate = () => playerCandidate(window, pageWin, { nativeContract });
    let mounted = null, probe = null, probeSource = "", guardStyle = null, guardedVideo = null, guardOff = null, disposed = false, observer = null, rootObserver = null;
    let localFullscreen = null, localRoot = null, persistent = null, changing = false, providerIdentity = null, resumeAlias = null, statusPanel = null, preservePause = false;
    const mobile = () => window.matchMedia?.("(pointer: coarse)").matches === true || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    const persistentProvider = () => window.top !== window && mobile() && !!enhancementRoot() && candidate()?.kind === "jw" && typeof candidate()?.api.load === "function";
    const presentationRoot = (found) => found ? mediaPresentationRoot(window, found.video, enhancementRoot() || found.root || document.body) : null;
    const localPresentation = () => {
      if (window.top === window || !mobile() || bridge.managed) return false;
      if (bridge.parentContext && sites2.adapter(bridge.parentContext.family).shellEmbed?.(new URL(location.href)))
        return false;
      const found = candidate();
      return !!found && !!presentationRoot(found);
    };
    const waiting = /* @__PURE__ */ new Map();
    let storage;
    try {
      storage = window.localStorage;
    } catch {
    }
    const audioPreferences = audioPreferenceStore(storage, "media-userscripts:motchill:audio:v1");
    function guardedFrames() {
      const slots = [
        ...document.querySelectorAll(
          "#player iframe,#videoFrame,#player-wrapper iframe,#embed-player,.player-ratio iframe,.watch-player-viewport iframe,iframe.watch-player-embed,.mc-player-stage>iframe"
        )
      ].filter(
        (frame) => frame.tagName === "IFRAME" && sites2.visible(frame) && !sites2.isPrepared(frame) && sites2.url(frame.getAttribute("src"))
      );
      const providerFrame = sites2.nextProviderState?.()?.frame;
      return [.../* @__PURE__ */ new Set([...sites2.playerFrames(), ...slots, ...providerFrame ? [providerFrame] : []])];
    }
    function prepareFrames() {
      if (disposed || window.top !== window) return;
      const frames = guardedFrames();
      for (const frame of frames) {
        if (waiting.has(frame)) continue;
        const reset = () => {
          const record2 = waiting.get(frame);
          if (!record2) return;
          record2.panel?.dispose();
          record2.panel = null;
          const host = frame.parentElement;
          record2.host = host;
          const selector = sites2.adapter().nativeStartupFrame;
          if (selector && frame.matches(selector) && sites2.playerFrames().includes(frame)) {
            frame.dataset.mcDisplay = "native";
            return;
          }
          frame.dataset.mcDisplay = "loading";
          if (host) {
            if (getComputedStyle(host).position === "static") host.style.position = "relative";
            record2.panel = loadingPanel(window, host, {
              onRetry: () => {
                if (frame.isConnected) {
                  reset();
                  frame.src = frame.src;
                }
              }
            });
            if (!sites2.playerFrames().includes(frame))
              record2.panel.fail("Ngu\u1ED3n ph\xE1t n\xE0y ch\u01B0a \u0111\u01B0\u1EE3c h\u1ED7 tr\u1EE3. H\xE3y ch\u1ECDn server kh\xE1c.");
          }
        };
        const error = () => waiting.get(frame)?.panel?.fail("Ch\u01B0a t\u1EA3i \u0111\u01B0\u1EE3c ngu\u1ED3n phim. H\xE3y th\u1EED l\u1EA1i ho\u1EB7c \u0111\u1ED5i server.");
        const record = { panel: null, host: null, reset, error, src: frame.src };
        waiting.set(frame, record);
        frame.addEventListener("load", reset);
        frame.addEventListener("error", error);
        reset();
      }
      for (const [frame, record] of waiting) {
        if (!frame.isConnected || sites2.isPrepared(frame) || !frames.includes(frame)) {
          record.panel?.dispose();
          frame.removeEventListener("load", record.reset);
          frame.removeEventListener("error", record.error);
          waiting.delete(frame);
        } else if (frame.src !== record.src || frame.parentElement !== record.host) {
          record.src = frame.src;
          record.reset();
        }
      }
    }
    function guard() {
      if (disposed || !document.documentElement) return;
      if (guardStyle) return;
      if (signedEmbed) playerUIStyle(document);
      else guardOff = playerStartupGuard(window);
      const style = document.createElement("style");
      guardStyle = style;
      style.dataset.mcCustomGuard = "1";
      style.textContent = 'iframe[data-mc-display="loading"],html[data-mc-custom-owner] #player iframe:not([data-mc-display="custom"],[data-mc-display="native"]),html[data-mc-custom-owner] #videoFrame:not([data-mc-display="custom"]),html[data-mc-custom-owner] #player-wrapper iframe:not([data-mc-display="custom"]),html[data-mc-custom-owner] #embed-player:not([data-mc-display="custom"]),html[data-mc-custom-owner] .player-ratio iframe:not([data-mc-display="custom"]),html[data-mc-custom-owner] .watch-player-viewport iframe:not([data-mc-display="custom"]),html[data-mc-custom-owner] .mc-player-stage>iframe:not([data-mc-display="custom"]),html[data-mc-custom-owner] .player-frame-stable>iframe:not([data-mc-display="custom"]){opacity:0!important;pointer-events:none!important}html[data-rp-controls-boot] #player-wrap>#controls,html[data-rp-controls-boot] #player-wrap>#play-overlay,html[data-rp-controls-boot] #player-wrap>#spinner,html[data-rp-controls-boot] #player-wrap>#next-overlay,html[data-rp-controls-boot] #player-wrap>#toast,html[data-rp-controls-boot] #rp-player .custom-control,html[data-rp-controls-boot] #rp-player #player_top,html[data-rp-controls-boot] #rp-player>.skip-buttons,html[data-rp-controls-boot] #rp-player #video_eps,html[data-rp-controls-boot] #rp-player #video_pop,html[data-rp-controls-boot] #rp-player #video_mask{display:none!important;pointer-events:none!important}';
      (document.head || document.documentElement).append(style);
      if (window.top === window) {
        document.documentElement.dataset.mcCustomOwner = "1";
        observer = new MutationObserver(prepareFrames);
        observer.observe(document, {
          subtree: true,
          childList: true,
          attributes: true,
          attributeFilter: ["src", "data-mc-role"]
        });
        prepareFrames();
      }
    }
    if (!document.documentElement) {
      rootObserver = new MutationObserver(() => {
        if (document.documentElement) {
          rootObserver.disconnect();
          guard();
        }
      });
      rootObserver.observe(document, { childList: true });
    }
    function detach() {
      mounted?.ui.dispose();
      mounted?.player.dispose?.();
      mounted = null;
      if (probe && !candidate()) {
        probe.dispose();
        probe = null;
        probeSource = "";
      }
    }
    function clearLocalPresentation() {
      detach();
      statusPanel?.dispose();
      statusPanel = null;
      if (localRoot) {
        delete localRoot.dataset.mcLocalFsRoot;
        localRoot = null;
      }
    }
    function probeState(found, video) {
      const fingerprint = found ? playerFingerprint(found) : "";
      if (probe && (!found || probe.video !== found.video || probe.api !== found.api || probeSource !== fingerprint)) {
        probe.dispose();
        probe = null;
      }
      if (found && !probe) {
        probe = attachPlayer(found, {
          canRestoreAudio: () => !changing && bridge.role !== "prepared" && bridge.parentPresented && !sites2.isPrepared(found.video)
        });
        probeSource = fingerprint;
      }
      return found && found.video === video ? probe.state() : null;
    }
    const signedReady = (state) => !!state?.ready && !!bridge.parentContext;
    function localState(video) {
      const found = candidate();
      const state = probeState(found, video);
      const own = !!state;
      const transfer = own && !!enhancementRoot() && found.kind === "jw" && typeof found.api.load === "function";
      const capable = own && (!signedEmbed || signedReady(state));
      const localPres = capable && localPresentation() && !!bridge.parentContext && bridge.parentPresented && bridge.role !== "prepared";
      const provider = providerIdentity || transfer && pageWin.episode && {
        id: String(pageWin.episode.id),
        movieId: String(pageWin.episode.movieId),
        server: pageWin.episode.server,
        season: pageWin.episode.season_number
      };
      return {
        nativeEnhanced: !!own && !!enhancementRoot(),
        customCapable: !!capable,
        localPresentation: localPres,
        playlist: transfer && state?.ready ? mediaPlaylist(found.api.getPlaylistItem?.()) : null,
        provider,
        changing,
        tracks: own ? playerTracks(found) : {},
        adBreaks: own && state?.ready && !state.ad ? readPlayerAdBreaks(found) : [],
        ...state ? { ad: state.ad, initializable: state.initializable === true, load: state.load, ...probe.audio() } : {}
      };
    }
    function commandTrack(video, group, id) {
      const found = candidate(), state = localState(video);
      return !changing && state.customCapable && !state.ad && !video.error && video.readyState >= 1 && found?.video === video && selectPlayerTrack(found, group, id);
    }
    function playAudible(video) {
      const state = localState(video);
      return !changing && state.customCapable && !state.ad && probe?.video === video && probe.command("play-audible");
    }
    function initializePlayAudible(video) {
      const state = localState(video);
      return !changing && state.customCapable && !state.ad && bridge.role !== "prepared" && !sites2.isPrepared(video) && probe?.video === video && probe.command("initialize-play-audible");
    }
    function setMute(video, value) {
      const state = localState(video);
      return !changing && state.customCapable && !state.ad && probe?.video === video && probe.command("mute", value);
    }
    function restoreAudio(video, value) {
      const state = localState(video);
      return !changing && state.customCapable && !state.ad && bridge.role !== "prepared" && !sites2.isPrepared(video) && probe?.video === video && probe.command("restore-audio", value);
    }
    function nativeStartup(video) {
      if (!signedEmbed) return false;
      const ready = video && signedReady(probeState(candidate(), video));
      if (!ready || guardedVideo !== video) {
        clearLocalPresentation();
        guardOff?.();
        guardOff = null;
        guardedVideo = null;
      }
      if (!ready) return true;
      if (!guardOff) {
        guardedVideo = video;
        const controls = video.controls;
        document.documentElement.dataset.rpControlsBoot = "1";
        video.controls = false;
        guardOff = () => {
          delete document.documentElement.dataset.rpControlsBoot;
          if (controls) video.controls = true;
        };
      }
      return false;
    }
    function enhanceLocal(video) {
      guard();
      const found = candidate();
      if (localPresentation() && found?.video === video && bridge.parentContext && bridge.parentPresented && bridge.role !== "prepared") {
        const root = presentationRoot(found);
        if (root) {
          if (localRoot && localRoot !== root) delete localRoot.dataset.mcLocalFsRoot;
          localRoot = root;
          if (root.dataset.mcLocalFsRoot !== "1") root.dataset.mcLocalFsRoot = "1";
          if (!localFullscreen)
            localFullscreen = fullscreenController(window, { onChange: () => mounted?.ui.update() });
          const style = document.querySelector("[data-mc-local-fullscreen]") || document.createElement("style");
          if (!style.isConnected) {
            style.dataset.mcLocalFullscreen = "1";
            style.textContent = '#rp-player:fullscreen{width:100vw!important;height:100vh!important;margin:0!important;background:#000}#rp-player:fullscreen>.main-player,#rp-player:fullscreen>.main-player>#player{width:100%!important;height:100%!important;position:absolute!important;inset:0!important}[data-mc-local-fs-root="1"]:fullscreen{width:100vw!important;height:100vh!important;max-width:none!important;max-height:none!important;margin:0!important;padding:0!important;background:#000!important}[data-mc-local-fs-root="1"]:fullscreen video{width:100%!important;height:100%!important;max-width:100%!important;max-height:100%!important;object-fit:contain!important}[data-mc-local-fs-root="1"].jwplayer:fullscreen .jw-wrapper,[data-mc-local-fs-root="1"].jwplayer:fullscreen .jw-media{width:100%!important;height:100%!important;position:absolute!important;inset:0!important}';
            document.documentElement.append(style);
          }
          update(video, root, bridge.parentContext);
          const state = mounted?.player.state();
          if (state && !state.ready && !state.initializable) {
            if (!statusPanel)
              statusPanel = loadingPanel(window, root, {
                onRetry: () => {
                  const current2 = candidate();
                  if (!current2 || current2.video.closest(".jw-flag-ads,[data-ad]")) return;
                  if (current2.kind === "jw") {
                    const item = mediaPlaylist(current2.api.getPlaylistItem?.());
                    if (item) {
                      current2.api.setMute(false);
                      current2.api.load(item);
                      current2.api.play(true)?.catch?.(() => {
                      });
                    }
                  } else {
                    current2.video.load?.();
                    current2.video.play?.()?.catch?.(() => {
                    });
                  }
                }
              });
            if (state.failed) statusPanel.fail();
            statusPanel.update(state.load);
          } else {
            statusPanel?.dispose();
            statusPanel = null;
          }
          return true;
        }
      }
      clearLocalPresentation();
      return !!enhancementRoot() && found?.video === video;
    }
    function replaceMedia(video, value, signal) {
      const found = candidate(), provider = value?.provider, playlist = mediaPlaylist(value?.playlist);
      const original = providerIdentity || pageWin.episode && { movieId: String(pageWin.episode.movieId), season: pageWin.episode.season_number };
      if (!persistentProvider() || found?.video !== video || !playlist || !provider || !/^[1-9]\d*$/.test(provider.id) || provider.movieId !== original?.movieId || provider.season !== original?.season || !sites2.translationKey(provider.server))
        return Promise.reject(new Error("Kh\xF4ng x\xE1c minh \u0111\u01B0\u1EE3c t\u1EADp m\u1EDBi"));
      if (!resumeAlias) {
        try {
          const descriptor = Object.getOwnPropertyDescriptor(pageWin, "localStorage"), target = pageWin.localStorage;
          if (!descriptor?.configurable || !/^[1-9]\d*$/.test(String(pageWin.episode?.id)))
            throw new Error("Kh\xF4ng th\u1EC3 gi\u1EEF \u0111\u1ECBnh danh ti\u1EBFn \u0111\u1ED9");
          const initial = "PlayerPosition-" + pageWin.episode.id, active = () => providerIdentity ? "PlayerPosition-" + providerIdentity.id : initial;
          const get = (key) => String(key) === initial ? changing ? null : target.getItem(active()) : target.getItem(key);
          const set = (key, text2) => {
            if (String(key) !== initial) target.setItem(key, text2);
            else if (!changing) target.setItem(active(), text2);
          };
          const remove = (key) => {
            if (String(key) !== initial) target.removeItem(key);
            else if (!changing) target.removeItem(active());
          };
          const proxy = new Proxy(target, {
            get(object, key) {
              if (key === "getItem") return get;
              if (key === "setItem") return set;
              if (key === "removeItem") return remove;
              if (key === initial) return get(key);
              const result = Reflect.get(object, key, object);
              return typeof result === "function" ? result.bind(object) : result;
            },
            set(object, key, text2) {
              if (key === initial) {
                set(key, text2);
                return true;
              }
              return Reflect.set(object, key, text2, object);
            },
            deleteProperty(object, key) {
              if (key === initial) {
                remove(key);
                return true;
              }
              return Reflect.deleteProperty(object, key);
            }
          });
          const getter = () => proxy;
          Object.defineProperty(pageWin, "localStorage", { ...descriptor, get: getter });
          resumeAlias = { descriptor, getter };
        } catch (error) {
          return Promise.reject(error);
        }
      }
      const wasPaused = found.video.paused === true;
      preservePause = value.paused === true;
      if (!persistent)
        persistent = persistentMediaSession(window, {
          candidate,
          onPending: (value2) => {
            changing = value2;
          },
          onIdentity: (identity) => {
            providerIdentity = identity;
          }
        });
      const root = enhancementRoot(), panel = loadingPanel(window, root, {});
      return persistent.replace(playlist, {
        signal,
        identity: provider,
        position: value.position,
        paused: value.paused,
        muted: value.muted,
        volume: value.volume
      }).catch((error) => {
        preservePause = wasPaused || signal?.aborted === true;
        throw error;
      }).finally(() => panel.dispose());
    }
    let nativeStyle = null;
    function hideNativeControls() {
      const css = !nativeStyle && sites2.adapter().nativePlayer?.css;
      if (!css) return;
      nativeStyle = document.createElement("style");
      nativeStyle.textContent = css;
      document.head.append(nativeStyle);
    }
    function update(media, root, page) {
      if (disposed) return false;
      hideNativeControls();
      guard();
      prepareFrames();
      const local = !media?.frame && candidate(), remote = media?.frame && media.state?.customCapable === true;
      if (remote && media.state.localPresentation === true) {
        detach();
        media.frame.dataset.mcDisplay = "custom";
        const record = waiting.get(media.frame);
        record?.panel?.dispose();
        if (record) record.panel = null;
        return true;
      }
      if (!root?.isConnected || !media || !(remote || local?.video === media)) {
        detach();
        const record = media?.frame && waiting.get(media.frame);
        if (record && media.frame.dataset.mcDisplay === "custom" && sites2.adapter().nativeStartupFrame) record.reset();
        return false;
      }
      const signature = remote ? [media.session?.token, media.frame.src, media.state.mediaId].join("|") : playerFingerprint(local);
      if (mounted && (mounted.media !== media || mounted.root !== root || mounted.signature !== signature || !mounted.ui.shell.isConnected || local && (mounted.player.api !== local.api || mounted.player.nativeRoot !== local.root)))
        detach();
      if (!mounted) {
        let player;
        if (remote) {
          const current2 = () => media.isConnected && media.state?.customCapable === true && bridge.getFrame(media.frame) === media && signature === [media.session?.token, media.frame.src, media.state.mediaId].join("|");
          const state = () => {
            const value = media.state || {}, ad = value.ad === true, duration = media.duration, time = media.currentTime;
            const ready = current2() && !ad && !value.error && Number.isFinite(duration) && duration > 0 && Number.isFinite(time) && media.readyState >= 1;
            const initializable = current2() && !ad && !value.error && !ready && value.initializable === true;
            return {
              kind: "remote",
              failed: !!value.error,
              initializable,
              ready,
              ad,
              time,
              duration,
              rate: media.playbackRate,
              paused: media.paused,
              ended: media.ended,
              played: value.played === true,
              load: validLoadMetrics(value.load) ? value.load : null
            };
          };
          const command = (action, value) => {
            const currentState = state();
            if (action === "initialize-play-audible")
              return currentState.initializable ? media.command("initialize-play-audible") : false;
            if (!currentState.ready) return false;
            switch (action) {
              case "seek":
                if (!Number.isFinite(value)) return false;
                media.currentTime = Math.max(0, Math.min(value, media.duration - 0.25));
                break;
              case "rate":
                if (!Number.isFinite(value) || value < 0.25 || value > 4) return false;
                media.playbackRate = value;
                break;
              case "mute":
                if (typeof value !== "boolean") return false;
                media.muted = value;
                break;
              case "play":
                media.play();
                break;
              case "play-audible":
                return media.command("play-audible");
              case "restore-audio":
                return media.command("restore-audio", value);
              case "pause":
                media.pause();
                break;
              default:
                return false;
            }
            return true;
          };
          player = {
            root,
            video: media,
            state,
            command,
            audio: () => ({ muted: media.muted, volume: media.volume }),
            bounds: () => root.getBoundingClientRect(),
            fingerprint: () => [media.session?.token, media.frame.src, media.state.mediaId].join("|"),
            adBreaks: () => Array.isArray(media.state?.adBreaks) ? media.state.adBreaks : [],
            tracks: () => media.state?.tracks || {},
            selectTrack(group, id) {
              if (!state().ready || !["quality", "audio", "captions"].includes(group) || !Number.isInteger(id) || !media.state?.tracks?.[group]?.some((item) => item.id === id))
                return false;
              media.command("track-" + group, id);
              return true;
            }
          };
        } else {
          localState(local.video);
          player = attachPlayer(local, {
            monitorLoad: false,
            canRestoreAudio: () => !changing && bridge.role !== "prepared" && bridge.parentPresented && !sites2.isPrepared(local.video)
          });
          player.nativeRoot = local.root;
          player.root = root;
          const mediaState = player.state;
          player.state = () => {
            const value = {
              ...mediaState(),
              load: probe?.video === local.video && probe.api === local.api ? probe.state().load : null
            };
            return changing ? { ...value, ready: false, initializable: false } : value;
          };
        }
        const ui = customPlayerControls(window, player, {
          autoPlay: true,
          nextTimeoutMs: localPresentation() || remote && media.state.nativeEnhanced ? 45e3 : void 0,
          canAutoPlay: () => !changing && !preservePause,
          audioPreferences,
          canRestoreAudio: () => !changing && bridge.role !== "prepared" && bridge.parentPresented && !sites2.isPrepared(media) && media.state?.role !== "prepared",
          introSeconds: () => localPresentation() ? bridge.parentContext?.introSeconds ?? 90 : hooks.introSeconds(),
          onIntro: () => localPresentation() ? bridge.requestIntro() : hooks.onIntro(),
          onNext: () => localPresentation() ? bridge.requestNext() : Promise.resolve(hooks.onNext()).then(
            (ok) => ok === true || ok === "navigating" ? "navigating" : ok === "error" ? "error" : "missing"
          ),
          isFullscreen: () => localPresentation() ? document.fullscreenElement === root : hooks.isFullscreen(),
          onFullscreen: () => localPresentation() ? localFullscreen.toggle(root) : hooks.onFullscreen()
        });
        mounted = { media, root, signature, player, ui };
      }
      mounted.ui.setContext({
        url: page.url,
        film: page.film,
        slug: page.slug,
        episodeID: page.episodeKey,
        lane: page.language,
        server: localPresentation() ? page.server : hooks.serverKey(),
        next: page.next
      });
      if (remote) {
        const record = waiting.get(media.frame), currentState = mounted.player.state(), ready = (currentState.ready || currentState.initializable) && !mounted.ui.shell.hidden;
        if (ready) {
          media.frame.dataset.mcDisplay = "custom";
          record?.panel?.dispose();
          if (record) record.panel = null;
        } else {
          if (media.frame.dataset.mcDisplay === "custom") record?.reset();
          if (currentState.failed) record?.panel?.fail();
          record?.panel?.update(currentState.load);
        }
      }
      return true;
    }
    return {
      guard,
      nativeStartup,
      enhanceLocal,
      clearLocal: clearLocalPresentation,
      localPresentation,
      replaceMedia,
      get nativeRoot() {
        return enhancementRoot();
      },
      localState,
      commandTrack,
      playAudible,
      initializePlayAudible,
      setMute,
      restoreAudio,
      update,
      get active() {
        return !!mounted;
      },
      refresh() {
        mounted?.ui.update();
      },
      dispose() {
        disposed = true;
        clearLocalPresentation();
        persistent?.dispose();
        localFullscreen?.dispose();
        probe?.dispose();
        probe = null;
        observer?.disconnect();
        rootObserver?.disconnect();
        for (const [frame, record] of waiting) {
          record.panel?.dispose();
          frame.removeEventListener("load", record.reset);
          frame.removeEventListener("error", record.error);
        }
        waiting.clear();
        guardOff?.();
        guardStyle?.remove();
        document.querySelector("[data-mc-local-fullscreen]")?.remove();
        delete document.documentElement.dataset.mcCustomOwner;
      }
    };
  }

  // motchill/lib/episode-machine.js
  function createMotchillEpisodeMachine(hooks, options = {}) {
    const timeoutMs = options.timeoutMs ?? 2e4;
    const noticeMs = options.noticeMs ?? 8e3;
    const now = options.now || Date.now;
    let generation = 0;
    let context = "";
    let next = null;
    let nextKey = "";
    let prepared = null;
    let warming = null;
    let switching = null;
    let attemptedAuto = false;
    let attemptedEnd = false;
    let warmAttempted = false;
    let controller = new AbortController();
    let state = { phase: "idle", message: "", reason: "" };
    const disposed = /* @__PURE__ */ new WeakSet();
    const abortError = () => Object.assign(new Error("T\xE1c v\u1EE5 \u0111\xE3 \u0111\u01B0\u1EE3c thay th\u1EBF"), { name: "AbortError" });
    const report = (phase, message = "", reason = "") => {
      state = { phase, message, reason };
      hooks.onState?.(state);
    };
    function discard(candidate) {
      if (!candidate || typeof candidate !== "object" || disposed.has(candidate)) return;
      disposed.add(candidate);
      try {
        hooks.discard?.(candidate);
      } catch (_) {
      }
    }
    async function limited(work, parentSignal, cleanup, limitMs = timeoutMs) {
      const operation = new AbortController();
      let deadline;
      let stop;
      let result;
      const interrupted = new Promise((_, reject) => {
        stop = () => {
          operation.abort();
          reject(abortError());
        };
        parentSignal.addEventListener("abort", stop, { once: true });
        deadline = setTimeout(() => {
          operation.abort();
          reject(Object.assign(new Error("Ngu\u1ED3n ph\xE1t ch\u01B0a s\u1EB5n s\xE0ng"), { name: "TimeoutError" }));
        }, limitMs);
        if (parentSignal.aborted) stop();
      });
      const task = Promise.resolve().then(() => {
        if (operation.signal.aborted) throw abortError();
        return work(operation.signal);
      }).then((value) => {
        if (operation.signal.aborted) {
          cleanup?.(value);
          throw abortError();
        }
        result = value;
        return value;
      });
      try {
        return await Promise.race([task, interrupted]);
      } finally {
        clearTimeout(deadline);
        parentSignal.removeEventListener("abort", stop);
        if (parentSignal.aborted && result) cleanup?.(result);
      }
    }
    function reset(key, target) {
      const explicitResume = ["server", "translation"].includes(target?.intent);
      const targetKey = target ? JSON.stringify([
        target.url || "",
        target.server || "",
        target.serverKey || "",
        target.language || "",
        target.episodeKey || "",
        explicitResume,
        explicitResume ? target.resume?.position : null,
        explicitResume ? target.resume?.duration : null,
        !!target.historySelection
      ]) : "";
      if (context === key && nextKey === targetKey) return;
      generation++;
      controller.abort();
      controller = new AbortController();
      discard(prepared);
      context = key;
      next = target || null;
      nextKey = targetKey;
      prepared = null;
      warming = null;
      switching = null;
      attemptedAuto = false;
      attemptedEnd = false;
      warmAttempted = false;
      report("idle");
    }
    function usable(candidate) {
      return candidate && (!candidate.expiresAt || candidate.expiresAt > now() + 3e4);
    }
    function warmup() {
      if (!next) return Promise.resolve(null);
      if (usable(prepared)) return Promise.resolve(prepared);
      if (warming) return warming;
      discard(prepared);
      prepared = null;
      const epoch = generation;
      const target = next;
      const signal = controller.signal;
      warmAttempted = true;
      if (!switching) report("preparing", "\u0110ang chu\u1EA9n b\u1ECB t\u1EADp ti\u1EBFp theo\u2026");
      const task = limited((s) => hooks.prepare(target, { signal: s, fresh: false }), signal, discard).then((candidate) => {
        if (epoch !== generation || signal.aborted) {
          discard(candidate);
          return null;
        }
        prepared = candidate;
        if (!switching) report("ready", "T\u1EADp ti\u1EBFp theo \u0111\xE3 \u0111\u01B0\u1EE3c chu\u1EA9n b\u1ECB");
        return candidate;
      }).catch((error) => {
        if (epoch === generation && error.name !== "AbortError" && !switching) report("idle");
        return null;
      }).finally(() => {
        if (epoch === generation) warming = null;
      });
      warming = task;
      return task;
    }
    function go(reason = "manual") {
      if (!next) return Promise.resolve(false);
      if (switching) return switching;
      const epoch = generation;
      const target = next;
      const signal = controller.signal;
      if (prepared && !usable(prepared)) {
        discard(prepared);
        prepared = null;
      }
      report("switching", "\u0110ang chuy\u1EC3n t\u1EADp\u2026", reason);
      const notice = setTimeout(() => {
        if (epoch === generation && switching) report("switching", "\u0110ang t\u1EA3i t\u1EADp m\u1EDBi, vui l\xF2ng ch\u1EDD\u2026", reason);
      }, noticeMs);
      const task = (async () => {
        let candidate = null, lastCandidate = null;
        try {
          candidate = usable(prepared) ? prepared : warming ? await warming : null;
          if (candidate) lastCandidate = candidate;
          for (let attempt = 0; attempt < 2; attempt++) {
            if (signal.aborted || epoch !== generation) throw abortError();
            let committing = false;
            try {
              if (!usable(candidate)) {
                discard(candidate);
                candidate = await limited(
                  (s) => hooks.prepare(target, { signal: s, fresh: attempt > 0 }),
                  signal,
                  discard
                );
              }
              lastCandidate = candidate;
              const result = await limited((s) => hooks.activate(candidate, target, { signal: s }), signal);
              if (signal.aborted || epoch !== generation) throw abortError();
              const deferred = options.activateInCommit === true && result?.deferred === "persistent";
              if (!deferred && (!result?.playing || result?.startedAt !== 0))
                throw new Error("T\u1EADp m\u1EDBi ch\u01B0a x\xE1c nh\u1EADn ph\xE1t t\u1EEB \u0111\u1EA7u");
              committing = true;
              const committed = await limited(
                (s) => hooks.commit?.(candidate, target, result, {
                  signal: s,
                  isCurrent: () => epoch === generation && !s.aborted
                }),
                signal,
                void 0,
                options.commitTimeoutMs ?? timeoutMs
              );
              if (deferred && committed?.confirmed !== true) throw new Error("Ch\u01B0a x\xE1c nh\u1EADn ngu\u1ED3n trong phi\xEAn ph\xE1t");
              if (signal.aborted || epoch !== generation) throw abortError();
              prepared = null;
              report("playing", "\u0110\xE3 chuy\u1EC3n t\u1EADp", reason);
              return true;
            } catch (error) {
              if (signal.aborted || error.name === "AbortError") throw error;
              discard(candidate);
              candidate = null;
              prepared = null;
              if (committing) throw error;
              if (attempt) throw error;
              report("refreshing", "\u0110ang l\u1EA5y l\u1EA1i ngu\u1ED3n ph\xE1t m\u1EDBi\u2026", reason);
            }
          }
        } catch (error) {
          if (epoch === generation && error.name !== "AbortError") {
            hooks.rollback?.(candidate || lastCandidate);
            report("error", "Kh\xF4ng chuy\u1EC3n \u0111\u01B0\u1EE3c t\u1EADp. Th\u1EED l\u1EA1i ho\u1EB7c quay v\u1EC1 t\u1EADp hi\u1EC7n t\u1EA1i.", reason);
          }
          discard(candidate);
          return false;
        } finally {
          clearTimeout(notice);
          if (epoch === generation) switching = null;
        }
      })();
      switching = task;
      return task;
    }
    function tick(media, key, target, tickOptions = {}) {
      reset(key, target);
      if (!next || !media || media.ad || media.prepared || switching || state.phase === "playing") return;
      const duration = Number(media.duration);
      const time = Number(media.currentTime);
      const remaining = duration - time;
      const valid = Number.isFinite(duration) && duration >= 600 && Number.isFinite(time) && time > 0 && remaining >= 0;
      const autoThreshold = Number.isFinite(tickOptions.autoNextRemaining) ? tickOptions.autoNextRemaining : null;
      const warmThreshold = Math.max(240, autoThreshold + 120);
      if (valid && remaining <= warmThreshold && !warmAttempted && state.phase !== "error") warmup();
      if (media.ended && !attemptedEnd) {
        attemptedEnd = true;
        go("ended");
      } else if (autoThreshold !== null && tickOptions.autoNextEnabled !== false && valid && !media.paused && remaining <= autoThreshold && time >= 30 && !attemptedAuto && state.phase !== "error") {
        attemptedAuto = true;
        go("auto");
      }
    }
    return {
      reset,
      warmup,
      go,
      tick,
      cancel: () => reset("", null),
      get state() {
        return state;
      },
      get busy() {
        return !!switching;
      },
      get prepared() {
        return prepared;
      }
    };
  }

  // motchill/lib/episode-switch/support.js
  var REFRESH_INTERVAL = 100;
  function waitFor(check, signal) {
    return new Promise((resolve, reject) => {
      let timer = null, settled = false;
      const finish = (settle, value) => {
        if (settled) return;
        settled = true;
        clearInterval(timer);
        signal?.removeEventListener("abort", abort);
        settle(value);
      };
      const abort = () => finish(reject, Object.assign(new Error("\u0110\xE3 h\u1EE7y t\u1EA3i t\u1EADp"), { name: "AbortError" }));
      const tick = () => {
        if (settled) return;
        if (signal?.aborted) return abort();
        try {
          const value = check();
          if (value) finish(resolve, value);
        } catch (error) {
          finish(reject, error);
        }
      };
      signal?.addEventListener("abort", abort, { once: true });
      timer = setInterval(tick, REFRESH_INTERVAL);
      tick();
    });
  }
  var continuesEpisode = (target) => ["server", "translation"].includes(target.intent);
  function resumePosition(target, duration) {
    const { resume } = target;
    if (!continuesEpisode(target) || !(resume?.position > 0) || !Number.isFinite(resume.duration)) return 0;
    if (Math.abs(duration - resume.duration) > Math.max(30, duration * 0.03)) return 0;
    return Math.min(resume.position, Math.max(0, duration - 1));
  }
  var pressed = /* @__PURE__ */ new WeakMap();
  var PRESS_INTERVAL = 2e3;
  function pressPlay(adapter, doc) {
    const button = adapter.playButton && doc?.querySelector(adapter.playButton);
    if (!button || Date.now() - (pressed.get(button) || 0) < PRESS_INTERVAL) return;
    pressed.set(button, Date.now());
    button.click();
  }
  var MAX_PAGE_SIZE = 25e5;
  async function readEpisodeSource({ sites: sites2, players }, request, isPlayable) {
    const { url: url2, episode, preferredServer, fresh, signal } = request;
    if (!sites2.fetch) return null;
    try {
      const response = await sites2.fetch(url2.href, { credentials: "same-origin", signal });
      const html = response.ok ? await response.text() : "";
      if (!html || html.length > MAX_PAGE_SIZE) return null;
      const doc = new DOMParser().parseFromString(html, "text/html");
      const page = sites2.read(doc, url2.href);
      if (!page || !sites2.sameEpisode(episode, page)) return null;
      const choices = players.serverChoices(doc, page.family);
      let server = preferredServer ? choices.find((choice) => choice.key === preferredServer) : choices.find((choice) => choice.selected) || choices[0];
      if (server && !server.source) server = choices.find(isPlayable) || server;
      if (fresh) server = choices.find((choice) => isPlayable(choice) && choice.key !== server?.key) || server;
      return server && isPlayable(server) ? { doc, page, server } : null;
    } catch (error) {
      if (error?.name === "AbortError") throw error;
      return null;
    }
  }
  function commitInPlace(player, { doc, page, server }, target) {
    player.players.serverChoices(doc, page.family).find((choice) => choice.key === server.key)?.node.classList.add("btn-success");
    player.switchedInPlace = true;
    player.adoptEpisode({ page: { ...page, url: target.url }, server: server.key, sourceDoc: doc });
  }

  // motchill/lib/episode-switch/jw-playlist.js
  var ERROR_GRACE = 1e3;
  var isPlaylist = ({ kind, source = "" }) => /^https:\/\//i.test(source) && (kind === "m3u8" || /\.m3u8(?:[?#]|$)/i.test(source));
  var quietly = (action, fallback) => {
    try {
      action();
    } catch (_) {
      fallback?.();
    }
  };
  function pagePlayer(media) {
    const id = media?.closest?.(".jwplayer")?.id;
    const page = typeof unsafeWindow === "undefined" ? window : unsafeWindow;
    try {
      const api = id && typeof page.jwplayer === "function" ? page.jwplayer(id) : null;
      return typeof api?.load === "function" ? api : null;
    } catch (_) {
      return null;
    }
  }
  async function prepareJwPlaylist(player, request) {
    const jw = !player.currentFrame && !player.media?.frame && pagePlayer(player.media);
    const source = jw && await readEpisodeSource(player, request, isPlaylist);
    if (!source) return null;
    const { target } = request;
    const { source: file, subtitle } = source.server;
    const validate = () => {
      if (!player.shell?.isConnected || !player.media?.isConnected) throw new Error("Khung ph\xE1t tr\u1EF1c ti\u1EBFp \u0111\xE3 thay \u0111\u1ED5i");
    };
    return {
      replacesSource: true,
      validate,
      async activate(signal, before) {
        const { media } = player;
        const sourceOf = () => media.currentSrc || media.src || "";
        const previous = sourceOf();
        const startedAt = Date.now();
        const tracks = subtitle && [{ file: subtitle, label: "Ti\u1EBFng Vi\u1EC7t", kind: "captions", default: true }];
        quietly(() => jw.off("error"));
        jw.load([tracks ? { file, tracks } : { file }]);
        quietly(() => {
          jw.setMute?.(true);
          jw.play?.(true)?.catch?.(() => {
          });
        });
        await waitFor(() => {
          validate();
          if (Date.now() - startedAt > ERROR_GRACE && jw.getState?.() === "error")
            throw new Error("Server c\u1EE7a t\u1EADp m\u1EDBi b\u1ECB l\u1ED7i");
          const replaced = !previous || sourceOf() && sourceOf() !== previous || media.currentTime < 5;
          const ready = media.readyState >= 2 && Number.isFinite(media.duration) && media.duration > 0;
          return replaced && ready && jw.getPlaylistItem?.()?.file === file;
        }, signal);
        const position = resumePosition(target, media.duration);
        quietly(
          () => jw.seek?.(position),
          () => media.currentTime = position
        );
        quietly(
          () => jw.setMute?.(before.muted),
          () => media.muted = before.muted
        );
        if (continuesEpisode(target) && before.paused)
          quietly(
            () => jw.pause?.(true),
            () => media.pause()
          );
        else
          quietly(
            () => jw.play?.(true)?.catch?.(() => {
            }),
            () => media.play()?.catch?.(() => {
            })
          );
        return { playing: true, startedAt: 0, resumedTo: position };
      },
      commit: () => commitInPlace(player, source, target)
    };
  }

  // motchill/lib/episode-switch/managed-page.js
  function createHiddenFrame(src) {
    const frame = document.createElement("iframe");
    Object.assign(frame.dataset, { mcManaged: "episode", mcRole: "prepared", mcStartZero: "1" });
    frame.className = "mc-prepared";
    frame.title = "Chu\u1EA9n b\u1ECB t\u1EADp ti\u1EBFp theo";
    frame.allow = "autoplay; fullscreen; picture-in-picture";
    frame.allowFullscreen = true;
    frame.src = src;
    return frame;
  }
  function resolveShellEmbed(player, request, doc) {
    const { sites: sites2, players, page: current2, media } = player;
    const { episode, preferredServer, target } = request;
    const adapter = sites2.adapter();
    const page = sites2.read(doc, doc.URL);
    if (!page || page.family !== current2.family || !sites2.sameEpisode(episode, page) || !page.language || page.language !== current2.language || current2.next?.url !== target.url)
      throw new Error("Kh\xF4ng x\xE1c nh\u1EADn \u0111\u01B0\u1EE3c t\u1EADp v\xE0 b\u1EA3n d\u1ECBch");
    const matches = players.serverChoices(doc, page.family).filter((item) => item.key === preferredServer);
    const choice = matches[0];
    if (!preferredServer || player.selectedServer !== preferredServer || matches.length !== 1 || !adapter.shellEmbed(sites2.url(choice.source)) || choice.source === media.frame.src)
      throw new Error("Kh\xF4ng x\xE1c nh\u1EADn \u0111\u01B0\u1EE3c server c\u1EE7a t\u1EADp m\u1EDBi");
    const controls = doc.cloneNode(true);
    for (const item of players.serverChoices(controls, page.family)) {
      adapter.markServer(item.node, item.key === preferredServer);
    }
    return { page, controls, server: { source: choice.source, kind: choice.kind, switchedFrom: null } };
  }
  async function prepareManagedPage(player, request) {
    const { sites: sites2, bridge, players } = player;
    if (sites2.adapter().needsPageLoad) return null;
    const { target, url: url2, episode, preferredServer, signal } = request;
    let frame = createHiddenFrame(url2.href);
    const shellEmbed = sites2.adapter().shellEmbed;
    const original = player.media;
    const direct = shellEmbed?.(sites2.url(original?.frame?.src)) && !continuesEpisode(target) && target.url === player.page.next?.url;
    let controls = null;
    player.stage.append(frame);
    let committed = false, remote = null, page = null, server = null;
    const childDocument = () => {
      try {
        return frame.contentDocument;
      } catch (_) {
        return null;
      }
    };
    const isPreferredServer = (doc, media) => !preferredServer || !doc || players.chosenServer(doc, sites2.detect(doc, target.url), media)?.key === preferredServer;
    const provesServer = (media) => !server?.source || players.sourceProven(server, media);
    function applyServer(doc, state) {
      if (!doc || doc.readyState === "loading") return;
      const choices = players.serverChoices(doc, sites2.detect(doc, target.url));
      if (!choices.length) return;
      const choice = choices.find(({ key }) => key === preferredServer);
      if (!choice) throw new Error("T\u1EADp m\u1EDBi ch\u01B0a c\xF3 server \u0111ang ch\u1ECDn");
      const { source = "", kind = "", selected, node } = choice;
      if (selected) {
        server = { source, kind, switchedFrom: null };
        return;
      }
      if (!state?.mediaId && !source) return;
      server = { source, kind, switchedFrom: state?.mediaId || "" };
      node.click();
    }
    const stillOldServer = (state) => server && server.switchedFrom !== null && !server.source && (!server.switchedFrom || state?.mediaId === server.switchedFrom);
    function resolveEmbed() {
      const doc = childDocument();
      if (!doc || doc.readyState === "loading" || doc.URL === "about:blank") return false;
      ({ page, controls, server } = resolveShellEmbed(player, request, doc));
      return true;
    }
    function readyEpisode() {
      bridge.poll();
      const candidate = bridge.getFrame(frame);
      const state = candidate?.state;
      const doc = childDocument();
      if (!candidate) pressPlay(sites2.adapter(), doc);
      if (preferredServer && !server) applyServer(doc, state);
      if (preferredServer && !server) return false;
      if (!provesServer(candidate) || stillOldServer(state)) return false;
      if (state?.error) throw new Error("Ngu\u1ED3n ph\xE1t b\u1ECB l\u1ED7i");
      if (!state?.managed || !state.duration || state.readyState < 2 || state.ad) return false;
      if (direct) {
        if (state.role !== "prepared" || !state.mediaId || !state.customCapable || frame.src !== server.source)
          return false;
      } else {
        if (!state.page) return false;
        if (!sites2.sameEpisode(episode, state.page)) throw new Error("Ngu\u1ED3n chu\u1EA9n b\u1ECB kh\xF4ng kh\u1EDBp phim/t\u1EADp/b\u1EA3n d\u1ECBch");
        if (!isPreferredServer(doc, candidate)) return false;
        page = state.page;
      }
      remote = candidate;
      remote.muted = true;
      remote.pause();
      return true;
    }
    function validate() {
      if (direct && (player.media !== original || player.selectedServer !== preferredServer || player.page?.next?.url !== target.url))
        throw new Error("Ngu\u1ED3n \u0111ang ph\xE1t \u0111\xE3 thay \u0111\u1ED5i");
      const current2 = frame.isConnected && bridge.getFrame(frame);
      const state = current2?.state;
      if (!current2 || current2 !== remote || !state?.managed || (direct ? frame.src !== server.source : !state.page || !sites2.sameEpisode(page, state.page)))
        throw new Error("Ngu\u1ED3n chu\u1EA9n b\u1ECB \u0111\xE3 \u0111\u1ED5i phim/t\u1EADp ho\u1EB7c k\u1EBFt n\u1ED1i");
      if (state.error || state.ad) throw new Error("Ngu\u1ED3n chu\u1EA9n b\u1ECB \u0111\xE3 l\u1ED7i ho\u1EB7c \u0111\u1ED5i sang qu\u1EA3ng c\xE1o");
      if (!provesServer(current2)) throw new Error("Ngu\u1ED3n chu\u1EA9n b\u1ECB kh\xF4ng c\xF2n \u0111\xFAng server \u0111\xE3 ch\u1ECDn");
      if (!isPreferredServer(childDocument(), current2)) throw new Error("Server chu\u1EA9n b\u1ECB \u0111\xE3 thay \u0111\u1ED5i");
      return state;
    }
    try {
      if (direct) {
        await waitFor(resolveEmbed, signal);
        frame.remove();
        frame = createHiddenFrame(server.source);
        frame.dataset.mcManaged = "provider";
        player.stage.append(frame);
      }
      await waitFor(readyEpisode, signal);
    } catch (error) {
      frame.remove();
      throw error;
    }
    return {
      validate,
      async activate(activeSignal) {
        bridge.setRole(frame, "current");
        remote.command("start-zero");
        await waitFor(() => {
          bridge.poll();
          const state = validate();
          return state.startedAtZero && !state.paused && !state.ad;
        }, activeSignal);
        const position = resumePosition(target, remote.duration);
        if (position) {
          remote.currentTime = position;
          await waitFor(() => {
            bridge.poll();
            const state = validate();
            return Math.abs(state.position - position) < 3 && !state.paused;
          }, activeSignal);
        }
        return { playing: true, startedAt: 0, resumedTo: position };
      },
      commit(before) {
        document.dispatchEvent(new Event("mc-before-server-change"));
        before.media?.pause?.();
        committed = true;
        frame.dataset.mcPage = JSON.stringify(page);
        frame.dataset.mcRole = "current";
        frame.classList.remove("mc-prepared");
        bridge.setRole(frame, "current");
        const previous = player.showFrame(frame);
        if (direct && !previous) before.media.frame.remove();
        player.media = remote;
        remote.muted = before.muted;
        if (continuesEpisode(target) && before.paused) remote.pause();
        player.adoptEpisode({
          page: { ...page, url: target.url },
          server: preferredServer,
          sourceDoc: controls || childDocument() || document
        });
        previous?.remove();
      },
      discard() {
        if (committed) return;
        try {
          remote.muted = true;
          remote.pause();
        } catch (_) {
        }
        frame.remove();
      }
    };
  }

  // motchill/lib/episode-switch/player-frame.js
  var START_MARK_LIFETIME = 4e3;
  function keepStartMark(frame) {
    setTimeout(() => {
      delete frame.dataset.mcStartZero;
    }, START_MARK_LIFETIME);
  }
  async function preparePlayerFrame(player, request) {
    const { sites: sites2, bridge } = player;
    const selector = sites2.adapter().embedFrame;
    const frame = !player.currentFrame && player.media?.frame;
    if (!selector || !frame?.matches?.(selector)) return null;
    const isPlayer = ({ kind, source: source2 }) => kind === "embed" && !!source2 && sites2.knownEmbedPage(source2);
    const source = await readEpisodeSource(player, request, isPlayer);
    if (!source) return null;
    const { target } = request;
    return {
      replacesSource: true,
      validate() {
        if (!player.shell?.isConnected || !frame.isConnected) throw new Error("Khung ph\xE1t tr\u1EF1c ti\u1EBFp \u0111\xE3 thay \u0111\u1ED5i");
      },
      async activate(signal, before) {
        const previousMedia = player.media?.state?.mediaId;
        frame.dataset.mcStartZero = "1";
        frame.src = source.server.source;
        const media = await waitFor(() => {
          bridge.poll();
          const remote = bridge.getFrame(frame);
          if (!remote || previousMedia && remote.state.mediaId === previousMedia) return null;
          if (remote.state.error) throw new Error("Server c\u1EE7a t\u1EADp m\u1EDBi b\u1ECB l\u1ED7i");
          if (remote.state.ad) return null;
          if (remote.duration > 0) return remote;
          if (remote.state.initializable) remote.command("initialize-play-audible");
          return null;
        }, signal);
        player.media = media;
        const position = resumePosition(target, media.duration);
        if (position) media.currentTime = position;
        media.muted = before.muted;
        if (continuesEpisode(target) && before.paused) media.pause();
        else media.play();
        return { playing: true, startedAt: 0, resumedTo: position };
      },
      commit() {
        keepStartMark(frame);
        commitInPlace(player, source, target);
      }
    };
  }

  // motchill/lib/episode-switch/site-link.js
  async function prepareSiteLink(player, { target, url: url2, episode }) {
    const { sites: sites2, bridge } = player;
    const { spaEpisodeLinks, episodeLinks: episodeLinks2 } = sites2.adapter();
    if (!spaEpisodeLinks || player.currentFrame || continuesEpisode(target)) return null;
    const link = [...document.querySelectorAll(episodeLinks2)].find(
      (a) => !a.closest(".mh-continue") && sites2.url(a.getAttribute("href"))?.href === url2.href
    );
    if (!link) return null;
    const previous = player.media?.frame?.src || sites2.playerFrames()[0]?.src || "";
    const currentRemote = () => {
      const frame = sites2.playerFrames()[0];
      return frame && bridge.getFrame(frame);
    };
    const resumePlayback = (remote, before) => {
      remote.muted = before.muted;
      if (!before.paused) remote.play()?.catch?.(() => {
      });
    };
    return {
      validate() {
        if (!player.shell?.isConnected || !link.isConnected) throw new Error("Khung ph\xE1t ho\u1EB7c n\xFAt t\u1EADp \u0111\xE3 thay \u0111\u1ED5i");
      },
      async activate(signal, before) {
        const oldFrame = sites2.playerFrames()[0];
        if (oldFrame) oldFrame.dataset.mcStartZero = "1";
        const previousMedia = player.media?.state?.mediaId;
        link.click();
        await waitFor(() => {
          bridge.poll();
          const page = sites2.read();
          if (!page || !sites2.sameEpisode(episode, page)) return false;
          const remote = currentRemote();
          if (previousMedia && remote?.state?.mediaId === previousMedia) return false;
          const replaced = !previous || remote?.frame.src && remote.frame.src !== previous;
          if (!remote) pressPlay(sites2.adapter(), document);
          if (!remote || !replaced || remote.state?.error || remote.state?.ad) return false;
          if (remote.readyState >= 1 && Number.isFinite(remote.duration) && remote.duration > 0) {
            resumePlayback(remote, before);
            return true;
          }
          if (remote.state?.initializable) remote.command("initialize-play-audible");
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
        player.adoptEpisode({ page: sites2.read() || { ...player.page, url: target.url } });
      }
    };
  }

  // motchill/lib/episode-switch/index.js
  var STRATEGIES = [prepareJwPlaylist, preparePlayerFrame, prepareSiteLink, prepareManagedPage];
  function createEpisodeSwitch(player) {
    const { sites: sites2, players } = player;
    let before = null;
    function describe(target, { signal, fresh }) {
      const url2 = sites2.url(target.url);
      if (!url2 || url2.origin !== location.origin || !sites2.route(url2.href))
        throw new Error("Kh\xF4ng c\xF3 \u0111\u01B0\u1EDDng d\u1EABn t\u1EADp h\u1EE3p l\u1EC7 tr\xEAn web n\xE0y");
      if (!player.shell?.isConnected) throw new Error("Khung ph\xE1t \u0111\xE3 thay \u0111\u1ED5i");
      if (fresh) url2.searchParams.set("_mc_refresh", String(Date.now()));
      const { page } = player;
      const changesLanguage = target.language && page.language && target.language !== page.language;
      const doc = player.document;
      const currentServer = () => player.selectedServer || players.chosenServer(doc, sites2.detect(doc, page.url), player.media)?.key || "";
      return {
        target,
        url: url2,
        episode: { ...page, ...target },
        preferredServer: target.serverKey || (changesLanguage ? "" : currentServer()),
        fresh,
        signal
      };
    }
    return {
      async prepare(target, options) {
        const request = describe(target, options);
        for (const prepare of STRATEGIES) {
          const candidate = await prepare(player, request);
          if (candidate) return Object.assign(candidate, { target, committed: false });
        }
        throw new Error("Trang n\xE0y ch\u1EC9 chuy\u1EC3n t\u1EADp \u0111\u01B0\u1EE3c b\u1EB1ng c\xE1ch t\u1EA3i trang m\u1EDBi");
      },
      activate(candidate, _target, { signal }) {
        candidate.validate();
        const { media } = player;
        before || (before = { media, muted: !!media?.muted, paused: media?.paused !== false });
        return candidate.activate(signal, before);
      },
      commit(candidate, _target, _result, { signal, isCurrent }) {
        if (signal.aborted || !isCurrent()) throw Object.assign(new Error("T\xE1c v\u1EE5 \u0111\xE3 thay \u0111\u1ED5i"), { name: "AbortError" });
        candidate.validate();
        candidate.committed = true;
        candidate.commit(before);
        before = null;
      },
      /** @returns true when the page is being left for the target episode. */
      rollback(candidate, keepFullscreen = false) {
        const old = before;
        before = null;
        if (!keepFullscreen && (candidate?.replacesSource || candidate?.committed)) {
          location.assign(candidate.target.url);
          return true;
        }
        if (old?.media) {
          old.media.muted = old.muted;
          if (!old.paused) old.media.play()?.catch(() => {
          });
        }
        return false;
      },
      discard: (candidate) => candidate.discard?.(),
      forget() {
        before = null;
      }
    };
  }

  // motchill/lib/gesture-layer.js
  var DOUBLE_TAP = 300;
  var HOLD_DELAY = 450;
  var svg = (paths, size = 16) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
  var icons = {
    back: svg('<path d="M11 7l-5 5 5 5"/><path d="M17 7l-5 5 5 5"/>'),
    forward: svg('<path d="M7 7l5 5-5 5"/><path d="M13 7l5 5-5 5"/>'),
    next: svg('<path d="M6 6l9 6-9 6z"/><path d="M18 6v12"/>'),
    triangle: '<svg viewBox="0 0 10 12" width="9" height="12" aria-hidden="true"><path d="M0 0L10 6L0 12z" fill="currentColor"/></svg>'
  };
  function createGestureLayer({ tipHost, isLocked, onLockedTap }) {
    let down = null, lastTap = null, timer = null, held = null, originalRate = 1, holdTip = null, tipTimer = null, lockedTapTimer = null;
    function tell(text2, keep = false, options = {}) {
      const host = tipHost();
      if (!host) return;
      let tip = host.querySelector(".mc-player-tip");
      if (!tip) {
        tip = document.createElement("div");
        tip.className = "mc-player-ui mc-player-tip";
        host.append(tip);
      }
      tip.className = "mc-player-ui mc-player-tip " + (options.kind || "");
      tip.style.left = options.left || "50%";
      tip.style.top = options.top || "50%";
      tip.textContent = text2;
      if (options.icon) tip.insertAdjacentHTML(options.before ? "afterbegin" : "beforeend", options.icon);
      tip.hidden = false;
      void tip.offsetWidth;
      tip.classList.add("mc-tip-on");
      clearTimeout(tipTimer);
      if (!keep)
        tipTimer = setTimeout(() => {
          tip.hidden = true;
        }, 700);
      return tip;
    }
    function stopHold() {
      clearTimeout(timer);
      timer = null;
      if (held) {
        held.playbackRate = originalRate;
        held = null;
        if (holdTip?.classList.contains("mc-fast")) holdTip.hidden = true;
        holdTip = null;
      }
    }
    function cancel() {
      down = null;
      stopHold();
    }
    function wire(target, getMedia) {
      if (target.dataset.mcGesturesBound) return;
      target.dataset.mcGesturesBound = "1";
      let blockFollow = false, gestureTarget = null, pressedButton = null;
      const stop = (e) => {
        e.preventDefault();
        e.stopImmediatePropagation();
      };
      for (const event of ["touchstart", "touchend", "mousedown", "mouseup", "click", "dblclick"])
        target.addEventListener(
          event,
          (e) => {
            const button = e.target.closest?.(".mc-player-ui");
            if (button && !blockFollow) {
              if (e.type === "click" && e.detail > 0 && pressedButton !== button) stop(e);
              return;
            }
            if (isLocked() || e.target.closest?.(".mc-gesture-surface") || blockFollow && (e.target === gestureTarget || gestureTarget?.contains?.(e.target)))
              stop(e);
          },
          { capture: true, passive: false }
        );
      const control = (e) => e.target.closest?.(
        "[data-rp-ui],button,a,input,select,textarea,.jw-controlbar,.jw-settings-menu,.jw-plugin,.jw-rightclick,.jw-info-overlay,.jw-shortcuts-tooltip,#controls,[data-plyr],.vjs-control-bar,.art-bottom,.art-controls,.art-progress,.art-control,.art-settings,.art-contextmenus,.mc-player-ui"
      );
      target.addEventListener(
        "pointerdown",
        (e) => {
          const elapsed = lastTap ? Date.now() - lastTap.at : Infinity;
          const repeat = lastTap?.target === target && elapsed >= 0 && elapsed <= DOUBLE_TAP;
          if (e.button > 0 || e.isPrimary === false) return;
          pressedButton = e.target.closest?.(".mc-player-ui");
          if (pressedButton && !repeat) {
            blockFollow = false;
            return;
          }
          if (control(e) && !repeat && !isLocked()) {
            blockFollow = false;
            return;
          }
          gestureTarget = e.target;
          stopHold();
          const video = getMedia();
          if (!video) return;
          blockFollow = !!repeat || isLocked();
          down = {
            pointer: e.pointerId,
            x: e.clientX,
            y: e.clientY,
            at: Date.now(),
            target,
            held: false,
            repeat
          };
          if (blockFollow) stop(e);
          if (repeat) return;
          timer = setTimeout(() => {
            if (!down || video.paused) return;
            down.held = true;
            held = video;
            originalRate = video.playbackRate || 1;
            blockFollow = true;
            video.playbackRate = 2;
            holdTip = tell("2x", true, {
              kind: "mc-fast",
              left: "50%",
              top: "12%",
              icon: '<span class="mc-chevrons">' + icons.triangle.repeat(3) + "</span>"
            });
          }, HOLD_DELAY);
        },
        true
      );
      target.addEventListener(
        "pointerup",
        (e) => {
          if (!down || down.pointer !== e.pointerId || down.target !== target) return;
          const press = down;
          down = null;
          stopHold();
          if (press.held) {
            stop(e);
            lastTap = null;
            return;
          }
          if (press.repeat) {
            clearTimeout(lockedTapTimer);
            const bounds = (e.target.closest?.(".mc-gesture-surface") || target).getBoundingClientRect();
            const fraction = (e.clientX - bounds.left) / bounds.width;
            const side = fraction < 0.4 ? -1 : fraction > 0.6 ? 1 : 0;
            const video = getMedia();
            if (side && video && Number.isFinite(video.duration)) {
              video.currentTime = Math.max(0, Math.min(video.duration - 0.1, video.currentTime + side * 10));
              tell("10s", false, {
                kind: "mc-skip " + (side > 0 ? "mc-forward" : "mc-back"),
                left: side > 0 ? "78%" : "22%",
                top: "40%",
                icon: side > 0 ? icons.forward : icons.back,
                before: side < 0
              });
            }
            stop(e);
          } else {
            if (isLocked()) {
              stop(e);
              clearTimeout(lockedTapTimer);
              lockedTapTimer = setTimeout(onLockedTap, DOUBLE_TAP);
            } else if (e.target.closest?.(".mc-gesture-surface")) getMedia()?.command?.("reveal-controls");
          }
          lastTap = { target, at: Date.now() };
        },
        true
      );
      target.addEventListener(
        "pointercancel",
        () => {
          down = null;
          stopHold();
        },
        true
      );
      target.addEventListener(
        "dblclick",
        (e) => {
          if (!control(e)) stop(e);
        },
        true
      );
      target.addEventListener(
        "contextmenu",
        (e) => {
          if (!control(e)) {
            e.preventDefault();
            e.stopImmediatePropagation();
          }
        },
        true
      );
    }
    for (const event of ["pointerup", "pointercancel"])
      addEventListener(
        event,
        (e) => {
          if (!down || e.pointerId !== down.pointer) return;
          if (event === "pointerup" && down.target.contains(e.target)) return;
          down = null;
          lastTap = null;
          stopHold();
        },
        true
      );
    addEventListener("blur", cancel);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) cancel();
    });
    return { wire, cancel, tell };
  }

  // motchill/lib/history-resume.js
  function lookupMotchillHistoryProgress(target, options = {}) {
    return new Promise((resolve) => {
      const id = crypto.randomUUID();
      let timer, settled = false, claimed = false;
      const cancel = () => finish({ status: "cancelled" });
      const finish = (result) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        options.pending?.delete(cancel);
        document.removeEventListener("mc-history-resume-response", response);
        options.signal?.removeEventListener("abort", cancel);
        resolve(result);
      };
      const received = (value) => {
        if (value === null) return finish({ status: "missing" });
        if (value && Number.isFinite(value.position) && value.position >= 0 && Number.isFinite(value.duration) && value.duration > 0 && value.position < value.duration) {
          finish({ status: "found", value: { position: value.position, duration: value.duration } });
        } else finish({ status: "error" });
      };
      const response = (event) => {
        let result;
        try {
          result = JSON.parse(event.detail);
        } catch (_) {
          return;
        }
        if (result?.id !== id) return;
        if (result.error) finish({ status: "error" });
        else received(result.value);
      };
      document.addEventListener("mc-history-resume-response", response);
      options.pending?.add(cancel);
      options.signal?.addEventListener("abort", cancel, { once: true });
      if (options.signal?.aborted) {
        cancel();
        return;
      }
      timer = setTimeout(() => {
        const present = claimed || document.getElementById("mh-style") || document.readyState === "loading";
        finish({ status: options.lookupProgress || present ? "timeout" : "unavailable" });
      }, options.lookupTimeout ?? 800);
      if (options.lookupProgress) {
        try {
          Promise.resolve(options.lookupProgress(target)).then(received, () => finish({ status: "error" }));
        } catch (_) {
          finish({ status: "error" });
        }
      } else
        claimed = !document.dispatchEvent(
          new CustomEvent("mc-history-resume-request", {
            cancelable: true,
            detail: JSON.stringify({ id, info: target })
          })
        );
    });
  }

  // motchill/lib/outro-options.js
  function outroOptions(preferences, info) {
    const film = info && filmKeyFromContext({ film: info.film, slug: info.slug, url: info.url });
    const remaining = film ? preferences.getOutroRemaining(film) : null;
    if (remaining === null) return {};
    return { autoNextRemaining: remaining, autoNextEnabled: preferences.get(film).autoSkipOutro };
  }

  // motchill/lib/next-provider-navigation.js
  function createMotchillNextProviderNavigation(sites2, bridge, players, fullscreen, hooks = {}) {
    let active = false, shell = null, currentMedia = null, identity = "", override = null, disposed = false, lastURL = "";
    let buttonClasses = null;
    let rollback = null, clicked = null, transferring = false, recovering = null;
    const state = () => sites2.nextProviderState();
    const page = () => sites2.read();
    const skipPreferences = createSkipPreferences(window);
    const key = () => {
      const source = state();
      return [
        location.href,
        source?.frame.src,
        source?.episode.id,
        source && bridge.getFrame(source.frame)?.state.mediaId
      ].join("|");
    };
    const ready = (remote) => remote?.state?.customCapable === true && remote.state.nativeEnhanced === true && remote.readyState >= 2 && remote.duration > 0 && !remote.state.ad && !remote.state.error;
    const current2 = (candidate) => candidate.frame.isConnected && candidate.frame.src === candidate.src && bridge.getFrame(candidate.frame) === candidate.remote && candidate.remote.state.customCapable === true && candidate.remote.state.nativeEnhanced === true && !candidate.remote.state.ad && !candidate.remote.state.error && !!candidate.mediaId && candidate.remote.state.mediaId === candidate.mediaId;
    const wait = (check, signal) => new Promise((resolve, reject) => {
      let timer;
      const finish = (fn, value) => {
        clearInterval(timer);
        signal.removeEventListener("abort", abort);
        fn(value);
      };
      const abort = () => finish(reject, Object.assign(new Error("\u0110\xE3 h\u1EE7y chuy\u1EC3n ngu\u1ED3n"), { name: "AbortError" }));
      const tick = () => {
        if (signal.aborted) return abort();
        try {
          bridge.poll();
          const value = check();
          if (value) finish(resolve, value);
        } catch (error) {
          finish(reject, error);
        }
      };
      signal.addEventListener("abort", abort, { once: true });
      timer = setInterval(tick, 100);
      tick();
    });
    function report(value) {
      if (!clicked?.isConnected) return;
      if (["switching", "refreshing"].includes(value.phase)) {
        clicked.disabled = true;
        clicked.textContent = "\u0110ang chuy\u1EC3n\u2026";
      } else if (value.phase === "error") {
        clicked.disabled = false;
        clicked.textContent = "Ch\u01B0a \u0111\u1ED5i \u0111\u01B0\u1EE3c ngu\u1ED3n \xB7 Th\u1EED l\u1EA1i";
      } else {
        clicked.disabled = false;
        clicked.textContent = clicked.dataset.mcNativeLabel || "";
      }
    }
    const machine = createMotchillEpisodeMachine(
      {
        onState: report,
        async prepare(target, { signal }) {
          const original = state(), sourcePage = page(), route = sites2.route(target.url, "nextjs"), targetURL = sites2.url(target.url);
          if (!original || !sourcePage || !shell?.isConnected || targetURL?.origin !== location.origin || route?.slug !== sourcePage.slug)
            throw new Error("\u0110\u01B0\u1EDDng d\u1EABn t\u1EADp kh\xF4ng h\u1EE3p l\u1EC7");
          const choices = original.data.movie.episodes.filter(
            (ep) => ep && ep.slug === route.episode && ep.type === "m3u8"
          );
          let server = target.server || original.episode.server;
          if (target.serverKey) {
            const choice = players.serverChoices().find((item) => item.key === target.serverKey);
            if (!choice) throw new Error("Kh\xF4ng t\xECm th\u1EA5y server");
            server = choice.label;
          }
          if (target.language && sites2.translationKey(server) !== target.language) {
            const matches2 = [
              ...new Set(
                choices.filter((ep) => sites2.translationKey(ep.server) === target.language).map((ep) => ep.server)
              )
            ];
            if (matches2.length !== 1) throw new Error("H\xE3y ch\u1ECDn \u0111\xFAng server cho b\u1EA3n d\u1ECBch");
            server = matches2[0];
          }
          const matches = choices.filter((ep) => ep.server === server);
          if (matches.length !== 1) throw new Error("Ch\u01B0a c\xF3 t\u1EADp tr\xEAn server \u0111ang ch\u1ECDn");
          const episode = matches[0], src = new URL("/embed/" + episode.id, original.source).href;
          if (!sites2.knownEmbedPage(src)) throw new Error("Ngu\u1ED3n nh\xFAng ch\u01B0a c\u1EA5p quy\u1EC1n");
          if (target.intent === "server" && !target.historySelection && sites2.translationKey(server) !== sourcePage.language) {
            document.dispatchEvent(new Event("mc-before-server-change"));
            const before = key(), media = currentMedia, mediaId = media?.state?.mediaId;
            const stored = await lookupMotchillHistoryProgress(
              {
                ...sourcePage,
                ...target,
                server,
                language: sites2.translationKey(server),
                episodeKey: sites2.episodeKey(route.episode)
              },
              { signal }
            );
            if (signal.aborted || key() !== before || currentMedia !== media || media?.state?.mediaId !== mediaId || state()?.episode.id !== original.episode.id)
              throw new Error("Ngu\u1ED3n \u0111\xE3 \u0111\u1ED5i trong l\xFAc \u0111\u1ECDc l\u1ECBch s\u1EED");
            if (!["found", "missing", "unavailable"].includes(stored.status))
              throw new Error("Ch\u01B0a \u0111\u1ECDc \u0111\u01B0\u1EE3c l\u1ECBch s\u1EED b\u1EA3n d\u1ECBch. H\xE3y th\u1EED l\u1EA1i");
            if (stored.status === "found") target.resume = stored.value;
          }
          const frame = document.createElement("iframe");
          frame.className = original.frame.className + " mc-native-prepared";
          frame.title = "Chu\u1EA9n b\u1ECB ngu\u1ED3n phim";
          frame.dataset.mcManaged = "provider";
          frame.dataset.mcRole = "prepared";
          frame.allow = "autoplay; fullscreen; picture-in-picture; encrypted-media";
          frame.allowFullscreen = true;
          frame.referrerPolicy = original.frame.referrerPolicy || "strict-origin-when-cross-origin";
          frame.src = src;
          shell.append(frame);
          const candidate = { frame, src, episode, target, sourceKey: key(), remote: null, activated: false };
          const abort = () => {
            if (!candidate.activated) frame.remove();
          };
          signal.addEventListener("abort", abort, { once: true });
          try {
            await wait(() => {
              if (key() !== candidate.sourceKey) throw new Error("Trang \u0111\xE3 \u0111\u1ED5i ngu\u1ED3n");
              const remote = bridge.getFrame(frame);
              if (remote?.state?.error) throw new Error("Ngu\u1ED3n t\u1EADp b\u1ECB l\u1ED7i");
              if (!ready(remote) || remote.state.role !== "prepared") return false;
              candidate.remote = remote;
              candidate.mediaId = remote.state.mediaId;
              remote.muted = true;
              remote.pause();
              return true;
            }, signal);
            return candidate;
          } catch (error) {
            frame.remove();
            throw error;
          } finally {
            signal.removeEventListener("abort", abort);
          }
        },
        async activate(candidate, _target, { signal }) {
          if (!current2(candidate) || key() !== candidate.sourceKey) throw new Error("Ngu\u1ED3n chu\u1EA9n b\u1ECB \u0111\xE3 \u0111\u1ED5i");
          const persistent = !!(currentMedia?.state.localPresentation && currentMedia?.state.nativeEnhanced && currentMedia?.state.playlist);
          rollback = {
            media: currentMedia,
            muted: !!currentMedia?.muted,
            paused: !!currentMedia && currentMedia.paused !== false,
            persistent
          };
          if (persistent) return { deferred: "persistent" };
          bridge.setRole(candidate.frame, "current");
          candidate.remote.command("start-zero");
          await wait(() => {
            if (!current2(candidate)) throw new Error("Ngu\u1ED3n kh\xF4ng c\xF2n s\u1EB5n s\xE0ng");
            return candidate.remote.state.startedAtZero && !candidate.remote.paused;
          }, signal);
          const resume = candidate.target.resume;
          if (resume && ["server", "translation"].includes(candidate.target.intent) && Number.isFinite(resume.position) && resume.position >= 0 && Number.isFinite(resume.duration) && Math.abs(resume.duration - candidate.remote.duration) <= Math.max(30, candidate.remote.duration * 0.03)) {
            const position = Math.min(resume.position, candidate.remote.duration - 1);
            candidate.remote.currentTime = position;
            await wait(() => {
              if (!current2(candidate)) throw new Error("Ngu\u1ED3n \u0111\xE3 thay \u0111\u1ED5i");
              return Math.abs(candidate.remote.currentTime - position) < 3;
            }, signal);
          }
          return { playing: true, startedAt: 0 };
        },
        async commit(candidate, target, result, operation) {
          if (operation.signal.aborted || !operation.isCurrent() || !current2(candidate) || key() !== candidate.sourceKey)
            throw new Error("T\xE1c v\u1EE5 kh\xF4ng c\xF2n hi\u1EC7n h\xE0nh");
          const old = state()?.frame;
          if (!old) throw new Error("Khung c\u0169 \u0111\xE3 \u0111\u1ED5i");
          if (result?.deferred === "persistent") {
            const original = currentMedia, previousFile = original?.state.playlist?.file, provider = candidate.remote.state.provider, playlist = candidate.remote.state.playlist;
            if (!original?.state.localPresentation || !original.state.nativeEnhanced || !previousFile || !playlist || !provider || provider.movieId !== original.state.provider?.movieId || provider.season !== original.state.provider?.season || provider.id !== String(candidate.episode.id) || provider.server !== candidate.episode.server)
              throw new Error("Ngu\u1ED3n kh\xF4ng c\xF9ng phim/m\xF9a/server");
            document.dispatchEvent(new Event("mc-before-server-change"));
            transferring = true;
            old.dataset.mcManaged = "provider";
            bridge.setRole(old, "current");
            old.dataset.mcRole = "prepared";
            const resume = target.resume, compatible = resume && ["server", "translation"].includes(target.intent) && Number.isFinite(resume.position) && Number.isFinite(resume.duration) && Math.abs(resume.duration - candidate.remote.duration) <= Math.max(30, candidate.remote.duration * 0.03);
            try {
              await original.replaceMedia(
                {
                  playlist,
                  provider,
                  position: compatible ? resume.position : 0,
                  paused: ["server", "translation"].includes(target.intent) && !!rollback?.paused,
                  muted: rollback?.muted ?? false,
                  volume: Number.isFinite(original.volume) ? original.volume : 1
                },
                operation.signal
              );
              if (operation.signal.aborted || !operation.isCurrent() || old.src !== original.session.src)
                throw Object.assign(new Error("\u0110\xE3 h\u1EE7y chuy\u1EC3n t\u1EADp"), { name: "AbortError" });
              const route = sites2.route(target.url, "nextjs");
              old.dataset.mcProviderSource = old.src;
              old.dataset.mcProviderPath = route.path;
              old.dataset.mcProviderId = String(candidate.episode.id);
              old.dataset.mcProviderFile = playlist.file;
              History.prototype[target.pop ? "replaceState" : "pushState"].call(
                history,
                { ...history.state, mcNativeEpisode: true },
                "",
                target.url
              );
              old.dataset.mcRole = "current";
              old.dataset.mcStartZero = target.historySelection ? "0" : "1";
              currentMedia = original;
              candidate.remote.pause();
              candidate.remote.muted = true;
              candidate.frame.remove();
              candidate.activated = true;
              try {
                sessionStorage.setItem("active-server-" + state().data.movie.slug, candidate.episode.server);
                sessionStorage.setItem("active-server-type", "m3u8");
              } catch {
              }
              const info2 = page();
              document.title = info2.title + " \xB7 " + info2.episode;
              document.dispatchEvent(new CustomEvent("mc-episode-changed", { detail: info2 }));
              syncButtons();
              rollback = null;
              override = null;
              identity = key();
              lastURL = location.href;
              bridge.poll();
              hooks.poll?.(currentMedia, identity);
              return { confirmed: true };
            } catch (error) {
              recovering = { frame: old, remote: original, file: previousFile };
              if (original.state.playlist?.file === previousFile && !original.state.changing) {
                old.dataset.mcRole = "current";
                recovering = null;
              }
              throw error;
            } finally {
              transferring = false;
            }
          }
          document.dispatchEvent(new Event("mc-before-server-change"));
          rollback?.media?.pause();
          bridge.setRole(old, "prepared");
          old.dataset.mcRole = "prepared";
          old.hidden = true;
          old.style.display = "none";
          candidate.frame.classList.remove("mc-native-prepared");
          candidate.frame.dataset.mcRole = "current";
          candidate.frame.dataset.mcStartZero = target.historySelection ? "0" : "1";
          candidate.frame.title = "Tr\xECnh ph\xE1t phim";
          candidate.activated = true;
          bridge.setRole(candidate.frame, "current");
          currentMedia = candidate.remote;
          currentMedia.muted = rollback?.muted ?? false;
          if (["server", "translation"].includes(target.intent) && rollback?.paused) currentMedia.pause();
          History.prototype[target.pop ? "replaceState" : "pushState"].call(
            history,
            { ...history.state, mcNativeEpisode: true },
            "",
            target.url
          );
          if (old.dataset.mcManaged === "provider") old.remove();
          else {
            old.dataset.mcManaged = "provider";
            old.dataset.mcNativeRetired = "1";
          }
          try {
            sessionStorage.setItem("active-server-" + state().data.movie.slug, candidate.episode.server);
            sessionStorage.setItem("active-server-type", "m3u8");
          } catch {
          }
          const info = page();
          document.title = info.title + " \xB7 " + info.episode;
          document.dispatchEvent(new CustomEvent("mc-episode-changed", { detail: info }));
          syncButtons();
          rollback = null;
          override = null;
          identity = key();
          lastURL = location.href;
          bridge.poll();
          hooks.poll?.(currentMedia, identity);
        },
        // A persistent child owns its rollback, including Pause/audio. Parent
        // commands here could unmute or resume an unconfirmed intermediate source.
        rollback() {
          if (rollback?.media && !rollback.persistent) {
            rollback.media.muted = rollback.muted;
            if (!rollback.paused) rollback.media.play()?.catch(() => {
            });
          }
          rollback = null;
        },
        discard(candidate) {
          if (!candidate.activated) {
            try {
              if (candidate.remote) {
                candidate.remote.muted = true;
                candidate.remote.pause();
              }
            } catch {
            }
            candidate.frame.remove();
          }
        }
      },
      { commitTimeoutMs: 45e3, activateInCommit: true }
    );
    const style = document.createElement("style");
    style.dataset.mcNativeNavigation = "1";
    style.textContent = ".mc-native-prepared{position:fixed!important;left:-10000px!important;top:0!important;width:640px!important;height:360px!important;opacity:0!important;pointer-events:none!important}.player-frame-stable:fullscreen{width:100vw!important;height:100vh!important;padding:0!important;background:#000}";
    function syncButtons() {
      const current3 = state(), nodes = sites2.nextProviderButtons();
      if (!current3 || !nodes.length) return;
      const label = (node) => node.dataset.mcNativeLabel || node.textContent.trim();
      if (!buttonClasses) {
        const selected = nodes.find((node) => label(node) === current3.episode.server), other = nodes.filter((node) => label(node) !== current3.episode.server);
        if (selected && other.length && other.every((node) => node.className === other[0].className) && selected.className !== other[0].className)
          buttonClasses = { active: selected.className, idle: other[0].className };
      }
      for (const node of nodes) {
        const selected = label(node) === current3.episode.server;
        node.setAttribute("aria-pressed", String(selected));
        if (buttonClasses) node.className = selected ? buttonClasses.active : buttonClasses.idle;
      }
    }
    function poll() {
      if (transferring) return true;
      if (recovering) {
        const { frame, remote, file } = recovering;
        if (!frame.isConnected || frame.src !== remote.session.src) recovering = null;
        else if (remote.state.playlist?.file === file && !remote.state.changing) {
          frame.dataset.mcRole = "current";
          recovering = null;
        }
      }
      const source = state();
      if (!source) {
        if (active) {
          machine.cancel();
          identity = "";
          active = false;
        }
        return false;
      }
      active = true;
      shell = source.frame.parentElement;
      if (!style.isConnected) (document.head || document.documentElement).append(style);
      const newKey = key();
      const sameEpisode2 = identity && identity.split("|").slice(0, 3).join("|") === newKey.split("|").slice(0, 3).join("|");
      const keepError = !!sameEpisode2 && machine.state.phase === "error";
      if (identity && identity !== newKey && !keepError) {
        machine.cancel();
        override = null;
      }
      if (!keepError) identity = newKey;
      lastURL = location.href;
      syncButtons();
      currentMedia = bridge.getFrame(source.frame) || null;
      if (currentMedia) hooks.poll?.(currentMedia, newKey);
      if (!machine.busy && (!keepError || currentMedia?.ended)) {
        const info = page(), target = override || info?.next;
        machine.tick(
          {
            currentTime: currentMedia?.currentTime,
            duration: currentMedia?.duration,
            paused: currentMedia?.paused !== false,
            ended: currentMedia?.ended,
            ad: currentMedia?.state.ad
          },
          keepError ? identity : newKey,
          target,
          outroOptions(skipPreferences, info)
        );
      }
      return true;
    }
    async function transitionTo(target, reason = "manual") {
      if (!state() || machine.busy) return false;
      override = { ...target, intent: target.intent || reason };
      machine.reset(key(), override);
      const success = await machine.go(reason);
      override = null;
      return success;
    }
    function goNext(reason = "manual") {
      if (!machine.busy) clicked = null;
      const info = page();
      return info?.next ? transitionTo(info.next, reason) : Promise.resolve(false);
    }
    function toggleFullscreen() {
      return shell ? fullscreen.toggle(shell) : Promise.resolve("unavailable");
    }
    document.addEventListener(
      "click",
      (event) => {
        const source = state();
        if (!source || !active) return;
        const button = sites2.nextProviderButtons().find((node) => node === event.target || node.contains(event.target));
        if (button) {
          event.preventDefault();
          event.stopImmediatePropagation();
          const server = button.dataset.mcNativeLabel || button.textContent.trim();
          if (server === source.episode.server || machine.busy) return;
          clicked = button;
          button.dataset.mcNativeLabel = server;
          const historySelection = button.dataset.mcHistoryResume === "1";
          transitionTo(
            {
              ...page(),
              server,
              historySelection,
              resume: historySelection ? null : { position: currentMedia?.currentTime, duration: currentMedia?.duration },
              language: sites2.translationKey(server),
              intent: "server"
            },
            "server"
          );
          return;
        }
        const link = event.target.closest?.("a[href]");
        if (!link || link.closest(".mh-continue") || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0 || link.target === "_blank")
          return;
        const target = sites2.url(link.href), route = target && sites2.route(target.href, "nextjs"), info = page();
        if (target?.origin !== location.origin || route?.slug !== info.slug || route.episode === source.episode.slug)
          return;
        event.preventDefault();
        event.stopImmediatePropagation();
        transitionTo({ url: target.href, server: source.episode.server, language: info.language }, "manual");
      },
      true
    );
    addEventListener(
      "message",
      (event) => {
        if (active && ["NEXT_EPISODE", "CHANGE_EPISODE"].includes(event.data?.type)) {
          event.stopImmediatePropagation();
        }
      },
      true
    );
    addEventListener(
      "popstate",
      (event) => {
        if (!active || !lastURL) return;
        const destination = location.href, before = sites2.route(lastURL, "nextjs"), after = sites2.route(destination, "nextjs");
        if (!before || !after || before.slug !== after.slug) return;
        event.stopImmediatePropagation();
        machine.cancel();
        override = null;
        History.prototype.replaceState.call(history, history.state, "", lastURL);
        const current3 = state();
        if (current3)
          transitionTo(
            {
              url: destination,
              server: current3.episode.server,
              language: sites2.translationKey(current3.episode.server),
              pop: true
            },
            "pop"
          );
      },
      true
    );
    addEventListener("pagehide", (event) => {
      machine.cancel();
      if (!event.persisted) {
        disposed = true;
        style.remove();
      }
    });
    return {
      poll,
      goNext,
      transitionTo,
      toggleFullscreen,
      machine,
      get active() {
        return active && !disposed;
      },
      get shell() {
        return shell;
      },
      get media() {
        return currentMedia;
      }
    };
  }

  // motchill/lib/outer-controls.js
  function syncOuterControls({ sites: sites2, players }, doc, page, { keepHandlers }) {
    const childFamily = sites2.detect(doc, page.url);
    const source = players.serverContainer(doc, childFamily);
    const outer = players.serverContainer(document);
    if (source && outer && source !== outer) {
      outer.dataset.mcServerContainer = childFamily;
      const originals = players.serverChoices(document, childFamily), used = /* @__PURE__ */ new Set();
      let previous = null;
      for (const choice of players.serverChoices(doc, childFamily)) {
        const original = originals.find((item) => !used.has(item) && item.key === choice.key) || originals.find((item) => !used.has(item) && item.label === choice.label);
        const node = (original?.label === choice.label ? original.node : choice.node).cloneNode(true);
        for (const el of [node, ...node.querySelectorAll("*")]) {
          for (const attr of [...el.attributes])
            if (/^on/i.test(attr.name) && !(keepHandlers && el === node && original?.node.getAttribute(attr.name) === attr.value))
              el.removeAttribute(attr.name);
        }
        node.className = choice.node.className;
        for (const attr of [...choice.node.attributes])
          if (attr.name.startsWith("data-")) node.setAttribute(attr.name, attr.value);
        node.dataset.mcServerKey = choice.key;
        node.setAttribute("aria-pressed", String(choice.selected));
        if (choice.node.hasAttribute("aria-selected")) node.setAttribute("aria-selected", String(choice.selected));
        if (original) {
          used.add(original);
          original.node.replaceWith(node);
        } else if (previous) previous.after(node);
        else outer.append(node);
        previous = node;
      }
      for (const item of originals) if (!used.has(item)) item.node.remove();
    }
    const selector = sites2.adapter(childFamily).episodeLinks;
    if (selector) {
      const selectedRoute = sites2.route(page.url, childFamily);
      const original = [...document.querySelectorAll(selector)].filter((a) => !a.closest(".mh-continue"));
      for (const link of original) {
        const parsed = sites2.route(link.href, childFamily);
        if (parsed && sites2.sameFilm(page, parsed))
          link.classList.toggle("current", !!selectedRoute && parsed.episode === selectedRoute.episode);
      }
    }
    sites2.adapter(childFamily).syncEpisode?.(document, page);
    document.dispatchEvent(new CustomEvent("mc-player-controls-updated", { detail: page }));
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

  // motchill/lib/player-servers.js
  function createPlayerServers(sites2) {
    const pageUrlOf = (doc) => sites2.url(doc.location?.href)?.href || location.href;
    const buttonLabel = (node) => String(
      node.dataset.mcNativeLabel || node.getAttribute("data-apx-server-label") || node.querySelector(".title")?.textContent || node.textContent || ""
    ).replace(/\s+/g, " ").trim();
    function serverChoices(doc = document, siteId, media) {
      const rules = sites2.adapter(siteId, doc).servers;
      const native = rules.nodes ? rules.nodes(doc) : [...doc.querySelectorAll(rules.buttons || ":not(*)")];
      const nodes = /* @__PURE__ */ new Set([...native, ...doc.querySelectorAll("[data-mc-server-key]")]);
      const pageUrl = pageUrlOf(doc);
      const mediaSources = [media?.state?.mediaId, media?.currentSrc, media?.src, media?.frame?.src].filter(Boolean);
      const choices = [];
      for (const node of nodes) {
        const label = rules.label?.(node) || buttonLabel(node);
        if (!label || node.closest(".mc-translations") || rules.accepts && !rules.accepts(label, node, doc)) continue;
        const kind = node.dataset.type || node.dataset.apxProvider || rules.kind?.(doc) || "";
        const declared = node.dataset.link || node.dataset.src || rules.source?.(node, label, doc, pageUrl) || "";
        const source = sites2.url(declared, pageUrl)?.href;
        choices.push({
          // data-id/data-post chứa ID tập nên không được dùng để đối chiếu tập sau.
          key: node.dataset.mcServerKey || [sites2.normalize(label), node.dataset.source || "", kind, node.dataset.srv || ""].join("|"),
          label,
          node,
          source,
          subtitle: node.dataset.subtitle ? sites2.url(node.dataset.subtitle, pageUrl)?.href || "" : "",
          kind,
          selected: rules.selected?.(node, doc) ?? isMarkedSelected(node),
          weakSelected: node.classList.contains("current"),
          matchesMedia: !!source && mediaSources.includes(source)
        });
      }
      return choices;
    }
    function chosenServer(doc = document, siteId, media) {
      const choices = serverChoices(doc, siteId, media);
      for (const evidence of ["selected", "matchesMedia", "weakSelected"]) {
        const matches = choices.filter((choice) => choice[evidence]);
        if (matches.length === 1) return matches[0];
      }
      return choices.length === 1 ? choices[0] : null;
    }
    function serverContainer2(doc = document, siteId) {
      const rules = sites2.adapter(siteId, doc).servers;
      if (rules.container) return rules.container(doc);
      const nodes = serverChoices(doc, siteId).map((choice) => choice.node);
      for (const selector of rules.containers?.split(",") || []) {
        const candidate2 = doc.querySelector(selector);
        if (candidate2 && nodes.some((node) => candidate2.contains(node))) return candidate2;
      }
      let candidate = nodes[0]?.parentElement;
      while (candidate && !nodes.every((node) => candidate.contains(node))) candidate = candidate.parentElement;
      return candidate && !/^(BODY|HTML|MAIN)$/.test(candidate.tagName) ? candidate : null;
    }
    function selectServer(key, doc = document, siteId, force = false) {
      const choice = serverChoices(doc, siteId).find((item) => item.key === key);
      if (!choice) return null;
      if (force || !choice.selected) choice.node.click();
      return choice;
    }
    const canLock = (doc = document, siteId) => sites2.adapter(siteId, doc).lockable && !!doc.querySelector(".jwplayer video");
    function sourceProven(choice, media) {
      if (!choice?.source || !media) return false;
      const frames = [
        media.frame?.src,
        ...Array.isArray(media.state?.sourceFrames) ? media.state.sourceFrames : []
      ].filter(Boolean);
      if (/^(?:m3u8|hls|mp4)$/i.test(choice.kind || "") && frames.some((value) => {
        const frame = sites2.url(value);
        return frame && (sites2.embedHosts.has(frame.hostname) || sites2.isMotchill(frame.hostname) && /^\/embed\//.test(frame.pathname));
      }))
        return false;
      const actual = [media.state?.mediaSource, media.state?.mediaId, media.currentSrc, media.src, ...frames].filter(
        Boolean
      );
      return actual.some((value) => sites2.mediaSourceMatches(value, choice.source));
    }
    return { serverChoices, chosenServer, serverContainer: serverContainer2, selectServer, canLock, sourceProven };
  }

  // motchill/lib/player-styles.js
  var PLAYER_CSS = `
.mc-shell{position:relative!important;isolation:isolate;background:#000;min-height:180px;aspect-ratio:16/9;width:100%;overflow:hidden;box-sizing:border-box!important}
.mc-shell:fullscreen{width:100vw!important;height:100vh!important;min-height:0!important;max-width:none!important;max-height:none!important;padding:0!important;margin:0!important;border:0!important;aspect-ratio:auto!important;box-sizing:border-box!important}
.mc-shell:fullscreen::before,.mc-shell:fullscreen::after{display:none!important;content:none!important;padding:0!important}
.mc-shell:not(.mc-shell-page)>.mc-media-host,.mc-player-stage>iframe[data-mc-managed]{width:100%!important;height:100%!important;position:absolute!important;inset:0!important;border:0!important}
.mc-shell video{max-width:100%;max-height:100%}
.mc-shell,.jwplayer,#player-wrap,.plyr,.video-js,.art-video-player{touch-action:manipulation;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
.jwplayer .jw-display-icon-rewind,.jwplayer .jw-display-icon-next{display:none!important}
.mc-player-stage{position:absolute;inset:0;pointer-events:none}
.mc-player-stage>iframe:not(.mc-prepared),.mc-player-stage>button,.mc-player-stage>.mc-gesture-surface{pointer-events:auto}
.mc-player-stage>.mc-prepared{position:fixed!important;left:-10000px!important;top:0!important;width:640px!important;height:360px!important;opacity:0!important;pointer-events:none!important}
.mc-shell.mc-shell-page{isolation:auto;background:transparent;min-height:0;aspect-ratio:auto;overflow:visible}
.mc-shell-page>.mc-player-stage{inset:auto}
.mc-shell-page:fullscreen{background:#000}
.mc-shell-page:fullscreen>.mc-player-stage,.mc-shell-page:fullscreen>.mc-media-host{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;margin:0!important}
.mc-shell-page:fullscreen>:not(.mc-player-stage):not(.mc-media-host):not(script):not(style){display:none!important}
.mc-player-ui{position:absolute!important;z-index:2147483000!important;color:#fff!important;font:500 14px sans-serif!important}
button.mc-player-ui{border:.5px solid rgba(255,255,255,.28)!important;border-radius:999px!important;background:rgba(255,255,255,.12)!important;backdrop-filter:blur(10px) saturate(140%);-webkit-backdrop-filter:blur(10px) saturate(140%);padding:6px 14px!important;cursor:pointer!important;touch-action:manipulation}
.mc-next-action{right:16px;bottom:64px;display:flex;align-items:center;gap:6px;white-space:nowrap;animation:mc-pop-in .25s ease-out}
button.mc-player-lock{left:48px;top:50%;width:48px;height:48px;padding:0!important;display:flex;align-items:center;justify-content:center;border-radius:50%!important;transform:translateY(-50%);opacity:0;pointer-events:none;transition:opacity .2s}
.mc-player-lock svg{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
button.mc-player-lock{background:rgba(0,0,0,.3)!important;border:.5px solid rgba(255,255,255,.35)!important;backdrop-filter:none;-webkit-backdrop-filter:none}
.mc-player-lock.mc-lock-visible{opacity:1;pointer-events:auto}
.mc-locked .jw-controls,.mc-locked .jw-controlbar,.mc-locked .jw-settings-menu,.mc-locked .jw-icon-display{display:none!important}
.mc-locked .mc-gesture-surface{inset:0!important}
.mc-player-status{left:12px;right:12px;top:58px;padding:8px;background:#151515dd;border-radius:6px;pointer-events:none}
.mc-player-retry{left:12px;top:112px}.mc-player-back{left:110px;top:112px}
.mc-player-tip{transform:translate(-50%,-50%);display:flex;align-items:center;gap:6px;padding:6px 14px;border-radius:999px;overflow:hidden;background:rgba(255,255,255,.12);backdrop-filter:blur(10px) saturate(140%);-webkit-backdrop-filter:blur(10px) saturate(140%);border:.5px solid rgba(255,255,255,.28);white-space:nowrap;pointer-events:none;transition:opacity .2s}
.mc-player-tip.mc-skip.mc-tip-on{animation:mc-pop .25s ease-out}
.mc-player-tip.mc-forward.mc-tip-on svg{animation:mc-nudge-right .35s ease-out}
.mc-player-tip.mc-back.mc-tip-on svg{animation:mc-nudge-left .35s ease-out}
.mc-chevrons{display:flex}.mc-chevrons svg{margin-left:-1px;opacity:.3;animation:mc-run 1s ease-in-out infinite}
.mc-chevrons svg:nth-child(2){animation-delay:.15s}.mc-chevrons svg:nth-child(3){animation-delay:.3s}
@keyframes mc-pop-in{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
@keyframes mc-pop{from{transform:translate(-50%,-50%) scale(.85)}60%{transform:translate(-50%,-50%) scale(1.04)}to{transform:translate(-50%,-50%) scale(1)}}
@keyframes mc-nudge-right{from{transform:translateX(-4px);opacity:.3}to{transform:none;opacity:1}}@keyframes mc-nudge-left{from{transform:translateX(4px);opacity:.3}to{transform:none;opacity:1}}
@keyframes mc-run{0%,100%{opacity:.3;transform:translateX(0)}35%{opacity:1;transform:translateX(2px)}}
.mc-gesture-surface{position:absolute;inset:48px 0 62px;z-index:2147482999;touch-action:manipulation;background:transparent}
.mc-player-ui[hidden],.mc-gesture-surface[hidden]{display:none!important}
.mc-player-stage[data-mc-custom="1"]>.mc-next-action,.mc-player-stage[data-mc-custom="1"]>.mc-player-lock,.mc-player-stage[data-mc-custom="1"]>.mc-gesture-surface{display:none!important}
html.mc-managed-page,html.mc-managed-page body{margin:0!important;padding:0!important;width:100%!important;height:100%!important;overflow:hidden!important;background:#000!important}
.mc-managed-path{display:block!important;position:static!important;padding:0!important;margin:0!important;width:100%!important;height:100%!important;min-height:0!important;max-width:none!important}
.mc-managed-path>:not(.mc-managed-path):not(.mc-managed-target):not(script):not(style){display:none!important}
.mc-managed-target{position:fixed!important;inset:0!important;width:100%!important;height:100%!important;max-width:none!important;margin:0!important;z-index:100!important}
`;

  // motchill/lib/prepare-media.js
  var warmups = /* @__PURE__ */ new WeakMap();
  function prepareMedia(video) {
    if (!video || video.closest(".jw-flag-ads,[data-ad]")) return;
    video.muted = true;
    video.defaultMuted = true;
    video.preload = "auto";
    if (video.readyState >= 2 && Number.isFinite(video.duration) && video.duration > 0) {
      if (!video.paused) video.pause();
      return;
    }
    const root = video.closest(".jwplayer");
    const pageWin = typeof unsafeWindow === "undefined" ? window : unsafeWindow;
    let player, jwReady = false;
    try {
      if (root?.id && typeof pageWin.jwplayer === "function") player = pageWin.jwplayer(root.id);
      jwReady = player && typeof player.getState === "function" && player.getState() && typeof player.setMute === "function" && typeof player.play === "function";
    } catch (_) {
    }
    if (!jwReady && !(video.currentSrc || video.src || video.querySelector("source[src]"))) {
      const overlayBtn = video.closest("#player-wrap")?.querySelector("#play-overlay:not(.hidden) #play-btn, #play-overlay:not(.hidden)");
      if (!overlayBtn) return;
    }
    const identity = video.currentSrc || video.src || root?.id || video.id || "";
    const previous = warmups.get(video);
    if (previous?.identity === identity && (previous.attempts >= 3 || Date.now() - previous.at < 2e3)) return;
    const attempts = previous?.identity === identity ? previous.attempts + 1 : 1;
    warmups.set(video, { identity, attempts, at: Date.now() });
    try {
      if (jwReady) {
        player.setMute(true);
        player.play(true)?.catch?.(() => {
        });
      } else {
        const overlayBtn = video.closest("#player-wrap")?.querySelector("#play-overlay:not(.hidden) #play-btn, #play-overlay:not(.hidden)");
        if (overlayBtn && !(video.currentSrc || video.src)) overlayBtn.click();
        video.play()?.catch?.(() => {
        });
      }
    } catch (_) {
    }
  }

  // motchill/lib/screen-lock.js
  var ICON_VISIBLE = 2500;
  var BODY = '<rect x="5" y="11" width="14" height="10" rx="2"/>';
  var LOCKED = BODY + '<path d="M8 11V7a4 4 0 0 1 8 0v4"/>';
  var UNLOCKED = BODY + '<path d="M8 11V7a4 4 0 0 1 7.5-2"/>';
  function createScreenLock({ getShell, getDocument, isIdle }) {
    let button = null, locked = false, painted = "", iconTimer = null;
    function isIconVisible(shell) {
      if (locked) return shell.classList.contains("mc-show-lock");
      const jw = shell.matches(".jwplayer") ? shell : getDocument().querySelector(".jwplayer");
      return !!jw && (!jw.classList.contains("jw-flag-user-inactive") || jw.classList.contains("jw-state-paused"));
    }
    function update() {
      const shell = getShell();
      if (!button || !shell || isIdle() && button.hidden) return;
      const visible2 = isIconVisible(shell);
      const state = `${visible2}|${locked}`;
      if (state === painted) return;
      painted = state;
      button.classList.toggle("mc-lock-visible", visible2);
      button.setAttribute("aria-label", locked ? "M\u1EDF kh\xF3a m\xE0n h\xECnh" : "Kh\xF3a m\xE0n h\xECnh");
      button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${locked ? LOCKED : UNLOCKED}</svg>`;
    }
    function hideIcon() {
      clearTimeout(iconTimer);
      getShell()?.classList.remove("mc-show-lock");
      update();
    }
    function showIcon() {
      getShell()?.classList.add("mc-show-lock");
      update();
      clearTimeout(iconTimer);
      iconTimer = setTimeout(hideIcon, ICON_VISIBLE);
    }
    return {
      get locked() {
        return locked;
      },
      update,
      toggleIcon: () => getShell()?.classList.contains("mc-show-lock") ? hideIcon() : showIcon(),
      toggle() {
        locked = !locked;
        getShell()?.classList.toggle("mc-locked", locked);
        if (locked) showIcon();
        else hideIcon();
      },
      /** Unlocks and hides the button, e.g. when fullscreen ends. */
      release() {
        locked = false;
        getShell()?.classList.remove("mc-locked");
        if (button) button.hidden = true;
      },
      attach(node) {
        button = node;
        button.hidden = true;
        painted = "";
      },
      setAvailable(available) {
        if (!available && locked) {
          locked = false;
          getShell()?.classList.remove("mc-locked");
        }
        if (button && button.hidden === available) button.hidden = !available;
        update();
      }
    };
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
            const start = () => {
              if (operation !== startGeneration) return;
              enforceMute();
              if (video.currentTime > 0.5 || video.seeking) return;
              video.removeEventListener("seeked", start);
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
            video.addEventListener("seeked", start);
            video.addEventListener("volumechange", enforceMute);
            seekStartOff = () => {
              video.removeEventListener("seeked", start);
              video.removeEventListener("volumechange", enforceMute);
            };
            start();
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
      ).map(({ start, end, duration, source }) => ({ start, end, duration, source })) : [];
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

  // motchill/lib/player-controller.js
  function createIntroSkipper(preferences, getPage) {
    const introEnd = () => {
      const page = getPage();
      const film = page && filmKeyFromContext({ film: page.film, slug: page.slug, url: page.url });
      return film && preferences.getIntroMark(film)?.end || 90;
    };
    function skip(video) {
      if (!video || !Number.isFinite(video.duration)) return;
      const target = Math.min(introEnd(), Math.max(0, video.duration - 0.5));
      const id = video.closest?.(".jwplayer")?.id;
      const page = typeof unsafeWindow === "undefined" ? window : unsafeWindow;
      try {
        const jw = id && typeof page.jwplayer === "function" ? page.jwplayer(id) : null;
        if (typeof jw?.seek === "function") {
          jw.seek(target);
          return;
        }
      } catch (_) {
      }
      video.currentTime = target;
    }
    return { introEnd, skip };
  }
  var PLAYER_PATH = /^\/(?:embed\/[^/]+\/[^/]+|embed\/[a-f\d]{24}$|tp\/?$|api\/player\.html$)/;
  var AD_RELAY_PATH = /\/(?:tvc-embed|embed-tvc)\.html$/i;
  var FILM_PAGE_PATH = /^\/(?:$|(?:xem-phim|tap-phim|phim-le|phim|play)\/)/;
  function isEmbeddedPlayer(sites2) {
    if (window.top === window) return false;
    if (sites2.embedHosts.has(location.hostname)) return true;
    const parent = sites2.url(document.referrer);
    const holdsPlayer = PLAYER_PATH.test(location.pathname) && !!document.querySelector("video,.jwplayer") || AD_RELAY_PATH.test(location.pathname) && !!document.querySelector("#movie-container > iframe#movie-frame");
    return holdsPlayer && sites2.isMotchill(location.hostname) && !!parent && sites2.isMotchill(parent.hostname) && FILM_PAGE_PATH.test(parent.pathname);
  }
  function startMotchillPlayerController(sites2) {
    const channel = "motchill-player-controls-v2";
    let customUI = null, nativeNavigation = null;
    const bridge = createMotchillVideoBridge(sites2, channel, {
      includePrepared: true,
      introSeconds: () => intro.introEnd(),
      customState: (video) => customUI?.localState(video),
      selectTrack: (video, group, id) => customUI?.commandTrack(video, group, id),
      onIntro: () => {
        if (media?.isConnected) intro.skip(media);
      },
      onHello: () => {
        if (window.top !== window) childMode();
      },
      onNext: () => {
        const hasNext = !!activePage()?.next;
        return Promise.resolve(nativeNavigation?.active ? nativeNavigation.goNext() : goNext("manual")).then(
          (ok) => ok ? "navigating" : hasNext ? "error" : "missing"
        );
      },
      playAudible: (video) => customUI?.playAudible(video),
      initializePlayAudible: (video) => customUI?.initializePlayAudible(video),
      setMute: (video, value) => customUI?.setMute?.(video, value),
      restoreAudio: (video, value) => customUI?.restoreAudio(video, value),
      replaceMedia: (video, value, signal) => customUI?.replaceMedia(video, value, signal)
    });
    window.addEventListener(
      "message",
      (event) => {
        if (!event.source || event.data?.tag) return;
        const frame = [
          media?.frame,
          bridge.remote?.frame,
          ...stage?.querySelectorAll("iframe[data-mc-managed]") || []
        ].find((item) => item?.isConnected && item.contentWindow === event.source);
        if (!frame || sites2.url(frame.src)?.origin !== event.origin || !sites2.adapter().isCompletionMessage?.(event.data))
          return;
        event.stopImmediatePropagation();
      },
      true
    );
    const players = createPlayerServers(sites2);
    const skipPreferences = createSkipPreferences(window);
    const supported = () => sites2.adapter().supported || isEmbeddedPlayer(sites2);
    let shell = null, stage = null, baseHost = null, currentFrame = null, currentPage = null;
    let media = null, action = null, status = null, retry = null, back = null;
    let focusHost = null, lastActionAt = 0;
    let selectedServerKey = "", selectionVersion = 0, transitionTarget = null, lastPageIdentity = "";
    let retryAction = null;
    let initialNodes = [];
    const getDocument = () => {
      try {
        return currentFrame?.contentDocument || document;
      } catch (_) {
        return document;
      }
    };
    const activePage = () => currentFrame ? bridge.getFrame(currentFrame)?.state?.page || currentPage : currentPage && currentPage.url === location.href ? currentPage : sites2.read() || bridge.state()?.page || bridge.parentContext;
    const intro = createIntroSkipper(skipPreferences, activePage);
    customUI = createMotchillCustomPlayer(sites2, bridge, {
      onNativeIntro: (video) => intro.skip(video),
      introSeconds: () => intro.introEnd(),
      onIntro: () => intro.skip(media),
      onNext: () => {
        const hasNext = !!activePage()?.next;
        return Promise.resolve(goNext("manual")).then((ok) => ok ? "navigating" : hasNext ? "error" : "missing");
      },
      serverKey: () => nativeNavigation?.active ? activePage()?.server : selectedServerKey,
      isFullscreen: () => document.fullscreenElement === (nativeNavigation?.active ? nativeNavigation.shell : shell) && !!document.fullscreenElement,
      onFullscreen: () => toggleFullscreen()
    });
    customUI?.guard();
    const fullscreenManager = fullscreenController(window, { onChange: () => customUI?.refresh() });
    const style = document.createElement("style");
    style.dataset.mcPlayerStyle = "2";
    function ensureStyle() {
      if (style.isConnected) return;
      style.textContent = PLAYER_CSS + (sites2.adapter().playerCss || "");
      (document.head || document.documentElement).append(style);
    }
    const screenLock = createScreenLock({
      getShell: () => shell,
      getDocument,
      isIdle: () => customUI?.active
    });
    const gestures = createGestureLayer({
      // Child gestures run on the real player, without a parent shell/stage.
      tipHost: () => shell ? stage : sites2.findVideo()?.closest(".jwplayer,#player-wrap,.plyr,.video-js,.art-video-player"),
      isLocked: () => screenLock.locked,
      onLockedTap: () => screenLock.toggleIcon()
    });
    document.addEventListener("fullscreenchange", () => {
      customUI.refresh();
      screenLock.release();
      gestures.cancel();
    });
    let lastActionKey = "";
    function childMode() {
      customUI?.guard();
      const local = sites2.findVideo();
      if (customUI.nativeStartup(local)) {
        bridge.setNativeGestures(false);
        return;
      }
      if (customUI?.nativeRoot) {
        if (local && bridge.role === "prepared") prepareMedia(local);
        if (local) customUI.enhanceLocal(local);
        else customUI.clearLocal?.();
        bridge.setNativeGestures?.(false);
        return;
      }
      const frame = bridge.remote?.frame || sites2.playerFrames()[0];
      if (bridge.managed) {
        if (local && bridge.role === "prepared") {
          prepareMedia(local);
        }
        const nativeWrap = local?.matches("#video") && local.closest("#player-wrap")?.querySelector("#controls #fs-btn") ? local.closest("#player-wrap") : null;
        const host = local?.closest(".jwplayer,.art-video-player") || nativeWrap || local || frame;
        if (host && focusHost !== host) {
          document.querySelectorAll(".mc-managed-target,.mc-managed-path").forEach((el) => el.classList.remove("mc-managed-target", "mc-managed-path"));
          focusHost = host;
          host.classList.add("mc-managed-target");
          for (let node = host.parentElement; node; node = node.parentElement) node.classList.add("mc-managed-path");
          document.documentElement.classList.add("mc-managed-page");
        }
      }
      if (customUI?.localPresentation?.()) {
        if (local && bridge.role === "prepared") prepareMedia(local);
        if (local) customUI.enhanceLocal(local);
        else customUI.clearLocal?.();
        bridge.setNativeGestures?.(false);
        return;
      }
      customUI?.clearLocal?.();
      if (local && bridge.role !== "prepared") {
        gestures.wire(
          local.closest(".jwplayer,#player-wrap,.plyr,.video-js,.art-video-player") || local,
          () => sites2.findVideo()
        );
        bridge.setNativeGestures?.(true);
      } else bridge.setNativeGestures?.(false);
    }
    function button(label, className, click) {
      const node = document.createElement("button");
      node.type = "button";
      node.className = "mc-player-ui " + className;
      node.textContent = label;
      node.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        click();
      });
      stage.append(node);
      return node;
    }
    function toggleFullscreen() {
      if (nativeNavigation?.active) return nativeNavigation.toggleFullscreen();
      if (!shell?.isConnected) return Promise.resolve("unavailable");
      if (fullscreenManager) return fullscreenManager.toggle(shell);
      if (document.fullscreenElement) document.exitFullscreen?.();
      else shell.requestFullscreen?.().catch(() => gestures.tell("Tr\xECnh duy\u1EC7t ch\u01B0a cho ph\xE9p to\xE0n m\xE0n h\xECnh"));
    }
    function mount(video) {
      const host = video?.frame || video?.closest?.(".jwplayer,.art-video-player") || video;
      if (!host?.parentElement || host.closest(".mc-shell")) return;
      if (host.matches?.(".jwplayer,.art-video-player") || host.tagName === "IFRAME" || host.querySelector?.("iframe")) {
        const outerWrapper = host.matches?.(".jwplayer,.art-video-player") && host.parentElement && !/^(HTML|BODY|MAIN)$/.test(host.parentElement.tagName) && host.parentElement.matches?.(
          "#player,#player-wrapper,#dooplay_player_response,.embed-responsive,.player-ratio,.player-box,.player-wrapper"
        ) ? host.parentElement : null;
        shell = outerWrapper || (host.matches?.(".jwplayer,.art-video-player") ? host : host.parentElement);
        shell.classList.add("mc-shell");
        baseHost = host === shell ? null : host;
        const hasFlowContent = [...shell.children].some(
          (node) => node !== host && !/^(SCRIPT|STYLE)$/.test(node.tagName) && !node.matches(".rp-watch-loading") && !["absolute", "fixed"].includes(getComputedStyle(node).position)
        );
        if (baseHost && (/^(HTML|BODY|MAIN)$/.test(shell.tagName) || hasFlowContent))
          shell.classList.add("mc-shell-page");
      } else {
        shell = document.createElement("div");
        shell.className = "mc-shell";
        host.before(shell);
        shell.append(host);
        baseHost = host;
      }
      initialNodes = shell.classList.contains("mc-shell-page") ? [host] : [...shell.children].filter((node) => !/^(SCRIPT|STYLE)$/.test(node.tagName));
      if (baseHost) baseHost.classList.add("mc-media-host");
      stage = document.createElement("div");
      stage.className = "mc-player-stage";
      shell.append(stage);
      lastActionKey = "";
      positionStage();
      action = button("T\u1EADp ti\u1EBFp theo", "mc-next-action", () => {
        if (Date.now() - lastActionAt < 600 || action.hidden || action.disabled) return;
        lastActionAt = Date.now();
        if (action.dataset.action === "intro" && media) {
          intro.skip(media);
          gestures.tell("\u0110\xE3 b\u1ECF qua gi\u1EDBi thi\u1EC7u");
        } else if (action.dataset.action === "next" && !action.hidden) goNext("manual");
      });
      action.hidden = true;
      screenLock.attach(
        button("", "mc-player-lock", () => {
          gestures.cancel();
          screenLock.toggle();
        })
      );
      status = document.createElement("div");
      status.className = "mc-player-ui mc-player-status";
      status.setAttribute("role", "status");
      status.setAttribute("aria-live", "polite");
      status.hidden = true;
      stage.append(status);
      retry = button("Th\u1EED l\u1EA1i", "mc-player-retry", () => retryAction ? retryAction() : machine.go("manual"));
      back = button("\u1EDE l\u1EA1i t\u1EADp n\xE0y", "mc-player-back", () => {
        machine.cancel();
        transitionTarget = null;
        selectionVersion++;
        restoringServer = null;
        retryAction = null;
        autoSuppressed = true;
        showState({ phase: "idle" });
      });
      retry.hidden = back.hidden = true;
      const surface = document.createElement("div");
      surface.className = "mc-gesture-surface";
      stage.append(surface);
      gestures.wire(shell, () => media);
      shell.addEventListener(
        "click",
        (e) => {
          if (!e.target.closest?.(".jw-icon-fullscreen,.art-control-fullscreen")) return;
          e.preventDefault();
          e.stopImmediatePropagation();
          toggleFullscreen();
        },
        true
      );
    }
    function positionStage() {
      if (!stage || !baseHost || !shell?.classList.contains("mc-shell-page") || document.fullscreenElement === shell)
        return;
      if (baseHost.hidden) return;
      const mediaBox = baseHost.getBoundingClientRect(), shellBox = shell.getBoundingClientRect();
      stage.style.left = mediaBox.left - shellBox.left + shell.scrollLeft - shell.clientLeft + "px";
      stage.style.top = mediaBox.top - shellBox.top + shell.scrollTop - shell.clientTop + "px";
      stage.style.width = mediaBox.width + "px";
      stage.style.height = mediaBox.height + "px";
    }
    function showState(value) {
      if (!status) return;
      const waiting = ["switching", "refreshing"].includes(value.phase);
      status.textContent = value.message || "";
      status.hidden = customUI?.active && waiting || !waiting && value.phase !== "error";
      retry.hidden = back.hidden = value.phase !== "error";
      if (waiting) {
        lastActionKey = "";
        action.hidden = false;
        action.disabled = true;
        action.textContent = value.message;
      } else action.disabled = false;
    }
    let autoSuppressed = false, switchedInPlace = false;
    function contextKey(info = activePage()) {
      return [info?.url, info?.language, selectedServerKey, selectionVersion].join("|");
    }
    function goNext(reason) {
      if (nativeNavigation?.active) return nativeNavigation.goNext(reason);
      if (!activePage()?.next) return Promise.resolve(false);
      retryAction = null;
      transitionTarget = null;
      machine.reset(contextKey(), activePage().next);
      return machine.go(reason);
    }
    function transitionTo(target, reason = "manual") {
      if (nativeNavigation?.active) return nativeNavigation.transitionTo(target, reason);
      if (!target?.url || machine.busy) return Promise.resolve(false);
      retryAction = null;
      selectionVersion++;
      transitionTarget = target;
      machine.reset(contextKey(), target);
      return machine.go(reason);
    }
    function switchTarget(target, options = {}) {
      return transitionTo(
        {
          ...target,
          resume: options.resume || target.resume,
          serverKey: options.serverKey || target.serverKey || "",
          intent: options.reason || "translation"
        },
        options.reason || "translation"
      );
    }
    function releaseNativeCompletion() {
      sites2.adapter().stopAutoNext?.(document);
      if (!switchedInPlace && !sites2.adapter().nativeCompletion) return;
      const root = sites2.findVideo()?.closest(".jwplayer");
      const pageWin = typeof unsafeWindow === "undefined" ? window : unsafeWindow;
      try {
        if (root?.id) pageWin.jwplayer(root.id).off("complete");
      } catch (_) {
      }
    }
    function hideAction() {
      lastActionKey = "";
      action.hidden = true;
      action.dataset.action = "";
      action.textContent = "";
    }
    const player = {
      sites: sites2,
      bridge,
      players,
      get media() {
        return media;
      },
      set media(value) {
        media = value;
      },
      get shell() {
        return shell;
      },
      get stage() {
        return stage;
      },
      get page() {
        return activePage();
      },
      get document() {
        return getDocument();
      },
      get currentFrame() {
        return currentFrame;
      },
      get selectedServer() {
        return selectedServerKey;
      },
      set switchedInPlace(value) {
        switchedInPlace = value;
      },
      /** Shows a prepared iframe instead of the current player; returns the frame it replaced. */
      showFrame(frame) {
        const previous = currentFrame;
        for (const retired of previous ? [previous] : initialNodes) {
          retired.dataset.mcRole = "prepared";
          if (retired === baseHost && shell.classList.contains("mc-shell-page")) {
            retired.style.setProperty("visibility", "hidden", "important");
            retired.style.setProperty("pointer-events", "none", "important");
          } else {
            retired.hidden = true;
            retired.style.setProperty("display", "none", "important");
          }
        }
        currentFrame = frame;
        return previous;
      },
      /**
       * Makes `page` the episode being watched. With `sourceDoc` the site did not
       * navigate by itself, so its address, title and controls are updated here.
       */
      adoptEpisode({ page, server, sourceDoc }) {
        currentPage = page;
        if (server !== void 0) selectedServerKey = server;
        hideAction();
        if (sourceDoc) {
          History.prototype.pushState.call(history, { ...history.state, mcEpisode: true }, "", page.url);
          document.title = page.title + " \xB7 " + page.episode;
        }
        document.dispatchEvent(new CustomEvent("mc-episode-changed", { detail: page }));
        if (sourceDoc)
          syncOuterControls(player, sourceDoc, page, { keepHandlers: currentFrame?.dataset.mcManaged !== "episode" });
        transitionTarget = null;
        autoSuppressed = false;
        bridge.poll();
      }
    };
    const episodeSwitch = createEpisodeSwitch(player);
    let leaving = false;
    const keepFullscreen = () => !!shell && document.fullscreenElement === shell && !!sites2.adapter().shellEmbed?.(sites2.url(media?.frame?.src));
    const machine = createMotchillEpisodeMachine({
      ...episodeSwitch,
      rollback(candidate) {
        leaving = episodeSwitch.rollback(candidate, keepFullscreen());
      },
      onState(state) {
        showState(state);
        if (state.phase === "idle") episodeSwitch.forget();
        if (state.phase !== "error" || leaving || keepFullscreen()) return;
        const opensNext = ["ended", "manual", "auto"].includes(state.reason) && !transitionTarget;
        const target = opensNext ? activePage()?.next : sites2.adapter().needsPageLoad && transitionTarget;
        const url2 = target && sites2.url(target.url);
        if (url2?.origin === location.origin && url2.href !== location.href) location.assign(url2.href);
      }
    });
    let lastPlayback = null;
    function poll() {
      if (!supported()) return;
      ensureStyle();
      const found = bridge.poll();
      releaseNativeCompletion();
      if (window.top !== window) {
        childMode();
        return;
      }
      if (nativeNavigation?.poll()) return;
      if (shell && (!shell.isConnected || !stage?.isConnected || !shell.contains(stage) || !shell.classList.contains("mc-shell"))) {
        machine.cancel();
        gestures.cancel();
        shell.classList.remove("mc-shell", "mc-shell-page", "mc-locked");
        stage?.remove();
        shell = null;
        stage = null;
        baseHost = null;
        currentFrame = null;
        currentPage = null;
        selectedServerKey = "";
        transitionTarget = null;
      }
      const selected = currentFrame ? bridge.getFrame(currentFrame) : found;
      if (!selected || !activePage()) {
        if (action) action.hidden = true;
        lastActionKey = "";
        const surface2 = stage?.querySelector(".mc-gesture-surface");
        if (surface2) surface2.hidden = true;
        if (customUI) {
          customUI.update(null, stage, null);
          if (stage) stage.dataset.mcCustom = "0";
        }
        return;
      }
      if (media && media !== selected) gestures.cancel();
      media = selected;
      if (!shell) mount(media);
      if (!shell) return;
      positionStage();
      if (keepFullscreen()) {
        if (lastPlayback?.media !== media || lastPlayback.paused !== media.paused) {
          fullscreenManager.retainPlayback(media.frame);
          lastPlayback = { media, paused: media.paused };
        }
      } else lastPlayback = null;
      if (customUI) {
        const nextCustom = customUI.update(media, stage, activePage()) ? "1" : "0";
        if (stage.dataset.mcCustom !== nextCustom) stage.dataset.mcCustom = nextCustom;
      }
      screenLock.setAvailable(
        document.fullscreenElement === shell && players.canLock(getDocument(), sites2.detect(getDocument(), activePage()?.url))
      );
      const info = activePage();
      const pageIdentity = [info.url, info.language].join("|");
      if (lastPageIdentity && lastPageIdentity !== pageIdentity) autoSuppressed = false;
      lastPageIdentity = pageIdentity;
      const chosen = players.chosenServer(getDocument(), sites2.detect(getDocument(), info.url), media);
      if (!restoringServer && chosen && chosen.key !== selectedServerKey) {
        selectedServerKey = chosen.key;
        autoSuppressed = false;
      }
      if (!currentFrame && !(media.frame || media)?.closest?.(".mc-shell")) {
        const host = media.frame || media.closest?.(".jwplayer,.art-video-player") || media;
        if (host?.isConnected && host !== shell) {
          if (host.tagName === "IFRAME" || host.querySelector?.("iframe")) {
            const oldShell = shell;
            stage?.remove();
            oldShell.classList.remove("mc-shell", "mc-shell-page");
            shell = null;
            stage = null;
            mount(media);
          } else {
            initialNodes.forEach((node) => {
              if (node.isConnected) node.remove();
            });
            shell.prepend(host);
            baseHost = host;
            host.classList.add("mc-media-host");
            initialNodes = [host];
          }
        }
      }
      const key = contextKey(info);
      const isAd = !!media.state?.ad || !!media.closest?.(".jw-flag-ads,[data-ad]");
      const surface = stage?.querySelector(".mc-gesture-surface");
      const gestureReady = !isAd && Number.isFinite(media.duration) && media.duration > 0 && media.readyState >= 1;
      if (surface) {
        const hideSurface = !gestureReady || !screenLock.locked && (!media.frame || media.state?.nativeGestures === true);
        if (surface.hidden !== hideSurface) surface.hidden = hideSurface;
      }
      if (!gestureReady) {
        gestures.cancel();
      }
      if (restoringServer) return;
      machine.tick(
        {
          currentTime: media.currentTime,
          duration: media.duration,
          paused: media.paused || autoSuppressed,
          ended: media.ended && !autoSuppressed,
          ad: isAd
        },
        key,
        transitionTarget || info.next,
        outroOptions(skipPreferences, info)
      );
      if (!machine.busy && machine.state.phase !== "error") {
        const left = media.duration - media.currentTime;
        const nextVisible = !!info.next && Number.isFinite(media.duration) && media.duration > 0 && left <= 180 && left >= 0;
        const introVisible = media.currentTime < intro.introEnd() - 5 && media.duration >= 600;
        const shouldHide = isAd || !nextVisible && !introVisible;
        const nextKind = nextVisible ? "next" : "intro";
        const bar = shouldHide || customUI?.active ? null : media.closest?.(".jwplayer,.art-video-player")?.querySelector(".jw-controlbar,.art-bottom") || getDocument().querySelector(".jw-controlbar,.art-bottom");
        const bottomPx = Math.max(64, bar ? bar.offsetHeight + 4 : 0) + "px";
        const keyStr = `${shouldHide ? 1 : 0}|${nextKind}|${bottomPx}`;
        if (keyStr !== lastActionKey) {
          lastActionKey = keyStr;
          action.hidden = shouldHide;
          action.dataset.action = nextKind;
          action.innerHTML = nextVisible ? "T\u1EADp ti\u1EBFp theo " + icons.next : "B\u1ECF qua gi\u1EDBi thi\u1EC7u " + icons.forward;
          action.style.bottom = bottomPx;
        }
      }
    }
    let restoringServer = null;
    const providerSignature = (value) => [value?.frame?.src || "", value?.state?.direct ? "direct" : "", ...value?.state?.sourceFrames || []].join("|");
    document.addEventListener(
      "click",
      (e) => {
        if (nativeNavigation?.active) return;
        const mirror = currentFrame?.dataset.mcManaged === "episode" && e.target.closest?.("[data-mc-server-key]");
        if (mirror) {
          e.preventDefault();
          e.stopImmediatePropagation();
        }
        const choice = mirror ? { key: mirror.dataset.mcServerKey } : players.serverChoices(document).find((item) => item.node === e.target || item.node.contains(e.target));
        if (!choice || !media || !activePage()) return;
        if (choice.node?.dataset.mcHistoryResume === "1" || e.target.closest?.('[data-mc-history-resume="1"]')) return;
        const current2 = players.chosenServer(getDocument(), sites2.detect(getDocument(), activePage().url), media);
        if (!retryAction && current2?.key === choice.key) return;
        document.dispatchEvent(new Event("mc-before-server-change"));
        const pageInfo = activePage();
        const expected = mirror ? players.serverChoices(getDocument(), sites2.detect(getDocument(), pageInfo.url)).find((item) => item.key === choice.key) : choice;
        const targetLang = sites2.translationKey(expected?.label || "");
        const languageChanged = !!targetLang && !!pageInfo.language && targetLang !== pageInfo.language;
        const pendingRestore = {
          position: media.currentTime,
          duration: media.duration,
          paused: media.paused !== false,
          until: Date.now() + 2e4,
          key: choice.key,
          expected,
          provider: providerSignature(media),
          previous: media.state?.mediaId || media.currentSrc || media.src || media,
          lookupPending: languageChanged
        };
        restoringServer = pendingRestore;
        if (pendingRestore.lookupPending) {
          lookupMotchillHistoryProgress({ ...pageInfo, language: targetLang }).then((stored) => {
            if (restoringServer !== pendingRestore) return;
            if (stored?.status === "found" && stored.value) {
              pendingRestore.position = stored.value.position;
              pendingRestore.duration = stored.value.duration;
            }
            pendingRestore.lookupPending = false;
          }).catch(() => {
            if (restoringServer === pendingRestore) pendingRestore.lookupPending = false;
          });
        }
        machine.cancel();
        selectionVersion++;
        transitionTarget = null;
        autoSuppressed = false;
        selectedServerKey = choice.key;
        const serverButton = mirror || choice.node;
        retryAction = () => serverButton?.isConnected && serverButton.click();
        showState({ phase: "switching", message: "\u0110ang \u0111\u1ED5i server\u2026" });
        if (mirror) {
          e.preventDefault();
          e.stopImmediatePropagation();
          const selected = players.selectServer(
            choice.key,
            getDocument(),
            sites2.detect(getDocument(), activePage().url),
            true
          );
          if (!selected) {
            restoringServer = null;
            showState({ phase: "error", message: "Kh\xF4ng t\xECm th\u1EA5y server n\xE0y cho t\u1EADp \u0111ang xem." });
          }
        }
      },
      true
    );
    setInterval(() => {
      if (!restoringServer || !media) return;
      const pending = restoringServer;
      const identity = media.state?.mediaId || media.currentSrc || media.src || media;
      if (Date.now() > pending.until) {
        restoringServer = null;
        showState({ phase: "error", message: "Server ch\u01B0a s\u1EB5n s\xE0ng. H\xE3y th\u1EED ch\u1ECDn l\u1EA1i server." });
        return;
      }
      if (pending.lookupPending) return;
      if (media.frame && bridge.getFrame(media.frame) !== media) return;
      if (identity === pending.previous && providerSignature(media) === pending.provider || media.readyState < 1 || !Number.isFinite(media.duration))
        return;
      const actualMedia = media.frame ? media : { state: bridge.state(), currentSrc: media.currentSrc, src: media.src };
      if (pending.expected?.source && !players.sourceProven(pending.expected, actualMedia)) return;
      if (Math.abs(media.duration - pending.duration) <= Math.max(30, pending.duration * 0.03))
        media.currentTime = Math.min(pending.position, Math.max(0, media.duration - 1));
      if (pending.paused) media.pause();
      restoringServer = null;
      retryAction = null;
      showState({ phase: "idle" });
      if (currentFrame?.dataset.mcManaged === "episode")
        syncOuterControls(player, getDocument(), activePage(), { keepHandlers: false });
    }, 250);
    addEventListener("popstate", () => {
      if (currentFrame || switchedInPlace) location.reload();
    });
    addEventListener("pagehide", (event) => {
      machine.cancel();
      gestures.cancel();
      if (!event.persisted) {
        customUI?.dispose();
        fullscreenManager?.dispose();
      }
    });
    const guardPreparedPlayback = (e) => {
      if (window.top === window) return;
      const isHiddenPrepared = bridge.managed && bridge.role === "prepared" || bridge.parentPresented === false;
      if (!isHiddenPrepared) return;
      const video = e?.target?.tagName === "VIDEO" ? e.target : sites2.findVideo();
      if (!video) return;
      if (!video.muted) video.muted = true;
      if (bridge.role === "prepared" && video.readyState >= 2 && Number.isFinite(video.duration) && video.duration > 0 && !video.paused)
        video.pause();
    };
    for (const event of ["play", "playing", "volumechange", "loadedmetadata", "loadeddata", "canplay", "timeupdate"])
      document.addEventListener(event, guardPreparedPlayback, true);
    document.addEventListener("mc-player-role", (event) => {
      guardPreparedPlayback(event);
      if (customUI?.nativeRoot || customUI?.localPresentation?.()) {
        const video = sites2.findVideo();
        if (video) customUI.enhanceLocal(video);
        else customUI.clearLocal?.();
      }
    });
    document.addEventListener("mc-reveal-controls", () => {
      const video = sites2.findVideo();
      const host = video?.closest(".jwplayer,#player-wrap,.art-video-player") || video;
      if (!host) return;
      host.dispatchEvent(new MouseEvent("mousemove", { bubbles: true }));
      host.classList.remove("jw-flag-user-inactive", "idle");
      if (host.matches(".art-video-player")) {
        host.classList.add("art-control-show");
        host.classList.remove("art-hide-cursor");
      }
    });
    document.addEventListener("mc-fullscreen-request", () => {
      if (window.top === window) toggleFullscreen();
    });
    document.addEventListener(
      "click",
      (e) => {
        if (window.top === window || !bridge.requestFullscreen || bridge.role === "prepared") return;
        if (!e.target.closest?.(
          '.jw-icon-fullscreen,[data-plyr="fullscreen"],.vjs-fullscreen-control,#player-wrap #controls #fs-btn,.art-control-fullscreen,#rp-player .item-max,#rp-player .item-min'
        ))
          return;
        e.preventDefault();
        e.stopImmediatePropagation();
        bridge.requestFullscreen();
      },
      true
    );
    if (window.top === window)
      nativeNavigation = createMotchillNextProviderNavigation(sites2, bridge, players, fullscreenManager, {
        poll: (value) => {
          media = value;
          customUI?.update(value, nativeNavigation.shell, activePage());
        }
      });
    setInterval(poll, 250);
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", poll, { once: true });
    else poll();
    return {
      poll,
      machine,
      get activeMachine() {
        return nativeNavigation?.active ? nativeNavigation.machine : machine;
      },
      bridge,
      players,
      transitionTo,
      switchTarget,
      goNext,
      getDocument,
      get page() {
        return activePage();
      },
      get media() {
        return nativeNavigation?.active ? nativeNavigation.media : media;
      },
      get shell() {
        return nativeNavigation?.active ? nativeNavigation.shell : shell;
      }
    };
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
  function utf8Decode(bytes, start, end) {
    const cont = (i) => i < end && (bytes[i] & 192) === 128;
    let out = "", codes = [];
    for (let i = start; i < end; ) {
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
        const start = cursor + 1, end2 = start + length;
        if (end2 > n) break;
        if (tag === 84) rows.set(id, utf8Decode(bytes, start, end2));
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
    function runWhenAllowed(start) {
      const tag = "motchill-context-v1";
      let started = false, pending = "", retry = null;
      const begin = () => {
        if (started) return;
        started = true;
        clearInterval(retry);
        pending = "";
        start();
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

  // motchill/lib/translations.js
  function startMotchillTranslations(sites2, controller, options = {}) {
    if (window.top !== window) return null;
    const labels = Object.freeze({ vietsub: "Vietsub", "long-tieng": "L\u1ED3ng ti\u1EBFng", "thuyet-minh": "Thuy\u1EBFt minh" });
    let component = null;
    let generation = 0;
    let busy = false;
    let signature = "";
    let destroyed = false;
    const pendingLookups = /* @__PURE__ */ new Set();
    const style = document.createElement("style");
    style.dataset.mcTranslationStyle = "1";
    style.textContent = ".mc-translations{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:10px 0;padding:10px 12px;border:1px solid #444;border-radius:7px;background:#181818;color:#eee;font:14px/1.4 sans-serif}.mc-translations button{padding:8px 12px;min-height:38px;border:1px solid #777;border-radius:6px;background:#303030;color:#fff;font:inherit;cursor:pointer}.mc-translations button:disabled{opacity:.6;cursor:wait}.mc-translation-status{flex-basis:100%;font-size:13px}.mc-translations[hidden]{display:none!important}";
    const provider = (label) => sites2.normalize(label).replace(/(?:^|-)(?:vietsub|phu-de|long-tieng|thuyet-minh)(?=-|$)/g, "-").replace(/^server-/, "").replace(/^-+|-+$/g, "");
    function snapshot() {
      const doc = controller.getDocument?.() || document;
      const page = controller.page;
      if (!page?.episodeKey || !labels[page.language]) return null;
      const detail = sites2.readDetail(doc, page.url);
      if (!detail || !sites2.sameFilm(page, detail)) return null;
      const variants = /* @__PURE__ */ new Map();
      for (const ep of detail.episodes || []) {
        if (!labels[ep.language] || ep.language === page.language) continue;
        const target = sites2.url(ep.url, page.url);
        if (!target || target.origin !== location.origin || !sites2.route(target.href, page.family)) continue;
        const list = variants.get(ep.language) || [];
        list.push({ ...ep, url: target.href });
        variants.set(ep.language, list);
      }
      const choices = controller.players?.serverChoices(doc, page.family, controller.media) || [];
      const selected = choices.filter((choice) => choice.selected || choice.matchesMedia);
      const current2 = controller.players?.chosenServer?.(doc, page.family, controller.media) || (selected.length === 1 ? selected[0] : null);
      const serverVariants = /* @__PURE__ */ new Map();
      for (const server of choices) {
        const language = sites2.translationKey(server.label);
        if (!language || language === page.language) continue;
        const list = serverVariants.get(language) || [];
        list.push({
          url: page.url,
          path: page.path,
          episode: page.episode,
          episodeKey: page.episodeKey,
          language,
          serverKey: server.key,
          provider: provider(server.label)
        });
        serverVariants.set(language, list);
      }
      for (const [language, entries] of serverVariants)
        variants.set(language, [...entries, ...variants.get(language) || []]);
      return { page, doc, variants, currentProvider: current2 ? provider(current2.label) : "" };
    }
    function lookupProgress(target) {
      if (destroyed) return Promise.resolve({ status: "cancelled" });
      return lookupMotchillHistoryProgress(target, { ...options, pending: pendingLookups });
    }
    function message(text2) {
      if (!component) return;
      let status = component.querySelector(".mc-translation-status");
      if (!status) {
        status = document.createElement("div");
        status.className = "mc-translation-status";
        status.setAttribute("role", "status");
        component.append(status);
      }
      status.textContent = text2;
    }
    async function select(language) {
      if (destroyed || busy) return false;
      if ((controller.activeMachine || controller.machine)?.busy) {
        message("\u0110ang chuy\u1EC3n t\u1EADp, vui l\xF2ng \u0111\u1EE3i player s\u1EB5n s\xE0ng.");
        return false;
      }
      const state = snapshot();
      if (!state || language === state.page.language || !state.variants.has(language)) return false;
      const entries = state.variants.get(language);
      const matching = entries.filter((ep) => ep.episodeKey === state.page.episodeKey);
      const episode = state.currentProvider && matching.find((ep) => ep.serverKey && ep.provider === state.currentProvider) || matching.find((ep) => ep.serverKey) || matching[0];
      if (!episode) {
        message(`B\u1EA3n ${labels[language]} ch\u01B0a c\xF3 ${state.page.episode || "t\u1EADp \u0111ang xem"}.`);
        return false;
      }
      const epoch = generation;
      const oldUrl = state.page.url;
      const fallback = {
        position: Number(controller.media?.currentTime) || 0,
        duration: Number(controller.media?.duration) || 0
      };
      const target = { ...state.page, ...episode, language };
      busy = true;
      component?.querySelectorAll("button").forEach((button) => {
        button.disabled = true;
      });
      message(`\u0110ang chuy\u1EC3n sang ${labels[language]}\u2026`);
      document.dispatchEvent(new Event("mc-before-server-change"));
      try {
        const stored = await lookupProgress(target);
        if (epoch !== generation || controller.page?.url !== oldUrl || controller.page?.episodeKey !== state.page.episodeKey)
          return false;
        if ((controller.activeMachine || controller.machine)?.busy) {
          message("\u0110ang chuy\u1EC3n t\u1EADp, vui l\xF2ng \u0111\u1EE3i player s\u1EB5n s\xE0ng.");
          return false;
        }
        if (!["found", "missing", "unavailable"].includes(stored.status)) {
          if (stored.status !== "cancelled")
            message("Ch\u01B0a \u0111\u1ECDc \u0111\u01B0\u1EE3c l\u1ECBch s\u1EED c\u1EE7a b\u1EA3n d\u1ECBch. H\xE3y b\u1EA5m b\u1EA3n d\u1ECBch \u0111\u1EC3 th\u1EED l\u1EA1i; v\u1EABn gi\u1EEF t\u1EADp \u0111ang xem.");
          return false;
        }
        const resume = stored.status === "found" ? stored.value : fallback;
        const changed = await controller.switchTarget(target, {
          reason: "translation",
          resume,
          serverKey: episode.serverKey
        });
        if (epoch === generation)
          message(
            changed ? `\u0110\xE3 chuy\u1EC3n sang ${labels[language]}.` : `Kh\xF4ng chuy\u1EC3n \u0111\u01B0\u1EE3c sang ${labels[language]}. B\u1EA1n c\xF3 th\u1EC3 th\u1EED l\u1EA1i.`
          );
        return !!changed;
      } catch (_) {
        if (epoch === generation) message(`Kh\xF4ng chuy\u1EC3n \u0111\u01B0\u1EE3c sang ${labels[language]}. B\u1EA1n c\xF3 th\u1EC3 th\u1EED l\u1EA1i.`);
        return false;
      } finally {
        if (epoch === generation) {
          busy = false;
          signature = "";
          render();
        }
      }
    }
    function render() {
      if (destroyed) return;
      const styleHost = document.head || document.documentElement;
      if (!styleHost) return;
      if (!style.isConnected) styleHost.append(style);
      const state = snapshot();
      const anchor = controller.players?.serverContainer(document);
      const key = state ? [
        state.page.url,
        state.page.language,
        state.currentProvider,
        ...[...state.variants].map(
          ([lang, eps]) => lang + ":" + eps.map((ep) => [ep.url, ep.serverKey || ""].join("@")).join(",")
        )
      ].join("|") : "";
      if (!state?.variants.size || !anchor?.isConnected) {
        if (component) {
          component.remove();
          component = null;
          generation++;
          busy = false;
        }
        signature = "";
        return;
      }
      if (signature && key !== signature) {
        generation++;
        busy = false;
      }
      if (!component) {
        component = document.createElement("section");
        component.className = "mc-translations";
        component.setAttribute("aria-label", "Chuy\u1EC3n b\u1EA3n d\u1ECBch");
      }
      if (component.previousElementSibling !== anchor) anchor.after(component);
      if (key === signature) return;
      signature = key;
      const existingMessage = component.querySelector(".mc-translation-status")?.textContent || "";
      component.replaceChildren();
      const title = document.createElement("span");
      title.textContent = "Chuy\u1EC3n b\u1EA3n d\u1ECBch:";
      component.append(title);
      for (const language of Object.keys(labels)) {
        if (!state.variants.has(language)) continue;
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = labels[language];
        button.disabled = busy;
        button.dataset.language = language;
        button.addEventListener("click", () => select(language));
        component.append(button);
      }
      if (existingMessage) message(existingMessage);
    }
    const pageChanged = () => {
      component?.querySelector(".mc-translation-status")?.remove();
      generation++;
      busy = false;
      signature = "";
      render();
    };
    document.addEventListener("mc-episode-changed", pageChanged);
    document.addEventListener("mc-player-controls-updated", render);
    addEventListener("popstate", pageChanged);
    const interval = setInterval(render, 1e3);
    if (document.documentElement) render();
    else document.addEventListener("DOMContentLoaded", render, { once: true });
    return {
      render,
      select,
      snapshot,
      lookupProgress,
      destroy() {
        destroyed = true;
        generation++;
        busy = false;
        clearInterval(interval);
        document.removeEventListener("DOMContentLoaded", render);
        document.removeEventListener("mc-episode-changed", pageChanged);
        document.removeEventListener("mc-player-controls-updated", render);
        removeEventListener("popstate", pageChanged);
        for (const cancel of [...pendingLookups]) cancel();
        component?.remove();
        style.remove();
      }
    };
  }

  // motchill/gestures/entry.js
  var WATCH_PATH = /^\/(?:xem-phim|xem|phim|tap-phim|phim-le|play)\//;
  var sites = createMotchillSites();
  runFamily(window, ownership(sites, "gestures"), () => {
    const page = typeof unsafeWindow === "undefined" ? window : unsafeWindow;
    if (window.parent !== window || sites.route(location.href) || WATCH_PATH.test(location.pathname))
      observeHlsOwners(page);
    sites.runWhenAllowed(() => {
      const controller = startMotchillPlayerController(sites);
      startMotchillTranslations(sites, controller);
    });
  });
})();
