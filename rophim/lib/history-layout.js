// Content placement follows observed layout contracts, independently of hostname
// and of advertising. Never prepend UI to body or above the site's navigation.
/** @param playerBox  Player region named by the site's adapter, for layouts without a known one. */
export function historyPlacement(doc, watch = false, playerBox = null) {
  if (watch) {
    const player = doc.querySelector('#wrapper .watch-player,.watch-player');
    if (player) return { kind: 'watch', parent: player.parentElement, after: player };
    const frame = doc.querySelector('.player-ratio iframe#embed-player,iframe#player.player-iframe');
    const ratio = frame?.closest('.player-ratio');
    const box = ratio || playerBox;
    return box?.parentElement ? { kind: 'watch', parent: box.parentElement, after: box } : null;
  }
  const hero = doc.querySelector('#top_slider .top-slide-wrap');
  const content = doc.querySelector('#wrapper.wrapper-w-slide > .fluid-gap');
  if (hero && content) return { kind: 'cinema', parent: content, before: content.firstElementChild };
  const board = doc.querySelector('#section-first.home-section .container .home-board');
  if (board) return { kind: 'landing', parent: board.parentElement, after: board };
  const featured = doc.querySelector('.rophimnew-feat-thumbs')?.parentElement;
  if (featured) {
    const dots = featured.nextElementSibling; // Slide indicators belong to the banner.
    const end = dots?.querySelector('button') && !dots.querySelector('a') ? dots : featured;
    return { kind: 'content', parent: end.parentElement, after: end };
  }
  // Unknown layouts wait for a real content region instead of guessing at body.
  const apiphimHome = doc.querySelector('.topmovie-wrapper,.apx-home-discovery,.home-sections-layout');
  if (apiphimHome?.parentElement) return { kind: 'content', parent: apiphimHome.parentElement, before: apiphimHome };
  const main = doc.querySelector('main');
  if (
    main &&
    main.querySelector('a[href^="/phim/"],a[href^="/xem-phim/"],a[href^="/intro/"],a[href^="/play/"],a[href$=".html"]')
  ) {
    const banner = main.querySelector('.hero,.slideshow,[data-hero]');
    return banner && banner.parentElement === main
      ? { kind: 'content', parent: main, after: banner }
      : { kind: 'content', parent: main, before: main.firstElementChild };
  }
  return null;
}
export function placeHistory(node, placement) {
  if (!placement) return false;
  node.dataset.rpLayout = placement.kind;
  if (placement.after) {
    if (node.parentElement !== placement.parent || placement.after.nextElementSibling !== node)
      placement.after.after(node);
  } else if (
    node.parentElement !== placement.parent ||
    (placement.before && placement.before !== node && node.nextElementSibling !== placement.before)
  ) {
    placement.parent.insertBefore(node, placement.before === node ? node.nextSibling : placement.before || null);
  }
  return true;
}
