// "Đang xem dở" on the home page and the "LỊCH SỬ XEM" menu entry.
const MAX_SHOWS = 20;
const CSS = `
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

export function createHomeSection(sites, store, finder, resume) {
  let section = null;
  let statusBar = null;
  let rendered = '';
  let activeLookup = null;
  const style = document.createElement('style');
  style.id = 'mh-style'; // The player script uses this id to know history is installed.

  function go(targetUrl) {
    const target = sites.url(targetUrl, location.href);
    if (target && target.origin === location.origin) location.assign(target.href);
  }
  function showStatus(text, actions = []) {
    if (!section?.isConnected) return;
    if (!statusBar || !statusBar.isConnected) {
      statusBar = document.createElement('div');
      statusBar.className = 'mh-status';
      statusBar.setAttribute('role', 'status');
      const row = section.querySelector('.mh-row');
      if (row) section.insertBefore(statusBar, row);
      else section.append(statusBar);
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

  function resumeUrl(show) {
    const local =
      show.sources?.[location.hostname]?.[store.episodeSlot(show)] ||
      (!show.language && show.sources?.[location.hostname]?.[show.episodeKey]);
    if (local) {
      const localUrl = sites.url(local, location.href);
      if (localUrl?.origin === location.origin && sites.route(localUrl.href)) return localUrl.href;
    }
    const last = sites.url(show.url);
    if (last && last.origin === location.origin && sites.route(last.href)) return last.href;
    // A route alone does not prove its language or remake identity. Use only
    // actual catalog/watch entries with compatible metadata and translation.
    for (const entry of sites.readCatalog(document, location.href)) {
      if (
        entry.isWatch &&
        sites.sameFilm(show, entry) &&
        entry.episodeKey === show.episodeKey &&
        (!show.language || entry.language === show.language)
      )
        return entry.url;
    }
    return null;
  }

  async function openCrossOriginResume(show) {
    activeLookup?.abort();
    const controller = new AbortController();
    activeLookup = controller;
    const label = show.title || show.slug;
    showStatus(`Đang tìm "${label}" trên ${location.hostname}...`, [
      {
        label: 'Hủy',
        className: 'mh-cancel',
        onClick: () => {
          controller.abort();
          if (activeLookup === controller) activeLookup = null;
          showStatus('Đã hủy tìm phim.', [{ label: 'Đóng', className: 'mh-dismiss', onClick: clearStatus }]);
        },
      },
    ]);
    try {
      const result = await finder.resolveShow(show, controller.signal);
      if (controller.signal.aborted || activeLookup !== controller) return;
      activeLookup = null;
      if (result.status === 'found') {
        if (show.language) resume.request(show, result.url);
        showStatus(`Đang mở trên ${location.hostname}...`, [
          { label: 'Mở ngay', className: 'mh-target-link', href: result.url },
        ]);
        go(result.url);
      } else if (result.status === 'needs-hydration') {
        resume.request(show, result.detailUrl);
        showStatus(`Đang mở trang phim trên ${location.hostname}...`, [
          { label: 'Mở trang phim', className: 'mh-detail-link', href: result.detailUrl },
        ]);
        go(result.detailUrl);
      } else if (result.status === 'missing-episode') {
        const actions = [{ label: 'Mở trang phim', className: 'mh-detail-link', href: result.detailUrl }];
        if (result.searchUrl)
          actions.push({ label: 'Tìm trên trang', className: 'mh-search-link', href: result.searchUrl });
        actions.push({ label: 'Đóng', className: 'mh-dismiss', onClick: clearStatus });
        showStatus(`Đã thấy "${label}" nhưng chưa có đúng tập/bản dịch trên ${location.hostname}.`, actions);
      } else {
        const actions = [];
        if (result.searchUrl)
          actions.push({
            label: `Tìm "${label}" trên ${location.hostname}`,
            className: 'mh-search-link',
            href: result.searchUrl,
          });
        actions.push({ label: 'Đóng', className: 'mh-dismiss', onClick: clearStatus });
        showStatus(`Không tìm thấy đúng phim khớp trên ${location.hostname}.`, actions);
      }
    } catch (err) {
      if (controller.signal.aborted || activeLookup !== controller) return;
      activeLookup = null;
      const searchFallback = sites.searchUrl(
        show.title || show.originalTitle || show.slug,
        null,
        location.href,
        document,
      );
      const isTimeout = err?.name === 'TimeoutError';
      const actions = [{ label: 'Thử lại', className: 'mh-retry', onClick: () => openCrossOriginResume(show) }];
      if (searchFallback) actions.push({ label: 'Tìm trên trang', className: 'mh-search-link', href: searchFallback });
      actions.push({ label: 'Đóng', className: 'mh-dismiss', onClick: clearStatus });
      showStatus(
        `${isTimeout ? 'Hết thời gian chờ' : 'Không tải được dữ liệu'} khi tìm "${label}" trên ${location.hostname}.`,
        actions,
      );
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
    if (!headerBottom) {
      el.style.marginTop = '';
      return;
    }
    const currentOffset = parseFloat(el.style.marginTop || '0') || 0;
    const baseTop = el.getBoundingClientRect().top + (window.scrollY || 0) - currentOffset;
    if (baseTop < headerBottom + 8) el.style.marginTop = Math.ceil(headerBottom + 8 - baseTop) + 'px';
    else el.style.marginTop = '';
  }

  function ensureStyle() {
    if (style.isConnected) return;
    style.textContent = CSS + (sites.adapter().historyCss || '');
    (document.head || document.documentElement).append(style);
  }

  function render() {
    ensureStyle();
    if (window.top !== window || location.pathname !== '/' || store.failed) {
      activeLookup?.abort();
      activeLookup = null;
      clearStatus();
      section?.remove();
      section = null;
      rendered = '';
      return;
    }
    const shows = store.unfinished().slice(0, MAX_SHOWS);
    const signature = location.hostname + JSON.stringify(shows);
    if (!shows.length) {
      section?.remove();
      section = null;
      rendered = '';
      return;
    }
    const mount = sites.homeMount();
    if (!mount) return;
    const mounted = isMountedAt(section, mount);
    if (mounted && signature === rendered) {
      clearFixedHeader(section);
      return;
    }
    if (!section) {
      section = document.createElement('section');
      section.id = 'dang-xem-do';
      section.className = 'mh-continue';
    }
    if (!mounted) {
      if (mount.position === 'before') mount.anchor.before(section);
      else mount.anchor.prepend(section);
    }
    clearFixedHeader(section);
    if (section.isConnected && signature === rendered && section.querySelector('.mh-row')) return;
    const preservedStatus = statusBar?.isConnected ? statusBar : null;
    section.replaceChildren();
    const heading = document.createElement('h2');
    heading.textContent = 'Đang xem dở';
    section.append(heading);
    if (preservedStatus) section.append(preservedStatus);
    const row = document.createElement('div');
    row.className = 'mh-row';
    section.append(row);
    for (const show of shows) {
      const card = document.createElement('article');
      card.className = 'mh-card';
      const link = document.createElement('a');
      const target = resumeUrl(show);
      if (target) {
        link.href = target;
        if (show.language) link.addEventListener('click', () => resume.request(show, target));
      } else {
        link.href =
          sites.searchUrl(show.title || show.originalTitle || show.slug, null, location.href, document) ||
          '#dang-xem-do';
        link.addEventListener('click', (event) => {
          event.preventDefault();
          openCrossOriginResume(show);
        });
      }
      const poster = sites.url(show.poster);
      if (poster) {
        const img = document.createElement('img');
        img.src = poster.href;
        img.alt = '';
        img.loading = 'lazy';
        link.append(img);
      }
      const title = document.createElement('strong');
      title.textContent = show.title || show.slug;
      link.append(title);
      if (show.duration > 0) {
        const progress = document.createElement('progress');
        progress.max = show.duration;
        progress.value = Math.min(show.position || 0, show.duration);
        progress.setAttribute('aria-label', 'Tiến độ xem');
        progress.style.width = '100%';
        link.append(progress);
      }
      const remaining =
        show.position > 0
          ? `còn ${Math.max(0, Math.ceil(((show.duration || 0) - show.position) / 60))} phút`
          : 'chưa xem';
      const note = document.createElement('span');
      note.textContent = `${show.episode || ''} · ${remaining}${target ? ' · ' + new URL(target).hostname : ' · tìm trên ' + location.hostname}`;
      link.append(note);
      const close = document.createElement('button');
      close.type = 'button';
      close.textContent = '×';
      close.setAttribute('aria-label', 'Xóa lịch sử ' + (show.title || show.slug));
      close.addEventListener('click', () => store.remove(show.id));
      card.append(link, close);
      row.append(card);
    }
    rendered = signature;
  }

  const menuNav = () =>
    document.querySelector(
      '.phoneContent .main-menu,.apx-primary-nav,.head-main-nav ul,.myui-header__menu,header nav,.main-menu,#main_header,.main-header ul',
    );
  function addMenu() {
    if (window.top !== window) return;
    const { historyInMenu, historyDrawer } = sites.adapter();
    if (!historyInMenu) return;
    const nav = menuNav();
    const drawer = historyDrawer && document.querySelector(historyDrawer.selector);
    const needsDrawer = drawer && !drawer.querySelector('.mh-menu');
    const needsMenu = nav && !nav.querySelector('.mh-menu');
    if (!needsMenu && !needsDrawer) return;
    const link = document.createElement('a');
    link.className = 'mh-menu';
    link.href = '/?lich-su#dang-xem-do';
    link.textContent = 'LỊCH SỬ XEM';
    if (needsDrawer) {
      const item = document.createElement('li');
      item.className = historyDrawer.itemClass;
      item.append(link.cloneNode(true));
      drawer.insertBefore(item, drawer.children[1] || null);
    }
    if (!needsMenu) return;
    const list = /^(UL|OL)$/.test(nav.tagName) ? nav : nav.querySelector(':scope > ul');
    if (list) {
      const li = document.createElement('li');
      li.className = 'menu-item';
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
      const lostSection =
        location.pathname === '/' && store.unfinished().length > 0 && !isMountedAt(section, sites.homeMount());
      const lostMenu = !document.querySelector('.mh-menu') && sites.adapter().historyInMenu && !!menuNav();
      return !style.isConnected || lostSection || lostMenu;
    },
    realign: () => clearFixedHeader(section),
  };
}
