// ==UserScript==
// @name         RoPhim — Chặn quảng cáo
// @namespace    rophim-userscripts.local
// @version      1.1.0
// @author       zic
// @description  Chặn quảng cáo cho trang xem RoPhim.
// @homepageURL  https://github.com/nhattruong16062003/media-userscripts/tree/main/rophim
// @supportURL   https://github.com/nhattruong16062003/media-userscripts/issues
// @downloadURL  https://raw.githubusercontent.com/nhattruong16062003/media-userscripts/refs/heads/main/rophim/noads/rophim-noads.user.js
// @updateURL    https://raw.githubusercontent.com/nhattruong16062003/media-userscripts/refs/heads/main/rophim/noads/rophim-noads.user.js
// @include      /^https:\/\/(?:[a-z0-9-]+\.)*[a-z0-9-]*rophim[a-z0-9-]*(?:\.[a-z0-9-]+)+(?::\d+)?\//
// @match        https://player.phimapi.com/player/*
// @match        https://api.clubc.org/embed/*
// @match        https://dora.nobitayeuxuka.xyz/temp*
// @match        https://api.rophim10.ink/embed/*
// @match        https://drive.vrss.stream/drive/*
// @run-at       document-start
// @grant        unsafeWindow
// ==/UserScript==

(() => {
  // rophim/lib/core.js
  var FRAME_PROVIDERS = [
    { origin: "https://player.phimapi.com", match: "https://player.phimapi.com/player/*" },
    { origin: "https://api.clubc.org", match: "https://api.clubc.org/embed/*" },
    { origin: "https://dora.nobitayeuxuka.xyz", match: "https://dora.nobitayeuxuka.xyz/temp*" },
    {
      origin: "https://api.rophim10.ink",
      match: "https://api.rophim10.ink/embed/*",
      path: /^\/embed\/[1-9]\d*\/?$/
    },
    { origin: "https://drive.vrss.stream", match: "https://drive.vrss.stream/drive/*", path: /^\/drive\// }
  ];
  var FRAME_ORIGINS = new Set(FRAME_PROVIDERS.map(({ origin }) => origin));
  var ROPHIM_HOST = /(^|\.)[a-z\d-]*rophim[a-z\d-]*(?:\.[a-z\d-]+)+$/i;
  function isFrameURL(value) {
    const url = safeURL(value);
    if (!url) return false;
    const provider = FRAME_PROVIDERS.find(({ origin }) => origin === url.origin);
    if (provider) return !provider.path || provider.path.test(url.pathname);
    return ROPHIM_HOST.test(url.hostname) && /^\/embed\/\d+\/[1-9]\d*\/?$/.test(url.pathname);
  }
  function isFrameOrigin(value) {
    const url = safeURL(value);
    return !!url && (FRAME_ORIGINS.has(url.origin) || isFrameURL(value));
  }
  function safeURL(value, base) {
    if (typeof value !== "string" || !value.trim()) return null;
    try {
      const u = new URL(value, base);
      return u.protocol === "https:" && !u.username && !u.password ? u : null;
    } catch {
      return null;
    }
  }
  function isSiteOrigin(value) {
    const url = safeURL(value);
    return !!url && !FRAME_ORIGINS.has(url.origin) && !isFrameURL(value) && ROPHIM_HOST.test(url.hostname);
  }
  var normalize = (value) => String(value || "").normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
  var bounded = (value, max = 200) => String(value || "").slice(0, max);
  function diagnostic(doc, feature, state) {
    const node = doc.documentElement;
    if (node) node.dataset["rp" + feature[0].toUpperCase() + feature.slice(1)] = bounded(state, 160);
  }
  function watchDOM(win, callback) {
    let timer = 0;
    const schedule = () => {
      if (!timer)
        timer = win.setTimeout(() => {
          timer = 0;
          callback();
        }, 100);
    };
    const observer = new win.MutationObserver((records) => {
      if (records.some(
        (r) => !r.target.closest?.("[data-rp-ui]") && !(r.type === "attributes" && r.attributeName?.startsWith("data-rp"))
      ))
        schedule();
    });
    observer.observe(win.document, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["src", "class", "data-panel"]
    });
    return () => {
      observer.disconnect();
      win.clearTimeout(timer);
    };
  }

  // rophim/lib/identity.js
  var identityText = (value) => normalize(value).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/[^a-z0-9]+/g, " ").trim();
  function laneKey(value) {
    const text = identityText(value);
    if (["subtitle", "vietsub", "phu de", "phu de viet", "vs"].includes(text)) return "subtitle";
    if (["dubbed", "long tieng"].includes(text)) return "dubbed";
    if (["voiceover", "thuyet minh", "tm"].includes(text)) return "voiceover";
    return text;
  }
  function episodeKey(value) {
    const text = identityText(value);
    if (/^(full|tap full|trailer)$/.test(text)) return text === "trailer" ? "trailer" : "full";
    const number = text.match(/^(?:(?:tap|episode|ep) )?(\d+)(?: (\d+))?$/);
    return number ? String(Number(number[1])) + (number[2] ? "." + Number(number[2]) : "") : text;
  }
  function movieIdentity(movie = {}) {
    const type = movie.type === "movie" ? "movie" : movie.type === "series" ? "tv" : "";
    return {
      originalTitle: bounded(movie.origin_name || movie.originalTitle || ""),
      year: /^(19|20)\d{2}$/.test(String(movie.publish_year || movie.year)) ? String(movie.publish_year || movie.year) : "",
      mediaType: type,
      externalImdb: /^tt\d+$/.test(movie.imdb_id || "") ? movie.imdb_id : "",
      externalTmdb: type && /^\d+$/.test(String(movie.tmdb_id || "")) ? type + ":" + movie.tmdb_id : "",
      poster: bounded(movie.thumbnail || movie.poster || "", 2048)
    };
  }

  // rophim/lib/sites/adapter.js
  var WATCH_PREFIX = "/xem-phim/";
  function siteAutoNext(win) {
    try {
      return win.localStorage.getItem("autoNextEpisode") === "true";
    } catch {
      return false;
    }
  }
  var defineAdapter = (spec) => Object.freeze({
    pageLoads: false,
    autoNext: siteAutoNext,
    isWatch: (url) => url.pathname.startsWith(WATCH_PREFIX),
    filmSlug: (url) => url.pathname.slice(WATCH_PREFIX.length).replace(/\.\d+$/, "").replace(/-tap-\d+$/, ""),
    ...spec
  });

  // rophim/lib/sites/apiphim.js
  var WATCH = /^\/play\/([^/]+)\/([^/]+)\/?$/i;
  var cleanEpLabel = (node) => (node?.querySelector(".apx-episode-link__label")?.textContent || node?.dataset.episodeSlug || node?.textContent || "").replace(/,\s*đang phát$/i, "").trim();
  var formatEp = (raw) => /^\d+$/.test(raw) ? "T\u1EADp " + raw : raw;
  function activeServerButton(doc) {
    return doc.querySelector("[data-apx-server-button].is-active") || doc.querySelector('[data-apx-server-button][aria-selected="true"]') || doc.querySelector("[data-apx-server-button]");
  }
  function activePanel(doc, button) {
    const id = button?.getAttribute("data-apx-server-button");
    return id != null && doc.querySelector(`.apx-server-panel[data-apx-server-panel="${id}"]`) || doc.querySelector(".apx-server-panel.is-active") || doc.querySelector(".apx-server-panel") || doc;
  }
  var apiphim = defineAdapter({
    kind: "apiphim",
    pageLoads: true,
    isWatch: (url) => WATCH.test(url.pathname),
    filmSlug: (url) => url.pathname.match(WATCH)?.[1] || "",
    detect({ doc, url }) {
      const shell = doc.querySelector(".apx-player-shell, #player-wrapper");
      const hasApiphim = !!doc.querySelector(".apx-initial-playback, [data-apx-server-button], .apx-server-panel, .apx-episode-link") || [...doc.querySelectorAll("script[src],link[href]")].some(
        (el) => /\/plugins\/apiphim\/|\/themes\/(?:play|xemphim)\//.test(el.getAttribute("src") || el.getAttribute("href") || "")
      );
      if (!shell || !hasApiphim) return null;
      const frame = [...shell.querySelectorAll("iframe[src]")].find((node) => isFrameURL(node.src)) || null;
      if (frame) return { url, frame, shell };
      if (shell.querySelector(".jwplayer, video")) return { url, player: "#player-wrapper", shell };
      const initial = doc.querySelector(".apx-initial-playback[data-link]");
      return initial ? { url, frame: null, shell, initialLink: initial.dataset.link } : null;
    },
    playerBox: ({ shell }) => shell || null,
    context({ kind, url }, doc) {
      const slug = bounded(apiphim.filmSlug(url));
      const btn = activeServerButton(doc);
      const panel = activePanel(doc, btn);
      const links = [...panel.querySelectorAll('a.apx-episode-link[href*="/play/"]')];
      const active = links.find((a) => safeURL(a.getAttribute("href"), url.href)?.pathname.replace(/\/$/, "") === url.pathname.replace(/\/$/, "")) || links.find((a) => a.classList.contains("is-current") || a.getAttribute("aria-current") === "page") || doc.querySelector("a.apx-episode-link.is-current");
      const rawOg = doc.querySelector('meta[property="og:title"]')?.content || doc.title;
      const title = bounded(
        rawOg.replace(/^(?:Xem\s+)?Phim\s+/i, "").replace(/\s*\(\s*(?:19|20)\d{2}\s*\).*$/, "").replace(/\s*[–|-]\s*(?:ROPHIM|Rổ Phim|Tập\s+).*$/i, "").trim()
      );
      const year = rawOg.match(/\(\s*((?:19|20)\d{2})\s*\)/)?.[1] || doc.querySelector(".apx-hero-fact--year")?.textContent?.match(/\b((?:19|20)\d{2})\b/)?.[1] || "";
      const rawEp = cleanEpLabel(active) || url.pathname.match(WATCH)?.[2] || "";
      const episode = bounded(formatEp(rawEp));
      const lane = bounded(
        btn?.getAttribute("data-apx-server-label") || btn?.getAttribute("data-apx-translation-kind") || btn?.textContent?.trim() || "Vietsub"
      );
      const server = bounded(btn?.getAttribute("data-apx-provider") || "");
      return {
        source: kind,
        movie: slug,
        movieID: slug,
        title,
        episode,
        episodeID: bounded(url.pathname),
        season: title.match(/phần\s*(\d+)/i)?.[1] || "1",
        lane,
        server,
        url: url.origin + url.pathname,
        ...movieIdentity({
          type: /^full$/i.test(rawEp) ? "movie" : "series",
          year,
          poster: doc.querySelector('meta[property="og:image"]')?.content || ""
        })
      };
    },
    async nextURL({ url }, _context, win) {
      const doc = win.document;
      const panel = activePanel(doc, activeServerButton(doc));
      const links = [...panel.querySelectorAll('a.apx-episode-link[href*="/play/"]')];
      const cleanPath = (value) => value.replace(/\/$/, "");
      let index = links.findIndex((a) => cleanPath(safeURL(a.getAttribute("href"), url.href)?.pathname || "") === cleanPath(url.pathname));
      if (index < 0) index = links.findIndex((a) => a.classList.contains("is-current"));
      const next = index >= 0 ? safeURL(links[index + 1]?.getAttribute("href"), url.href) : null;
      return next && next.origin === url.origin && apiphim.isWatch(next) ? next.href : null;
    },
    async findEpisode(row, { doc, url, win }) {
      const wantedLane = laneKey(row.lane);
      const buttons = [...doc.querySelectorAll("[data-apx-server-button]")];
      const matchingButtons = buttons.filter((btn) => {
        const label = btn.getAttribute("data-apx-server-label") || btn.getAttribute("data-apx-translation-kind") || btn.textContent;
        return laneKey(label) === wantedLane;
      });
      const panels2 = (matchingButtons.length ? matchingButtons : buttons).map((btn) => activePanel(doc, btn));
      const seen = /* @__PURE__ */ new Set();
      const matches = [];
      for (const panel of panels2) {
        if (!panel || seen.has(panel)) continue;
        seen.add(panel);
        for (const link of panel.querySelectorAll('a.apx-episode-link[href*="/play/"]')) {
          if (episodeKey(cleanEpLabel(link)) === episodeKey(row.episode)) matches.push(link);
        }
      }
      const target = matches.length === 1 ? safeURL(matches[0].getAttribute("href"), url) : null;
      return target?.origin === win.location.origin ? { url: target.href, lane: row.lane } : null;
    }
  });

  // rophim/lib/sites/art-stage.js
  var WATCH2 = /^\/([a-z0-9-]+)-(tap-[^/]+|full)\.html$/i;
  var cleanEpText = (node) => (node?.textContent || "").replace(/^[▶►]\s*/, "").replace(/\s+/g, " ").trim();
  function readMovieLd(doc) {
    for (const script of doc.querySelectorAll('script[type="application/ld+json"]')) {
      try {
        const value = JSON.parse(script.textContent);
        const list = Array.isArray(value) ? value : value?.["@graph"] || [value];
        const movie = list.find((entry) => entry && ["Movie", "TVSeries"].includes(entry["@type"]));
        if (movie) return movie;
      } catch {
      }
    }
    return {};
  }
  function panelForLane(doc, lane) {
    const buttons = [...doc.querySelectorAll(".rp-srv-btn[data-srv-tab]")];
    const wanted = laneKey(lane);
    const match = buttons.find((btn) => laneKey(btn.dataset.srvName || btn.textContent) === wanted) || buttons.find((btn) => btn.classList.contains("is-active"));
    if (match?.dataset.srvTab) {
      const panel = doc.querySelector(`.rp-ep-panel[data-srv-panel="${match.dataset.srvTab}"]`);
      if (panel) return panel;
    }
    return doc.querySelector(".rp-ep-panel:not([hidden]), .rp-de-eps") || doc;
  }
  var artStage = defineAdapter({
    kind: "art-stage",
    pageLoads: true,
    isWatch: (url) => WATCH2.test(url.pathname),
    filmSlug: (url) => url.pathname.match(WATCH2)?.[1] || "",
    autoNext(win) {
      const btn = win.document.getElementById("autoNextBtn");
      if (btn) return btn.getAttribute("aria-pressed") === "true";
      try {
        return win.localStorage.getItem("autoNextEpisode") === "true";
      } catch {
        return false;
      }
    },
    detect({ doc, url }) {
      const root = doc.getElementById("watchRoot");
      const stage = doc.querySelector("#rpArtPlayer.rp-art-stage, .rp-art-stage");
      if (!root || !stage) return null;
      const frame = [...stage.querySelectorAll("iframe[src]")].find((node) => isFrameURL(node.src)) || null;
      return frame ? { url, frame, root, stage } : { url, player: "#rpArtPlayer", root, stage };
    },
    playerBox: ({ stage }) => stage?.closest(".rp-player-ratio") || stage || null,
    context({ kind, url, root, stage }, doc) {
      const ld = readMovieLd(doc);
      const movie = bounded(root.dataset.slug || artStage.filmSlug(url));
      const title = bounded(
        root.dataset.title || doc.querySelector(".rp-wm-title a, .rp-wm-title")?.textContent?.trim() || (doc.querySelector('meta[property="og:title"]')?.content || doc.title).replace(/^Xem\s+phim\s+/i, "").replace(/\s+Tập\s+\d+.*$/i, "").trim()
      );
      const activeEp = doc.querySelector(".rp-ep-item.is-active");
      const episode = bounded(root.dataset.epName || cleanEpText(activeEp) || root.dataset.epSlug || "");
      const lane = bounded(
        url.searchParams.get("server") || stage.dataset.server || doc.querySelector(".rp-srv-btn.is-active")?.dataset.srvName || doc.querySelector(".rp-srv-btn.is-active")?.textContent?.trim() || "Vietsub"
      );
      const rawYear = String(ld.datePublished || "").match(/\b(19|20)\d{2}\b/)?.[0] || (doc.querySelector('meta[property="og:title"]')?.content || doc.title).match(/\(\s*((?:19|20)\d{2})\s*\)/)?.[1] || "";
      const canonical = new URL(url.pathname, url.origin);
      if (lane) canonical.searchParams.set("server", lane);
      return {
        source: kind,
        movie,
        movieID: movie,
        title,
        episode,
        episodeID: bounded(root.dataset.epSlug || url.pathname),
        season: title.match(/phần\s*(\d+)/i)?.[1] || "1",
        lane,
        server: lane,
        url: canonical.href,
        ...movieIdentity({
          origin_name: root.dataset.origin || ld.alternateName || "",
          year: rawYear,
          poster: root.dataset.poster || doc.querySelector('meta[property="og:image"]')?.content || ""
        })
      };
    },
    async nextURL({ root, url }, context, win) {
      const doc = win.document;
      const scope = panelForLane(doc, context.lane);
      const links = [...scope.querySelectorAll("a.rp-ep-item[href]")];
      let index = links.findIndex((a) => safeURL(a.getAttribute("href"), url.href)?.pathname === url.pathname);
      if (index < 0) index = links.findIndex((a) => a.classList.contains("is-active"));
      const nextHref = (index >= 0 ? links[index + 1]?.getAttribute("href") : "") || root?.dataset.nextUrl || doc.querySelector(".rp-art-upnext-go[href], .rp-pc-gold[href]")?.getAttribute("href") || "";
      const target = safeURL(nextHref, url.href);
      return target && target.origin === url.origin && artStage.isWatch(target) ? target.href : null;
    },
    async findEpisode(row, { doc, url, win }) {
      const scope = panelForLane(doc, row.lane);
      const matches = [...scope.querySelectorAll("a.rp-ep-item[href]")].filter(
        (link) => episodeKey(cleanEpText(link)) === episodeKey(row.episode)
      );
      const target = matches.length === 1 ? safeURL(matches[0].getAttribute("href"), url) : null;
      if (!target || target.origin !== win.location.origin) return null;
      const lane = target.searchParams.get("server") || row.lane;
      return { url: target.href, lane };
    }
  });

  // rophim/lib/sites/inertia.js
  var WATCH3 = /^\/phim\/([^/]+)\/(tap-[^/]+|full)\/?$/i;
  var PLAYER = ".art-video-player";
  function readProps(doc) {
    try {
      const { component, props } = JSON.parse(
        doc.querySelector('script[data-page][type="application/json"]').textContent
      );
      return component === "Movies/Watch" && props.movie?.slug && Array.isArray(props.episodes) ? props : null;
    } catch {
      return null;
    }
  }
  var slugOf = (url) => url.pathname.match(WATCH3)?.[2];
  var episodeURL = (url, slug, server) => {
    const target = new URL(url.pathname.replace(/[^/]+\/?$/, slug), url);
    if (server) target.searchParams.set("server", server);
    return target.href;
  };
  var inertia = defineAdapter({
    kind: "inertia",
    pageLoads: true,
    autoNext: () => true,
    // The site has no such switch.
    isWatch: (url) => WATCH3.test(url.pathname),
    filmSlug: (url) => url.pathname.match(WATCH3)[1],
    detect({ data, url }) {
      const props = readProps(data);
      const episode = props?.episodes.find((entry) => entry.slug === slugOf(url));
      if (!episode || props.movie.slug !== inertia.filmSlug(url)) return null;
      return { url, movie: props.movie, episodes: props.episodes, episode, server: serverOf(url, props), player: PLAYER };
    },
    playerBox: ({ player }, doc) => doc.querySelector(player)?.closest("section"),
    context: ({ kind, url, movie, episode, server }) => ({
      source: kind,
      movie: bounded(movie.slug),
      movieID: String(movie.id),
      title: bounded(movie.name),
      episode: bounded(episode.name),
      episodeID: String(episode.id),
      season: movie.name.match(/phần\s*(\d+)/i)?.[1] || "1",
      lane: bounded(server.name),
      server: bounded(server.slug),
      url: episodeURL(url, episode.slug, server.slug),
      ...movieIdentity({
        origin_name: movie.original_name,
        year: movie.release_year,
        poster: movie.poster_url
      })
    }),
    async nextURL({ url, episodes, episode, server }) {
      const number = (entry) => Number(episodeKey(entry.name));
      const next = episodes.filter((entry) => number(entry) === number(episode) + 1);
      return next.length === 1 ? episodeURL(url, next[0].slug, server.slug) : null;
    },
    async findEpisode(row, { site }) {
      if (laneKey(row.lane) !== laneKey(site.server.name)) return null;
      const matches = site.episodes.filter((entry) => episodeKey(entry.name) === episodeKey(row.episode));
      return matches.length === 1 ? { url: episodeURL(site.url, matches[0].slug, site.server.slug), lane: site.server.name } : null;
    }
  });
  function serverOf(url, { episode, movie, keyServers }) {
    const slug = url.searchParams.get("server") || episode?.server_slug || "";
    const listed = (Array.isArray(keyServers) ? keyServers : []).find((entry) => entry?.slug === slug);
    return { slug, name: listed?.name || slug.replace(/-/g, " ") || movie.language || "" };
  }

  // rophim/lib/sites/legacy-panels.js
  var episodeLinks = (doc, lane) => [...doc.querySelectorAll(`.btn-episode.chapter${lane}`)];
  var linksTo = (target) => (link) => safeURL(link.getAttribute("href"), target.href)?.pathname === target.pathname;
  var panelName = (lane) => lane === "tm" ? "thuyetminh" : "vietsub";
  var panels = (doc) => [...doc.querySelectorAll(".server-picker[data-panel]")];
  function setCookie(doc, name, value) {
    for (const path of ["/", "/xem-phim"]) doc.cookie = `${name}=${value}; path=${path}; SameSite=Lax`;
  }
  var legacyPanels = defineAdapter({
    kind: "legacy-panels",
    detect({ doc, url, transition }) {
      const frame = doc.querySelector("iframe#player.player-iframe");
      const hasServers = panels(doc).some((panel) => panel.querySelector("[data-server][data-value]"));
      if (!frame || !hasServers || !doc.querySelector(".btn-episode.chaptervs,.btn-episode.chaptertm")) return null;
      const preferences = transition?.frameSrc === frame.src ? { preferences: transition.preferences } : {};
      return { frame, url, ...preferences };
    },
    context: readContext,
    async nextURL(site, context, win) {
      const links = episodeLinks(win.document, context.lane === "tm" ? "tm" : "vs");
      let index = links.findIndex(linksTo(site.url));
      if (index < 0) index = links.findIndex((link) => link.classList.contains("on-air"));
      const url = index >= 0 && safeURL(links[index + 1]?.getAttribute("href"), site.url);
      return url && url.origin === site.url.origin ? url.href : null;
    },
    async findEpisode(row, { context, doc, url, win }) {
      const lane = laneKey(row.lane);
      if (String(context.season || "1") !== String(row.season || "1")) return null;
      if (!["subtitle", "voiceover"].includes(lane)) return null;
      const name = (link) => link.querySelector(".v-title,.info")?.textContent.trim() || link.textContent.trim();
      const matches = episodeLinks(doc, lane === "voiceover" ? "tm" : "vs").filter(
        (link) => episodeKey(name(link)) === episodeKey(row.episode)
      );
      const target = matches.length === 1 ? safeURL(matches[0].getAttribute("href"), url) : null;
      return target?.origin === win.location.origin ? { url: target.href, lane } : null;
    },
    keepSelection({ parsed, nextSite, current, target }) {
      if (![...parsed.querySelectorAll(".btn-episode.on-air")].some(linksTo(target))) return "unavailable";
      if (!episodeLinks(parsed, current.lane === "tm" ? "tm" : "vs").some(linksTo(target))) return "missing";
      nextSite.preferences = { selectedVidTypeRophim: current.lane, selectedServerRophim: current.server };
      const panel = panels(parsed).find((node) => node.dataset.panel === panelName(current.lane));
      const server = [...panel?.querySelectorAll("[data-server][data-value]") || []].find(
        (node) => node.dataset.server === current.server
      );
      if (!server || !isFrameURL(server.dataset.value)) return "unavailable";
      nextSite.frame.src = server.dataset.value;
      return null;
    },
    syncControls({ doc, parsed, target }) {
      for (const source of panels(parsed)) {
        const live = panels(doc).find((panel) => panel.dataset.panel === source.dataset.panel);
        const buttons = [...live?.querySelectorAll("[data-server]") || []];
        for (const button of source.querySelectorAll("[data-server]")) {
          const match = buttons.find((node) => node.dataset.server === button.dataset.server);
          if (!match) continue;
          if (button.dataset.value && isFrameURL(button.dataset.value)) match.dataset.value = button.dataset.value;
          const href = safeURL(button.getAttribute("href"), target.href);
          if (href?.origin === target.origin && legacyPanels.isWatch(href))
            match.setAttribute("href", href.pathname + href.search);
        }
      }
    },
    isOtherLane: (link, { lane }) => link.classList.contains("chaptertm") && lane !== "tm" || link.classList.contains("chaptervs") && lane !== "vs",
    rememberLane(doc, { lane, server }) {
      if (server) setCookie(doc, "selectedServerRophim", encodeURIComponent(server));
      setCookie(doc, "selectedVidTypeRophim", lane === "tm" || laneKey(lane) === "voiceover" ? "tm" : "vs");
    }
  });
  function parseCookies(raw) {
    const out = {};
    for (const part of String(raw || "").split(";")) {
      const eq = part.indexOf("=");
      if (eq <= 0) continue;
      const key = part.slice(0, eq).trim();
      if (!key || Object.hasOwn(out, key)) continue;
      out[key] = part.slice(eq + 1).trim();
    }
    return out;
  }
  function readContext(site, doc) {
    const cookies = site.preferences || parseCookies(doc.cookie);
    const lane = cookies.selectedVidTypeRophim === "tm" ? "tm" : "vs";
    const links = [...doc.querySelectorAll(lane === "tm" ? ".chaptertm" : ".chaptervs")];
    const active = links.find((n) => safeURL(n.getAttribute("href"), site.url)?.pathname === site.url.pathname) || links.find((n) => n.classList.contains("on-air"));
    const panel = doc.querySelector(`.server-picker[data-panel="${lane === "tm" ? "thuyetminh" : "vietsub"}"]`);
    if (!active || !panel) return null;
    const server = site.preferences?.selectedServerRophim || panel.querySelector("[data-server].current")?.dataset.server || "";
    const title = (doc.querySelector('meta[property="og:title"]')?.content || doc.title).split("|")[0].trim();
    const movie = site.url.pathname.split("/").at(-1).replace(/-tap-\d+(?:\.[^/]*)?$/, "");
    const rawTitle = doc.querySelector('meta[property="og:title"]')?.content || doc.title;
    const original = rawTitle.split("|")[1]?.trim() || "";
    const episode = bounded(active.querySelector(".v-title,.info")?.textContent?.trim() || active.textContent?.trim());
    const mediaType = links.length === 1 && /^(?:full|hd|sd|cam|fhd)$/i.test(episode) && !/-tap-\d+(?:\.[^/]*)?$/i.test(site.url.pathname) ? "movie" : "tv";
    return {
      source: site.kind,
      movie,
      movieID: movie,
      title: bounded(title.replace(/\s*-\s*Tập\s*\d+.*$/i, "")),
      episode,
      episodeID: site.url.pathname,
      season: title.match(/phần\s*(\d+)/i)?.[1] || "1",
      lane,
      server,
      url: site.url.origin + site.url.pathname,
      originalTitle: bounded(original.replace(/\s+(?:season|phần)\s*\d+/gi, "").replace(/\s+(?:19|20)\d{2}\s*$/, "")),
      year: original.match(/\b((?:19|20)\d{2})\s*$/)?.[1] || "",
      mediaType,
      externalImdb: "",
      externalTmdb: "",
      poster: bounded(doc.querySelector('meta[property="og:image"]')?.content || "", 2048)
    };
  }

  // rophim/lib/sites/rsc.js
  function jsonFragment(text, offset) {
    const start = text[offset];
    if (start !== "{" && start !== "[" && start !== '"') return null;
    let depth = 0, quoted = start === '"', escaped = false;
    for (let i = offset + (quoted ? 1 : 0); i < Math.min(text.length, offset + 15e5); i++) {
      const c = text[i];
      if (quoted) {
        if (escaped) escaped = false;
        else if (c === "\\") escaped = true;
        else if (c === '"') {
          quoted = false;
          if (start === '"') {
            try {
              return JSON.parse(text.slice(offset, i + 1));
            } catch {
              return null;
            }
          }
        }
      } else if (c === '"') quoted = true;
      else if (c === "{" || c === "[") depth++;
      else if (c === "}" || c === "]") {
        if (--depth === 0) {
          try {
            return JSON.parse(text.slice(offset, i + 1));
          } catch {
            return null;
          }
        }
      }
    }
    return null;
  }
  var rscCache = /* @__PURE__ */ new WeakMap();
  function rscTexts(doc, page = {}) {
    const inline = [];
    for (const script of doc.querySelectorAll("script:not([src])")) {
      const raw = script.textContent || "";
      if (!raw.includes("__next_f.push")) continue;
      let cached = rscCache.get(script);
      if (!cached || cached.raw !== raw) {
        const texts = [...raw.matchAll(/self\.__next_f\.push\(\[1,\s*/g)].map((match) => jsonFragment(raw, match.index + match[0].length)).filter((value) => typeof value === "string");
        cached = { raw, texts };
        rscCache.set(script, cached);
      }
      inline.push(...cached.texts);
    }
    const transitions = [];
    try {
      for (const item of (page.__next_f || []).slice(-100))
        if (Array.isArray(item) && item[0] === 1 && typeof item[1] === "string") transitions.push(item[1]);
    } catch {
    }
    return [inline.join(""), transitions.join("")].filter(Boolean);
  }
  function rscValues(doc, page, key) {
    return rscTexts(doc, page).flatMap(
      (text) => [...text.matchAll(new RegExp(`"${key}":\\s*(?=\\{)`, "g"))].map((match) => jsonFragment(text, match.index + match[0].length)).filter(Boolean)
    );
  }
  function rscObjects(doc, page) {
    const isNamed = (value) => value.id && value.slug && value.name;
    return {
      episodes: rscValues(doc, page, "episode").filter(isNamed),
      movies: rscValues(doc, page, "movie").filter(isNamed)
    };
  }

  // rophim/lib/sites/next-common.js
  var MAX_EPISODES = 1e4;
  var defineNextAdapter = ({ kind, apiPrefix, accepts }) => defineAdapter({
    kind,
    detect(input) {
      const candidate = readCandidate(input);
      return candidate && accepts(candidate, input.doc) ? candidate : null;
    },
    context: readNextContext,
    async nextURL(site, context, win) {
      const next = episodeNext(await fetchEpisodes(win, apiPrefix, context), context);
      return next && isNumeric(next.id) ? episodeURL2(context, next, site.url) : null;
    },
    async findEpisode(row, { context, win }) {
      const matches = (await fetchEpisodes(win, apiPrefix, context)).filter(
        (entry) => laneKey(laneOf(entry)) === laneKey(row.lane) && String(entry.season_number || 1) === row.season && episodeKey(entry.name) === episodeKey(row.episode)
      );
      if (matches.length !== 1 || !isNumeric(matches[0].id)) return null;
      return { url: episodeURL2(context, matches[0], win.location.href), lane: laneOf(matches[0]) };
    }
  });
  var isNumeric = (value) => /^\d+$/.test(String(value));
  var laneOf = (entry) => entry.server_type || entry.server;
  var episodeURL2 = (context, entry, base) => new URL(`/xem-phim/${encodeURIComponent(context.movie)}.${entry.id}`, base).href;
  async function fetchEpisodes(win, apiPrefix, context) {
    const response = await win.fetch(`${apiPrefix}/api/v1/episodes/by-idMovie/${encodeURIComponent(context.movieID)}`, {
      credentials: "same-origin"
    });
    if (!response.ok) throw new Error("Kh\xF4ng \u0111\u1ECDc \u0111\u01B0\u1EE3c danh s\xE1ch t\u1EADp");
    const data = await response.json();
    const entries = Array.isArray(data) ? data : data.result;
    return Array.isArray(entries) && entries.length <= MAX_EPISODES ? entries : [];
  }
  function readCandidate({ doc, data: source, url, page, transition }) {
    const frame = doc.querySelector(".player-ratio iframe#embed-player");
    if (!frame) return null;
    const data = transition?.frameSrc === frame.src && transition.episode && transition.movie ? { episodes: [transition.episode], movies: [transition.movie] } : rscObjects(source, page);
    const routeID = url.pathname.match(/\.(\d+)$/)?.[1];
    const embedID = safeURL(frame.src)?.pathname.match(/^\/embed\/(\d+)\/?$/)?.[1];
    const wantedID = routeID || embedID;
    const episode = data.episodes.filter((e) => wantedID ? String(e.id) === wantedID : e.link === frame.src).at(-1);
    if (!episode || typeof episode.server !== "string") return null;
    const isPlaying = episode.type === "embed" && episode.link === frame.src || episode.type === "m3u8" && String(episode.id) === embedID;
    if (!isPlaying) return null;
    const slug = url.pathname.slice("/xem-phim/".length).replace(/\.\d+$/, "");
    const movie = data.movies.findLast((m) => m.slug === slug && typeof m.id === "number");
    return movie ? { frame, url, episode, movie } : null;
  }
  function readNextContext(site) {
    const { episode: e, movie: m, url } = site;
    const latest = Array.isArray(m.latestEpisodes) ? m.latestEpisodes : [];
    const season = e.season_number || latest.find((item) => item.id === e.id)?.season_number || m.partNumber || 1;
    return {
      source: site.kind,
      movie: bounded(m.slug),
      movieID: String(m.id),
      title: bounded(m.name),
      episode: bounded(e.name),
      episodeID: String(e.id),
      season: String(season),
      lane: bounded(e.server_type || e.server),
      server: bounded(e.server),
      url: url.origin + url.pathname,
      ...movieIdentity(m)
    };
  }
  function episodeNext(entries, current) {
    const season = entries.filter((e) => String(e.season_number || 1) === current.season);
    const lane = season.filter((e) => laneKey(e.server_type || e.server) === laneKey(current.lane));
    const order = (e) => Number.isFinite(e.episode_order) ? e.episode_order : /^(?:tập\s*)?\d+(?:\.\d+)?$/i.test(e.name || "") ? Number(e.name.match(/[\d.]+/)[0]) : null;
    const active = lane.find((e) => String(e.id) === current.episodeID), position = active ? order(active) : null;
    if (position === null) return null;
    const positions = season.map(order).filter((value) => value !== null && value > position);
    if (!positions.length) return null;
    const nextPosition = Math.min(...positions);
    const next = lane.filter((e) => order(e) === nextPosition);
    return next.length === 1 ? next[0] : null;
  }

  // rophim/lib/sites/next-basic.js
  var nextBasic = defineNextAdapter({
    kind: "next-basic",
    apiPrefix: "/api/baseapi",
    accepts: ({ frame, episode }, doc) => !!doc.querySelector(".player-frame-stable") && frame.classList.contains("player-frame-content") || Number.isFinite(episode.order_index)
  });

  // rophim/lib/sites/next-ordered.js
  var isFull = (name) => /^(?:tập\s*)?full$/i.test(name);
  var nextOrdered = defineNextAdapter({
    kind: "next-ordered",
    apiPrefix: "/baseapi",
    accepts: ({ episode }) => typeof episode.server_type === "string" && Number.isFinite(episode.season_number) && (Number.isFinite(episode.episode_order) || episode.episode_order === null && isFull(episode.name))
  });

  // rophim/lib/sites/pbo-jw.js
  var WATCH4 = /^\/xem-phim\/([a-z0-9-]+)-([0-9a-f]{3,12})\/?$/i;
  function listForCurrent(doc, url) {
    const lists = [...doc.querySelectorAll(".list_episodes")];
    for (const list of lists) {
      const links = [...list.querySelectorAll(".de-eps a[href]")];
      const active = links.find((a) => safeURL(a.getAttribute("href"), url.href)?.pathname === url.pathname) || links.find((a) => a.closest("span.current") || a.classList.contains("current"));
      if (active) return { list, links, active };
    }
    return { list: null, links: [], active: null };
  }
  function laneForList(doc, list) {
    if (list) {
      const showClass = [...list.classList].find((cls) => /^show-list-\d+$/i.test(cls));
      if (showClass) {
        const btn = doc.querySelector(`button.server-button[data-name="${showClass}"]`);
        if (btn?.textContent?.trim()) return btn.textContent.trim();
      }
    }
    return doc.querySelector("button.server-button.active")?.textContent?.trim() || "Vietsub";
  }
  var pboJw = defineAdapter({
    kind: "pbo-jw",
    pageLoads: true,
    isWatch: (url) => WATCH4.test(url.pathname),
    filmSlug: (url) => url.pathname.match(WATCH4)?.[1] || "",
    detect({ doc, url }) {
      if (!doc.getElementById("pboplayer") || !doc.querySelector(".list_episodes .de-eps a[href], #episodes-list .de-eps a[href]"))
        return null;
      return { url, player: "#pboplayer" };
    },
    playerBox: (_site, doc) => doc.querySelector(".watch-player") || null,
    context({ kind, url }, doc) {
      const breadLink = doc.querySelector('.wp-bread a[href*="/phim/"]');
      const breadPath = safeURL(breadLink?.getAttribute("href"), url.href)?.pathname || "";
      const movie = bounded(breadPath.match(/^\/phim\/([^/]+)\/?$/)?.[1] || pboJw.filmSlug(url));
      const movieID = bounded(doc.getElementById("filmid")?.value || movie);
      const { list, active } = listForCurrent(doc, url);
      const breadTitle = breadLink?.getAttribute("title")?.trim() || "";
      const [rawTitle, rawOrigin = ""] = breadTitle ? breadTitle.split(/\s+-\s+/) : [
        (doc.querySelector('meta[property="og:title"]')?.content || doc.title).replace(/^Xem\s+Phim\s+/i, "").replace(/\s+Tập\s+\d+.*$/i, "").replace(/\s*\|.*$/, "").trim(),
        ""
      ];
      const title = bounded(rawTitle.trim());
      const episode = bounded((active?.textContent || "").replace(/\s+/g, " ").trim() || "T\u1EADp 1");
      const lane = bounded(laneForList(doc, list));
      const server = bounded(
        doc.querySelector("#server-dropdown a.streaming-server.active, #server-dropdown a.streaming-server")?.textContent?.trim() || ""
      );
      return {
        source: kind,
        movie,
        movieID,
        title,
        episode,
        episodeID: bounded(active?.dataset.episodeId || url.pathname),
        season: title.match(/(?:phần|season)\s*(\d+)/i)?.[1] || title.match(/\s(\d+)$/)?.[1] || "1",
        lane,
        server,
        url: url.origin + url.pathname,
        ...movieIdentity({
          origin_name: rawOrigin.trim(),
          poster: doc.querySelector('meta[property="og:image"]')?.content || ""
        })
      };
    },
    async nextURL({ url }, _context, win) {
      const { links, active } = listForCurrent(win.document, url);
      const index = active ? links.indexOf(active) : -1;
      const target = index >= 0 ? safeURL(links[index + 1]?.getAttribute("href"), url.href) : null;
      return target && target.origin === url.origin && pboJw.isWatch(target) ? target.href : null;
    },
    async findEpisode(row, { doc, url, win }) {
      const wantedLane = laneKey(row.lane);
      const buttons = [...doc.querySelectorAll("button.server-button[data-name]")];
      const matched = buttons.find((btn) => laneKey(btn.textContent) === wantedLane);
      const scope = matched?.dataset.name && doc.querySelector(`.list_episodes.${matched.dataset.name}`) || (buttons.length <= 1 ? doc.querySelector(".list_episodes") : null);
      if (!scope) return null;
      const matches = [...scope.querySelectorAll(".de-eps a[href]")].filter(
        (a) => episodeKey(a.textContent) === episodeKey(row.episode)
      );
      const target = matches.length === 1 ? safeURL(matches[0].getAttribute("href"), url) : null;
      return target?.origin === win.location.origin ? { url: target.href, lane: matched?.textContent?.trim() || row.lane } : null;
    }
  });

  // rophim/lib/sites/title-app.js
  var WATCH5 = /^\/([a-z]{2}(?:-[A-Z]{2})?)\/watch\/([\da-f]{32})\/?$/;
  var numberOf = (url) => url.searchParams.get("ep") || "1";
  var episodeURL3 = (url, number) => {
    const target = new URL(url.pathname, url);
    target.searchParams.set("ep", number);
    return target.href;
  };
  var readTitle = (doc, page) => rscValues(doc, page, "title").find((title) => Array.isArray(title.episodes) && title.episodes[0]?.episodeNumber);
  var titleApp = defineAdapter({
    kind: "title-app",
    pageLoads: true,
    autoNext: () => true,
    // The site has no such switch.
    isWatch: (url) => WATCH5.test(url.pathname),
    filmSlug: (url) => url.pathname.match(WATCH5)[2],
    detect({ doc, data, url, page }) {
      const frame = [...doc.querySelectorAll("iframe[src]")].find((node) => isFrameURL(node.src));
      const title = frame && readTitle(data, page);
      const episode = title?.episodes.find((entry) => String(entry.episodeNumber) === numberOf(url));
      return episode ? { url, frame, movie: title, episode, episodes: title.episodes } : null;
    },
    playerBox: ({ frame }) => frame.parentElement,
    context: ({ kind, url, movie, episode }, doc) => ({
      source: kind,
      movie: titleApp.filmSlug(url),
      movieID: String(movie.id),
      title: bounded(movie.title),
      episode: "T\u1EADp " + episode.episodeNumber,
      episodeID: String(episode.id),
      season: String(movie.seasonNumber || 1),
      lane: "Vietsub",
      // Subtitles are chosen inside the player; the page offers one translation.
      server: "",
      url: episodeURL3(url, episode.episodeNumber),
      ...movieIdentity({
        type: movie.type === "movie" ? "movie" : "series",
        origin_name: movie.originalTitle,
        year: String(movie.releaseDate || "").slice(0, 4),
        poster: doc.querySelector('meta[property="og:image"]')?.content,
        tmdb_id: movie.tmdbId
      })
    }),
    async nextURL({ url, episodes, episode }) {
      const wanted = String(Number(episode.episodeNumber) + 1);
      const next = episodes.find((entry) => String(entry.episodeNumber) === wanted && entry.hasVideo !== false);
      return next ? episodeURL3(url, wanted) : null;
    },
    async findEpisode(row, { site }) {
      const match = site.episodes.find((entry) => episodeKey(entry.episodeNumber) === episodeKey(row.episode));
      return match ? { url: episodeURL3(site.url, match.episodeNumber), lane: row.lane } : null;
    }
  });

  // rophim/lib/sites.js
  var ADAPTERS = [legacyPanels, nextOrdered, nextBasic, inertia, titleApp, artStage, apiphim, pboJw];
  function isWatchURL(value) {
    const url = safeURL(String(value));
    return !!url && ADAPTERS.some((adapter) => adapter.isWatch(url));
  }
  var EPISODE_FIELDS = "id slug name server server_type episode_order order_index season_number type link".split(" ");
  var MOVIE_FIELDS = "id slug name origin_name originalTitle publish_year year type imdb_id tmdb_id thumbnail poster partNumber".split(
    " "
  );

  // rophim/lib/advertising-slots.js
  function sponsorDirectories(doc) {
    return [...doc.querySelectorAll(".topics-list.topics-grid")].filter((node) => {
      const headings = [...node.querySelectorAll(".heading-sm,.heading-md,h2,h3")];
      const named = headings.some((heading) => /nhà\s+(?:cái|tài\s+trợ)\s+uy\s+tín/i.test(heading.textContent || ""));
      return named && !!node.querySelector(".row-topic.adserver,.row-topic-ad,ins[data-revive-id]") && !node.querySelector(
        "video,audio,iframe#embed-player,iframe#player,.server-picker,form,a.row-topic:not(.adserver):not(.row-topic-ad)"
      );
    });
  }

  // rophim/lib/ads.js
  var AD_RULES = [
    { id: "revive-zone", selector: "ins[data-revive-id][data-z]", proof: () => true },
    {
      id: "revive-wrapper",
      selector: ".adserver,.catfish-bottom,.banner-bottom-double",
      proof: (n) => !!n.querySelector('ins[data-revive-id],a[rel~="sponsored"]')
    },
    {
      id: "component-banner",
      selector: ".sspp-area,.is-catfish,.top-middle-banner-offset,.ads-banner,.sspp-modal",
      proof: (n) => !!n.querySelector('a[rel~="sponsored"],img')
    },
    {
      id: "legacy-sponsored-overlay",
      selector: "#overlay.heroup1",
      proof: (n) => !!n.querySelector('a[rel~="sponsored"]')
    },
    {
      id: "legacy-footer",
      selector: "#footer_fixed_heroes,.hero-sticky-footer-wrapper",
      proof: (n) => !!n.querySelector('a[rel~="sponsored"]')
    },
    {
      id: "sponsor-card",
      selector: ".row-topic.adserver",
      proof: (n) => !!n.querySelector('ins[data-revive-id][data-z],a[rel~="sponsored"]')
    },
    {
      id: "sponsor-directory",
      selector: ".topics-list.topics-grid",
      proof: (n) => sponsorDirectories(n.ownerDocument).includes(n)
    },
    {
      id: "apiphim-ads",
      selector: "[data-apiphim-catfish-item],.apx-ads-slot,.apiphim-ad-placement,h1.apiphim-ads-text,.gx-header-links",
      proof: () => true
    },
    {
      id: "vietpub-frame",
      selector: 'iframe[src*="vietpub.com/statics/"]',
      proof: () => true
    }
  ];
  var exposeTo = (fn, target) => {
    try {
      return typeof exportFunction === "function" ? exportFunction(fn, target) : fn;
    } catch {
      return fn;
    }
  };
  function filterAdCarousel(doc) {
    const changed = /* @__PURE__ */ new Set();
    for (const node of doc.querySelectorAll(
      "#top_slider .top-slide-main .swiper-slide,#top_slider .top-slide-small .swiper-slide"
    )) {
      if (!node.querySelector("ins[data-revive-id][data-z]") || node.querySelector("video,audio,iframe#embed-player,iframe#player,form"))
        continue;
      if (node.dataset.rpAdRule !== "sponsored-hero-slide") {
        node.style.setProperty("display", "none", "important");
        node.setAttribute("aria-hidden", "true");
        node.dataset.rpAdRule = "sponsored-hero-slide";
        changed.add(node.closest(".swiper"));
      }
    }
    for (const container of doc.querySelectorAll("#top_slider .top-slide-main,#top_slider .top-slide-small")) {
      const api = container.wrappedJSObject?.swiper || container.swiper;
      if (!api || api.destroyed) continue;
      try {
        if (changed.has(container)) api.update?.();
        const slides = [...container.querySelectorAll(".swiper-wrapper > .swiper-slide")], active = slides[api.activeIndex];
        if (active?.dataset.rpAdRule === "sponsored-hero-slide") {
          const index = slides.findIndex((n) => n.dataset.rpAdRule !== "sponsored-hero-slide");
          if (index >= 0) api.slideTo?.(index, 0, false);
        }
      } catch {
      }
    }
    return changed.size > 0;
  }
  function containsPlayback(node) {
    const selector = "video,audio,iframe#embed-player,iframe#player,.player-ratio,.rp-player-ratio,#rpArtPlayer,#pboplayer,.apx-player-shell,#player-wrapper,.art-video-player,.jwplayer,.server-picker,.btn-episode,form,input,textarea";
    if (node.matches(selector) || node.querySelector(selector)) return true;
    for (const frame of node.querySelectorAll("iframe[src]"))
      if (FRAME_ORIGINS.has(safeURL(frame.src)?.origin)) return true;
    return [...node.querySelectorAll("a[href]")].some((a) => isWatchURL(a.href));
  }
  function applyAdRules(doc) {
    const applied = /* @__PURE__ */ new Set();
    if (filterAdCarousel(doc)) applied.add("sponsored-hero-slide");
    for (const rule of AD_RULES) {
      for (const node of doc.querySelectorAll(rule.selector)) {
        if (!rule.proof(node) || containsPlayback(node)) continue;
        if (node.style.getPropertyValue("display") !== "none" || node.style.getPropertyPriority("display") !== "important")
          node.style.setProperty("display", "none", "important");
        if (node.getAttribute("aria-hidden") !== "true") node.setAttribute("aria-hidden", "true");
        if (node.dataset.rpAdRule !== rule.id) node.dataset.rpAdRule = rule.id;
        applied.add(rule.id);
      }
    }
    return [...applied];
  }
  function withoutAdvertising(config, page) {
    const raw = config?.wrappedJSObject || config, ObjectAPI = page?.Object || Object;
    if (!raw || typeof raw !== "object" || !ObjectAPI.hasOwn(raw, "advertising")) return config;
    const next = page?.Object ? page.Object.assign(new page.Object(), raw) : { ...raw };
    delete next.advertising;
    return next;
  }
  function installJWHook(page) {
    const hooked = /* @__PURE__ */ new WeakSet(), functions = /* @__PURE__ */ new WeakMap();
    const wrap = (fn) => {
      const rawFn = fn?.wrappedJSObject || fn;
      if (typeof rawFn !== "function") return fn;
      if (functions.has(rawFn)) return functions.get(rawFn);
      const handler = page?.Object ? new page.Object() : {};
      handler.apply = exposeTo((target, thisArg, args) => {
        const instance = Reflect.apply(target, thisArg, args);
        const rawInstance = instance?.wrappedJSObject || instance;
        if (rawInstance && typeof rawInstance.setup === "function" && !hooked.has(rawInstance)) {
          const setup = rawInstance.setup;
          try {
            rawInstance.setup = exposeTo(function(config, ...rest) {
              return Reflect.apply(setup, this?.wrappedJSObject || this, [withoutAdvertising(config, page), ...rest]);
            }, page);
            hooked.add(rawInstance);
          } catch {
          }
        }
        return instance;
      }, page);
      const P = page?.Proxy || Proxy;
      const proxy = new P(rawFn, handler);
      functions.set(rawFn, proxy);
      functions.set(proxy, proxy);
      return proxy;
    };
    try {
      const descriptor = Object.getOwnPropertyDescriptor(page, "jwplayer");
      if (descriptor && (!descriptor.configurable || descriptor.get || descriptor.set)) return false;
      let current = wrap(page.jwplayer);
      Object.defineProperty(page, "jwplayer", {
        configurable: true,
        enumerable: descriptor?.enumerable ?? true,
        get: exposeTo(() => current, page),
        set: exposeTo((value) => {
          current = wrap(value);
        }, page)
      });
      return true;
    } catch {
      return false;
    }
  }
  function blockSyntheticSponsored(page) {
    const proto = page.HTMLAnchorElement?.prototype;
    if (!proto || typeof proto.click !== "function") return false;
    const original = proto.click;
    try {
      proto.click = exposeTo(function(...args) {
        const url = safeURL(this.href, page.location.href);
        if (this.relList?.contains("sponsored") && this.target === "_blank" && url && url.origin !== page.location.origin)
          return;
        return Reflect.apply(original, this, args);
      }, page);
      return true;
    } catch {
      return false;
    }
  }
  function startAds(win, page) {
    const top = win.parent === win;
    if (top ? !isSiteOrigin(win.location.origin) : !isFrameURL(win.location.href)) return;
    const kill = () => {
      try {
        win.sessionStorage.setItem("rophim-hide-all-ads", "1");
        page.dispatchEvent(new page.Event("rophim-hide-all-ads"));
      } catch {
      }
    };
    if (top) {
      kill();
      blockSyntheticSponsored(page);
    }
    const jwHook = installJWHook(page);
    const scan = () => {
      if (top) kill();
      const rules = applyAdRules(win.document);
      diagnostic(
        win.document,
        "noads",
        [...rules, jwHook ? "jw-config-hook" : "jw-hook-unavailable"].join(",") || "unknown-preserved"
      );
    };
    const off = watchDOM(win, scan);
    win.addEventListener("DOMContentLoaded", scan, { once: true });
    scan();
    win.addEventListener("pagehide", (event) => {
      if (!event.persisted) off();
    });
  }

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
  function runFamily(win, { family, feature, isSiteURL, isFrameURL: isFrameURL2, isFrameOrigin: isFrameOrigin2 = () => false }, start) {
    const tag = "media-userscripts-owner-v1";
    let active = false, disposed = false, timer = 0, blankTimer = 0, blankTicks = 0;
    const challenge = Array.from(
      win.crypto.getRandomValues(new Uint32Array(4)),
      (value) => value.toString(16).padStart(8, "0")
    ).join("");
    const allowed = (value) => {
      try {
        return !!(isSiteURL(value) || isFrameURL2(value));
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
      else if (win.parent !== win && isFrameURL2(href) && !timer) {
        timer = win.setInterval(ask, 1e3);
        ask();
      }
    };
    const receive = (event) => {
      const data = event.data;
      if (disposed || data?.tag !== tag || data.family !== family || data.feature !== feature) return;
      const expectedParent = parentOrigin();
      const fromParent = win.parent !== win && event.source === win.parent && (isSiteURL(event.origin) || isFrameOrigin2(event.origin)) && (!expectedParent || expectedParent === event.origin);
      const frameReady = isFrameURL2(win.location.href);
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
    else if (win.parent !== win && isFrameURL2(win.location.href)) {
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
      const url = new URL(value, base);
      if (["http:", "https:"].includes(url.protocol))
        return url.origin === new URL(base).origin ? "internal" : "external";
      if (["mailto:", "tel:"].includes(url.protocol)) return "external";
    } catch {
    }
    return "blocked";
  }
  function confirmExternal(win, url, trusted, confirm = (message) => win.confirm(message)) {
    if (!trusted || win.parent !== win || navigationKind(url, win.location.href) !== "external") return false;
    try {
      return confirm("M\u1EDF li\xEAn k\u1EBFt b\xEAn ngo\xE0i?\n" + String(url).slice(0, 300)) === true;
    } catch {
      return false;
    }
  }
  function protectMediaFrame(frame) {
    const doc = frame?.ownerDocument, base = doc?.location?.href;
    if (!base || frame.tagName !== "IFRAME") return false;
    let url;
    try {
      url = new URL(frame.getAttribute("src"), base);
    } catch {
      return false;
    }
    if (!["http:", "https:"].includes(url.protocol) || url.origin === doc.location.origin) return false;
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
    const exposeTo2 = (fn, target = page) => {
      try {
        return typeof exportFunction === "function" ? exportFunction(fn, target) : fn;
      } catch {
        return fn;
      }
    };
    const open = () => null;
    const exposedOpen = exposeTo2(open, page);
    let openDescriptor;
    try {
      openDescriptor = Object.getOwnPropertyDescriptor(page, "open");
      Object.defineProperty(page, "open", {
        configurable: true,
        enumerable: openDescriptor?.enumerable ?? true,
        get: exposeTo2(() => exposedOpen, page),
        set: exposeTo2(() => {
        }, page)
      });
    } catch {
    }
    const stop = (event) => {
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    const allowed = (url, trusted) => confirmExternal(win, url, trusted, (message) => Reflect.apply(originalConfirm, page, [message]));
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
      let url;
      try {
        url = new URL(raw, docBase);
      } catch {
        return true;
      }
      return navigationKind(url.href, baseHref) !== "internal";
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
      let url;
      try {
        url = new URL(trimmed, docBase);
      } catch {
        return true;
      }
      return navigationKind(url.href, baseHref) !== "internal";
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
      let url;
      try {
        url = new URL(raw, docBase);
      } catch {
        stop(event);
        return;
      }
      if (navigationKind(url.href, baseHref) === "internal") {
        if (!event.isTrusted && isNewWindowTarget(effectiveTarget)) stop(event);
        return;
      }
      stop(event);
      if (!allowConfirm || !allowed(url.href, event.isTrusted)) return;
      approved = url.href;
      try {
        if (event.type === "auxclick" || effectiveTarget && effectiveTarget.toLowerCase() !== "_self")
          Reflect.apply(originalOpen, page, [url.href, "_blank", "noopener,noreferrer"]);
        else page.location.assign(url.href);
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
      const wrapped = exposeTo2(makeWrapper(orig), targetWin);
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
          const wrappedGet = exposeTo2(function() {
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
        const childOpen = exposeTo2((...args) => {
          if (disposed && typeof origChildOpen === "function") return Reflect.apply(origChildOpen, raw, args);
          return null;
        }, raw);
        guardedOpens.add(childOpen);
        try {
          const desc = Object.getOwnPropertyDescriptor(raw, "open");
          Object.defineProperty(raw, "open", {
            configurable: true,
            enumerable: desc?.enumerable ?? true,
            get: exposeTo2(() => childOpen, raw),
            set: exposeTo2(() => {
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
        const childClick = exposeTo2((event) => handleClick(event, raw, false), raw);
        const childSubmit = exposeTo2((event) => {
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
      const url = event.destination.url;
      if (url === approved || navigationKind(url, win.location.href) === "internal") return;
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

  // rophim/noads/entry.js
  runFamily(window, { family: "rophim", feature: "noads", isSiteURL: isSiteOrigin, isFrameURL, isFrameOrigin }, () => {
    const page = typeof unsafeWindow === "undefined" ? window : unsafeWindow;
    installNavigationGuard(window, page, { isMediaFrame: (frame) => isFrameURL(frame.src) });
    startAds(window, page);
  });
})();
