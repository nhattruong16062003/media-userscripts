// ==UserScript==
// @name         Motchill - chặn quảng cáo + tối ưu mạng
// @namespace    motchill-noads
// @version      7.2.0
// @author       zic
// @description  Chặn quảng cáo trên Motchill (mọi tên miền, cả bản WordPress lẫn bản Next.js) và tắt chia sẻ P2P để phim chỉ tải từ máy chủ.
// @homepageURL  https://github.com/nhattruong16062003/media-userscripts/tree/main/motchill
// @supportURL   https://github.com/nhattruong16062003/media-userscripts/issues
// @downloadURL  https://raw.githubusercontent.com/nhattruong16062003/media-userscripts/refs/heads/main/motchill/noads/motchill-noads.user.js
// @updateURL    https://raw.githubusercontent.com/nhattruong16062003/media-userscripts/refs/heads/main/motchill/noads/motchill-noads.user.js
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
// @inject-into  page
// @grant        none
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

  // shared/navigation/guard.js
  function navigationKind(value, base) {
    try {
      const url2 = new URL(value, base);
      if (["http:", "https:"].includes(url2.protocol))
        return url2.origin === new URL(base).origin ? "internal" : "external";
      if (["mailto:", "tel:"].includes(url2.protocol)) return "external";
    } catch {
    }
    return "blocked";
  }
  function confirmExternal(win, url2, trusted, confirm = (message) => win.confirm(message)) {
    if (!trusted || win.parent !== win || navigationKind(url2, win.location.href) !== "external") return false;
    try {
      return confirm("M\u1EDF li\xEAn k\u1EBFt b\xEAn ngo\xE0i?\n" + String(url2).slice(0, 300)) === true;
    } catch {
      return false;
    }
  }
  function protectMediaFrame(frame) {
    const doc = frame?.ownerDocument, base = doc?.location?.href;
    if (!base || frame.tagName !== "IFRAME") return false;
    let url2;
    try {
      url2 = new URL(frame.getAttribute("src"), base);
    } catch {
      return false;
    }
    if (!["http:", "https:"].includes(url2.protocol) || url2.origin === doc.location.origin) return false;
    const had = frame.hasAttribute("sandbox");
    const tokens = had ? (frame.getAttribute("sandbox") || "").split(/\s+/).filter(Boolean) : ["allow-scripts", "allow-same-origin", "allow-forms", "allow-presentation", "allow-orientation-lock"];
    const forbidden = /* @__PURE__ */ new Set([
      "allow-popups",
      "allow-popups-to-escape-sandbox",
      "allow-top-navigation",
      "allow-top-navigation-by-user-activation",
      "allow-top-navigation-to-custom-protocols"
    ]);
    const sandbox = tokens.filter((t) => !forbidden.has(t.toLowerCase())).join(" ");
    if (frame.getAttribute("sandbox") !== sandbox) frame.setAttribute("sandbox", sandbox);
    return true;
  }
  function isNewWindowTarget(target) {
    const normalized = String(target || "").trim().toLowerCase();
    return !!normalized && !["_self", "_parent", "_top"].includes(normalized);
  }
  function isBlankFrame(frame) {
    if (!frame || frame.tagName !== "IFRAME") return false;
    if (frame.hasAttribute("srcdoc")) return true;
    if (!frame.hasAttribute("src")) return true;
    const raw = (frame.getAttribute("src") || "").trim();
    return !raw || /^about:blank(?:[?#]|$)/i.test(raw);
  }
  function installNavigationGuard(win, page = win, { isMediaFrame = () => false } = {}) {
    const doc = win.document;
    const originalOpen = page.open, originalConfirm = page.confirm;
    let disposed = false, approved = null;
    const restores = [];
    const exposeTo = (fn, target = page) => {
      try {
        return typeof exportFunction === "function" ? exportFunction(fn, target) : fn;
      } catch {
        return fn;
      }
    };
    const open = () => null;
    const exposedOpen = exposeTo(open, page);
    let openDescriptor;
    try {
      openDescriptor = Object.getOwnPropertyDescriptor(page, "open");
      Object.defineProperty(page, "open", {
        configurable: true,
        enumerable: openDescriptor?.enumerable ?? true,
        get: exposeTo(() => exposedOpen, page),
        set: exposeTo(() => {
        }, page)
      });
    } catch {
    }
    const stop = (event) => {
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    const allowed = (url2, trusted) => confirmExternal(win, url2, trusted, (message) => Reflect.apply(originalConfirm, page, [message]));
    const resolveBase = (targetWin) => {
      try {
        const href = targetWin?.location?.href;
        if (href && /^https?:/i.test(href)) return href;
      } catch {
      }
      return win.location.href;
    };
    const baseTargetOf = (node) => {
      try {
        return node?.ownerDocument?.querySelector?.("base[target]")?.getAttribute?.("target") || "";
      } catch {
        return "";
      }
    };
    function shouldBlockProgrammaticAnchor(anchor, targetWin) {
      const target = anchor?.getAttribute?.("target") || anchor?.target || "" || baseTargetOf(anchor);
      if (isNewWindowTarget(target)) return true;
      const hasHref = anchor?.hasAttribute ? anchor.hasAttribute("href") : Boolean(anchor?.href);
      if (!hasHref) return false;
      const raw = anchor?.getAttribute ? anchor.getAttribute("href") || "" : anchor?.href || "";
      const trimmed = raw.trim();
      if (!trimmed || trimmed.startsWith("#")) return false;
      if (/^\s*javascript:/i.test(raw)) return false;
      if (/^about:/i.test(trimmed)) return true;
      const baseHref = resolveBase(targetWin);
      const docBase = anchor?.baseURI && /^https?:/i.test(anchor.baseURI) ? anchor.baseURI : baseHref;
      let url2;
      try {
        url2 = new URL(raw, docBase);
      } catch {
        return true;
      }
      return navigationKind(url2.href, baseHref) !== "internal";
    }
    function shouldBlockForm(form, submitter, targetWin, trusted = false) {
      const baseHref = resolveBase(targetWin);
      const subTarget = submitter?.getAttribute?.("formtarget") || (typeof submitter?.formTarget === "string" ? submitter.formTarget : "");
      const formTarget = form?.getAttribute ? form.getAttribute("target") || "" : typeof form?.target === "string" ? form.target : "";
      const target = subTarget || formTarget || baseTargetOf(form);
      if (!trusted && isNewWindowTarget(target)) return true;
      const rawAction = submitter?.getAttribute?.("formaction") || (form?.getAttribute ? form.getAttribute("action") : form?.action) || "";
      const trimmed = rawAction.trim();
      if (!trimmed) {
        const ownHref = form?.ownerDocument?.location?.href || targetWin?.location?.href || "";
        return navigationKind(ownHref, baseHref) !== "internal";
      }
      if (/^about:/i.test(trimmed)) return true;
      const docBase = form?.baseURI && /^https?:/i.test(form.baseURI) ? form.baseURI : baseHref;
      let url2;
      try {
        url2 = new URL(trimmed, docBase);
      } catch {
        return true;
      }
      return navigationKind(url2.href, baseHref) !== "internal";
    }
    function handleClick(event, targetWin, allowConfirm) {
      if (disposed) return;
      if (event.type === "auxclick" && event.button !== 1) return;
      const anchor = event.composedPath?.().find((node) => node?.matches?.("a[href],area[href]")) || event.target?.closest?.("a[href],area[href]");
      if (!anchor) return;
      const raw = anchor.getAttribute("href") || "";
      const effectiveTarget = anchor.target || baseTargetOf(anchor);
      if (/^\s*javascript:/i.test(raw)) {
        if (!event.isTrusted && isNewWindowTarget(effectiveTarget)) {
          stop(event);
          return;
        }
        event.preventDefault();
        return;
      }
      const baseHref = resolveBase(targetWin);
      const docBase = anchor.baseURI && /^https?:/i.test(anchor.baseURI) ? anchor.baseURI : baseHref;
      let url2;
      try {
        url2 = new URL(raw, docBase);
      } catch {
        stop(event);
        return;
      }
      if (navigationKind(url2.href, baseHref) === "internal") {
        if (!event.isTrusted && isNewWindowTarget(effectiveTarget)) stop(event);
        return;
      }
      stop(event);
      if (!allowConfirm || !allowed(url2.href, event.isTrusted)) return;
      approved = url2.href;
      try {
        if (event.type === "auxclick" || effectiveTarget && effectiveTarget.toLowerCase() !== "_self")
          Reflect.apply(originalOpen, page, [url2.href, "_blank", "noopener,noreferrer"]);
        else page.location.assign(url2.href);
      } finally {
        approved = null;
      }
    }
    function patchMethod(targetWin, proto, key, makeWrapper, trackRestore) {
      if (!proto) return;
      let orig, ownDesc;
      try {
        orig = proto[key];
        ownDesc = Object.getOwnPropertyDescriptor(proto, key);
      } catch {
        return;
      }
      if (typeof orig !== "function") return;
      if (ownDesc && !ownDesc.configurable && !ownDesc.writable) return;
      const wrapped = exposeTo(makeWrapper(orig), targetWin);
      try {
        if (!ownDesc || ownDesc.configurable) {
          Object.defineProperty(proto, key, {
            configurable: true,
            enumerable: ownDesc ? ownDesc.enumerable : false,
            writable: true,
            value: wrapped
          });
        } else {
          proto[key] = wrapped;
        }
        if (trackRestore) {
          restores.push(() => {
            try {
              if (proto[key] !== wrapped) return;
              if (ownDesc) Object.defineProperty(proto, key, ownDesc);
              else delete proto[key];
            } catch {
            }
          });
        }
      } catch {
      }
    }
    const guardedOpens = /* @__PURE__ */ new WeakSet();
    const guardedProtos = /* @__PURE__ */ new WeakSet();
    const guardedDocs = /* @__PURE__ */ new WeakSet();
    function installProtoGuards(targetWin, trackRestore) {
      const htmlElemProto = targetWin.HTMLElement?.prototype;
      const anchorProto = targetWin.HTMLAnchorElement?.prototype;
      const areaProto = targetWin.HTMLAreaElement?.prototype;
      const formProto = targetWin.HTMLFormElement?.prototype;
      const makeClick = (orig) => function(...args) {
        const anchor = !disposed && (this?.tagName === "A" || this?.tagName === "AREA" ? this : this?.closest?.("a,area"));
        if (anchor && shouldBlockProgrammaticAnchor(anchor, targetWin)) return;
        return Reflect.apply(orig, this, args);
      };
      if (htmlElemProto && typeof htmlElemProto.click === "function") {
        patchMethod(targetWin, htmlElemProto, "click", makeClick, trackRestore);
        if (anchorProto && Object.prototype.hasOwnProperty.call(anchorProto, "click")) {
          patchMethod(targetWin, anchorProto, "click", makeClick, trackRestore);
        }
      } else if (anchorProto) {
        patchMethod(targetWin, anchorProto, "click", makeClick, trackRestore);
      }
      const makeAnchorDispatch = (orig) => function(...args) {
        const event = args[0];
        if (!disposed && (event?.type === "click" || event?.type === "auxclick")) {
          const anchor = this?.tagName === "A" || this?.tagName === "AREA" ? this : this?.closest?.("a,area");
          if (anchor && shouldBlockProgrammaticAnchor(anchor, targetWin)) return false;
        }
        return Reflect.apply(orig, this, args);
      };
      patchMethod(targetWin, htmlElemProto, "dispatchEvent", makeAnchorDispatch, trackRestore);
      patchMethod(targetWin, anchorProto, "dispatchEvent", makeAnchorDispatch, trackRestore);
      patchMethod(targetWin, areaProto, "dispatchEvent", makeAnchorDispatch, trackRestore);
      patchMethod(
        targetWin,
        formProto,
        "submit",
        (orig) => function(...args) {
          if (!disposed && shouldBlockForm(this, null, targetWin, false)) return;
          return Reflect.apply(orig, this, args);
        },
        trackRestore
      );
      patchMethod(
        targetWin,
        formProto,
        "requestSubmit",
        (orig) => function(...args) {
          if (!disposed && shouldBlockForm(this, args[0], targetWin, false)) return;
          return Reflect.apply(orig, this, args);
        },
        trackRestore
      );
      patchMethod(
        targetWin,
        formProto,
        "dispatchEvent",
        (orig) => function(...args) {
          const event = args[0];
          if (!disposed && event?.type === "submit" && shouldBlockForm(this, event?.submitter, targetWin, false))
            return false;
          return Reflect.apply(orig, this, args);
        },
        trackRestore
      );
      const collectBlankFrames = (node, out) => {
        if (disposed || !node || node.nodeType !== 1 && node.nodeType !== 11) return;
        if (isBlankFrame(node)) {
          out.push(node);
          return;
        }
        if (node.tagName === "IFRAME" || !node.firstElementChild) return;
        if (typeof node.querySelectorAll === "function") {
          for (const frame of node.querySelectorAll("iframe")) if (isBlankFrame(frame)) out.push(frame);
        }
      };
      const guardFrames = (frames) => {
        for (const frame of frames) {
          if (frame.isConnected && isBlankFrame(frame))
            try {
              const child = frame.contentWindow;
              if (child) guardChildWindow(child);
            } catch {
            }
        }
      };
      const nodeProto = targetWin.Node?.prototype, elemProto = targetWin.Element?.prototype;
      for (const key of ["appendChild", "insertBefore"]) {
        patchMethod(
          targetWin,
          nodeProto,
          key,
          (orig) => function(...args) {
            const frames = [];
            if (!disposed && args[0]) collectBlankFrames(args[0], frames);
            const res = Reflect.apply(orig, this, args);
            if (!disposed && frames.length) guardFrames(frames);
            return res;
          },
          trackRestore
        );
      }
      for (const key of ["append", "prepend", "before", "after", "replaceWith", "replaceChildren"]) {
        patchMethod(
          targetWin,
          elemProto,
          key,
          (orig) => function(...args) {
            const frames = [];
            if (!disposed) {
              for (const arg of args) if (arg && typeof arg === "object") collectBlankFrames(arg, frames);
            }
            const res = Reflect.apply(orig, this, args);
            if (!disposed && frames.length) guardFrames(frames);
            return res;
          },
          trackRestore
        );
      }
      patchMethod(
        targetWin,
        elemProto,
        "insertAdjacentElement",
        (orig) => function(...args) {
          const frames = [];
          if (!disposed && args[1]) collectBlankFrames(args[1], frames);
          const res = Reflect.apply(orig, this, args);
          if (!disposed && frames.length) guardFrames(frames);
          return res;
        },
        trackRestore
      );
      const iframeProto = targetWin.HTMLIFrameElement?.prototype;
      if (iframeProto) {
        for (const prop of ["contentWindow", "contentDocument"]) {
          let desc;
          try {
            desc = Object.getOwnPropertyDescriptor(iframeProto, prop);
          } catch {
            continue;
          }
          if (!desc || typeof desc.get !== "function" || !desc.configurable) continue;
          const origGet = desc.get;
          const wrappedGet = exposeTo(function() {
            const val = Reflect.apply(origGet, this, []);
            if (!disposed && val) {
              const child = prop === "contentDocument" ? val.defaultView : val;
              if (child) guardChildWindow(child);
            }
            return val;
          }, targetWin);
          try {
            Object.defineProperty(iframeProto, prop, {
              configurable: true,
              enumerable: desc.enumerable,
              get: wrappedGet,
              set: desc.set
            });
            if (trackRestore) {
              restores.push(() => {
                try {
                  if (Object.getOwnPropertyDescriptor(iframeProto, prop)?.get === wrappedGet)
                    Object.defineProperty(iframeProto, prop, desc);
                } catch {
                }
              });
            }
          } catch {
          }
        }
      }
    }
    function guardChildWindow(candidate) {
      if (disposed || !candidate) return;
      let raw;
      try {
        raw = candidate.wrappedJSObject || candidate;
      } catch {
        raw = candidate;
      }
      if (!raw || raw === win || raw === page) return;
      let currentOpen, childDoc, protoKey;
      try {
        childDoc = raw.document;
        void raw.location.href;
        currentOpen = raw.open;
        protoKey = raw.HTMLElement?.prototype || raw.HTMLAnchorElement?.prototype || raw.Window;
      } catch {
        return;
      }
      if (!currentOpen || !guardedOpens.has(currentOpen)) {
        const origChildOpen = currentOpen;
        const childOpen = exposeTo((...args) => {
          if (disposed && typeof origChildOpen === "function") return Reflect.apply(origChildOpen, raw, args);
          return null;
        }, raw);
        guardedOpens.add(childOpen);
        try {
          const desc = Object.getOwnPropertyDescriptor(raw, "open");
          Object.defineProperty(raw, "open", {
            configurable: true,
            enumerable: desc?.enumerable ?? true,
            get: exposeTo(() => childOpen, raw),
            set: exposeTo(() => {
            }, raw)
          });
        } catch {
        }
      }
      if (protoKey && !guardedProtos.has(protoKey)) {
        guardedProtos.add(protoKey);
        installProtoGuards(raw, false);
      }
      if (childDoc && !guardedDocs.has(childDoc)) {
        guardedDocs.add(childDoc);
        const childClick = exposeTo((event) => handleClick(event, raw, false), raw);
        const childSubmit = exposeTo((event) => {
          if (!disposed && shouldBlockForm(event.target, event.submitter, raw, false)) stop(event);
        }, raw);
        try {
          raw.addEventListener("click", childClick, true);
          raw.addEventListener("auxclick", childClick, true);
          raw.addEventListener("submit", childSubmit, true);
        } catch {
        }
      }
    }
    const click = (event) => handleClick(event, win, true);
    const submit = (event) => {
      if (!disposed && shouldBlockForm(event.target, event.submitter, win, event.isTrusted)) stop(event);
    };
    win.addEventListener("click", click, true);
    win.addEventListener("auxclick", click, true);
    win.addEventListener("submit", submit, true);
    installProtoGuards(page, true);
    const navigate = (event) => {
      if (event.navigationType === "traverse" || !event.cancelable || !event.destination?.url) return;
      const url2 = event.destination.url;
      if (url2 === approved || navigationKind(url2, win.location.href) === "internal") return;
      event.preventDefault();
    };
    page.navigation?.addEventListener?.("navigate", navigate);
    const scan = () => {
      if (disposed) return;
      for (const frame of doc.querySelectorAll("iframe")) {
        if (isBlankFrame(frame)) {
          try {
            const child = frame.contentWindow;
            if (child) guardChildWindow(child);
          } catch {
          }
          continue;
        }
        if (frame.hasAttribute("src")) {
          try {
            if (isMediaFrame(frame)) protectMediaFrame(frame);
          } catch {
          }
        }
      }
    };
    const observer = new win.MutationObserver(scan);
    observer.observe(doc, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["src", "srcdoc", "sandbox"]
    });
    scan();
    const dispose = () => {
      if (disposed) return;
      disposed = true;
      observer.disconnect();
      win.removeEventListener("click", click, true);
      win.removeEventListener("auxclick", click, true);
      win.removeEventListener("submit", submit, true);
      page.navigation?.removeEventListener?.("navigate", navigate);
      try {
        if (page.open === exposedOpen) {
          if (openDescriptor) Object.defineProperty(page, "open", openDescriptor);
          else {
            delete page.open;
            page.open = originalOpen;
          }
        }
      } catch {
      }
      while (restores.length) restores.pop()();
    };
    win.addEventListener("pagehide", (event) => {
      if (!event.persisted) dispose();
    });
    return { dispose };
  }

  // motchill/lib/ownership.js
  var ownership = (sites2, feature) => ({
    family: "motchill",
    feature,
    isSiteURL: (value) => sites2.isMotchill(sites2.url(value)?.hostname || ""),
    isFrameURL: (value) => sites2.knownEmbedPage(value),
    isFrameOrigin: (value) => sites2.embedHosts.has(sites2.url(value)?.hostname)
  });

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

  // motchill/noads/player-ads.js
  var AD_RELAYS = [
    {
      // DooPlay: motchillkd.online/wp-content/ADS/embed-tvc.html?embed=… (trước 2026-12-22: /tvc-embed.html).
      path: /\/(?:tvc-embed|embed-tvc)\.html$/i,
      ad: '#tvc-container > video#tvc-video[src*="/wp-content/ADS/"]',
      movie: "#movie-container > iframe#movie-frame",
      isTrusted(sites2) {
        const embed = sites2.url(new URLSearchParams(location.search).get("embed"));
        return !!embed && (sites2.embedHosts.has(embed.hostname) || sites2.isMotchill(embed.hostname));
      }
    },
    {
      // motchillhd.io: api.phimhay.lat/player.
      path: /^\/player\/?$/,
      ad: "#tvc-embed > video#tvc-video",
      movie: "iframe#embed-frame",
      isTrusted: () => location.hostname === "api.phimhay.lat"
    }
  ];
  function skipRelayAd(sites2) {
    const relay = AD_RELAYS.find(({ path, isTrusted }) => path.test(location.pathname) && isTrusted(sites2));
    if (!relay) return;
    const finished = /* @__PURE__ */ new WeakSet();
    const skip = () => {
      const ad = document.querySelector(relay.ad);
      if (!ad || finished.has(ad) || !document.querySelector(relay.movie)) return;
      finished.add(ad);
      const silence = () => {
        ad.muted = true;
        ad.pause();
      };
      silence();
      ad.addEventListener("play", silence);
      ad.dispatchEvent(new Event("ended"));
    };
    const watch = () => {
      skip();
      new MutationObserver(skip).observe(document.documentElement, { childList: true, subtree: true });
    };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", watch, { once: true });
    else watch();
  }
  function blockKnownEmbedAds(sites2, { addStyle: addStyle2, blockVideoAds }) {
    if (blockVideoAds) skipRelayAd(sites2);
    const match = location.pathname.match(/^\/embed\/(\d+)\/(\d+)\/?$/);
    if (!match) return;
    const descriptor = Object.getOwnPropertyDescriptor(window, "__EMBED_DATA__");
    if (descriptor && (!descriptor.configurable || descriptor.get || descriptor.set)) return;
    function sanitize(value) {
      const endpoint = sites2.url(value?.ads?.endpoint);
      if (!value || Number(value.siteId) !== Number(match[1]) || Number(value.videoSourceId) !== Number(match[2]) || typeof value.embedToken !== "string" || !value.embedToken || !value.availability || !Array.isArray(value.ads?.types) || endpoint?.pathname !== "/api/v1/public/normal-ads")
        return value;
      try {
        if (blockVideoAds || !value.ads.types.includes("tvc_mp4")) value.ads.endpoint = "";
        else value.ads.types = ["tvc_mp4"];
      } catch (e) {
        return value;
      }
      addStyle2("#ad-poster,#ad-pause,#ad-overlay,#ad-watermark,#ad-textlink { display: none !important; }");
      return value;
    }
    let data = sanitize(descriptor?.value);
    Object.defineProperty(window, "__EMBED_DATA__", {
      configurable: true,
      enumerable: descriptor?.enumerable ?? true,
      get() {
        return data;
      },
      set(value) {
        data = sanitize(value);
      }
    });
  }
  function disableVideoAds() {
    const wrappedApis = /* @__PURE__ */ new WeakSet();
    function wrap(fn) {
      if (typeof fn !== "function") return fn;
      return new Proxy(fn, {
        apply(target, thisArg, args) {
          const api = Reflect.apply(target, thisArg, args);
          if (api && typeof api.setup === "function" && !wrappedApis.has(api)) {
            const setup = api.setup;
            api.setup = function(config, ...rest) {
              if (config) delete config.advertising;
              return setup.call(this, config, ...rest);
            };
            wrappedApis.add(api);
          }
          return api;
        }
      });
    }
    let jw = wrap(window.jwplayer);
    Object.defineProperty(window, "jwplayer", {
      configurable: true,
      get() {
        return jw;
      },
      set(value) {
        jw = wrap(value);
      }
    });
  }

  // motchill/noads/entry.js
  var DISABLE_P2P = true;
  var BLOCK_VIDEO_ADS = true;
  var FUTURE = "9999999999999";
  var sites = createMotchillSites();
  runFamily(window, ownership(sites, "noads"), () => sites.runWhenAllowed(start));
  function start() {
    installNavigationGuard(window, window, { isMediaFrame: (frame) => sites.knownEmbedPage(frame.src) });
    const steps = [
      primeAdState,
      () => blockKnownEmbedAds(sites, { addStyle, blockVideoAds: BLOCK_VIDEO_ADS }),
      BLOCK_VIDEO_ADS && disableVideoAds,
      DISABLE_P2P && disableP2P
    ];
    for (const step of steps.filter(Boolean)) {
      try {
        step();
      } catch (e) {
      }
    }
    hideSiteAds();
  }
  function hideSiteAds() {
    const applied = /* @__PURE__ */ new Set();
    const apply = () => {
      const { id, ads } = sites.adapter();
      if (applied.has(id)) return;
      applied.add(id);
      ads.prepare?.();
      if (ads.css) addStyle(ads.css);
    };
    apply();
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", apply, { once: true });
    new MutationObserver(apply).observe(document, { childList: true, subtree: true });
  }
  function primeAdState() {
    function set(area, key, value) {
      try {
        window[area].setItem(key, value);
      } catch (e) {
      }
    }
    for (const key of [
      "mobile_pageVisitedTime",
      "desktop_pageVisitedTime",
      "vast_ad_last_shown",
      "popup-ads-last-shown-ts",
      "click_last_ad",
      "ad-per-click-lock"
    ])
      set("sessionStorage", key, FUTURE);
    for (const key of ["motchill-hide-all-ads", "motchill-popup-ads-hidden"]) set("sessionStorage", key, "1");
    for (const key of ["popup-ads-init-count"]) set("sessionStorage", key, "999");
    set("localStorage", "plp_day", (/* @__PURE__ */ new Date()).toISOString().slice(0, 10));
    for (const key of ["plp_windowStart", "lastPopupTime", "shopeeLastShown"]) set("localStorage", key, FUTURE);
    set("localStorage", "plp_windowCount", "999");
    set("localStorage", "popupShown", "true");
    try {
      window.streamAdsLoaded = true;
    } catch (e) {
    }
    try {
      document.cookie = "popup_last_shown=" + FUTURE + "; path=/";
    } catch (e) {
    }
  }
  function disableP2P() {
    let p2pml = window.p2pml;
    Object.defineProperty(window, "p2pml", {
      configurable: true,
      get() {
        const engine = p2pml && p2pml.hlsjs && p2pml.hlsjs.Engine;
        if (engine) engine.isSupported = () => false;
        return p2pml;
      },
      set(value) {
        p2pml = value;
      }
    });
  }
  function addStyle(css) {
    const add = () => {
      const style = document.createElement("style");
      style.textContent = css;
      (document.head || document.documentElement).appendChild(style);
    };
    if (document.documentElement) add();
    else document.addEventListener("DOMContentLoaded", add);
  }
})();
