// ==UserScript==
// @name         Motchill - thao tác trình phát
// @namespace    motchill-gestures
// @version      6.0.12
// @author       zic
// @homepageURL  https://github.com/nhattruong16062003/media-userscripts/tree/main/motchill
// @updateURL    https://raw.githubusercontent.com/nhattruong16062003/media-userscripts/refs/heads/main/motchill/gestures/motchill-gestures.user.js
// @downloadURL  https://raw.githubusercontent.com/nhattruong16062003/media-userscripts/refs/heads/main/motchill/gestures/motchill-gestures.user.js
// @description  Trình phát Motchill (mọi tên miền): chạm 2 lần tua 10 giây, giữ để xem x2, khóa màn hình khi xem toàn màn hình, nút bỏ qua giới thiệu và tập tiếp theo.
// @match        https://motchillsa.com/*
// @match        https://motchilltu.com/*
// @include      /^https?:\/\/[^\/?#]*motchill[^\/?#]*\//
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
// @match        https://api.clubc.live/embed/*
// @run-at       document-start
// @grant        unsafeWindow
// @grant        GM_getValue
// @grant        GM_setValue
// ==/UserScript==

(() => {
  'use strict';

  // BEGIN MOTCHILL SITES (generated)
// END MOTCHILL SITES

  const sites = createMotchillSites();
  const pageWin = typeof unsafeWindow === 'undefined' ? window : unsafeWindow;
  if(window.parent!==window || sites.route(location.href) || /^\/(?:xem-phim|phim|tap-phim|phim-le|play)\//.test(location.pathname))SharedPlayer.observeHlsOwners(pageWin);
  sites.runWhenAllowed(() => {
  const controller = startMotchillPlayerController(sites);
  startMotchillTranslations(sites, controller);
  // END MOTCHILL ENTRY
  });
})();
