// After an in-player switch the page still lists the old episode's servers. Copies the
// new episode's real buttons and marks its link, without copying inline handlers from a
// document we did not load ourselves.
export function syncOuterControls({ sites, players }, doc, page, { keepHandlers }) {
  const childFamily = sites.detect(doc, page.url);
  const source = players.serverContainer(doc, childFamily);
  const outer = players.serverContainer(document);
  if (source && outer && source !== outer) {
    outer.dataset.mcServerContainer = childFamily;
    const originals = players.serverChoices(document, childFamily),
      used = new Set();
    let previous = null;
    for (const choice of players.serverChoices(doc, childFamily)) {
      const original =
        originals.find((item) => !used.has(item) && item.key === choice.key) ||
        originals.find((item) => !used.has(item) && item.label === choice.label);
      // Preserve the website's button markup, icons and grouping. Clone only
      // the individual control to drop stale listeners from the old episode.
      const node = (original?.label === choice.label ? original.node : choice.node).cloneNode(true);
      for (const el of [node, ...node.querySelectorAll('*')]) {
        // Handler giống hệt nút đang có trên trang thì giữ, nếu không nút server sẽ chết.
        for (const attr of [...el.attributes])
          if (
            /^on/i.test(attr.name) &&
            !(keepHandlers && el === node && original?.node.getAttribute(attr.name) === attr.value)
          )
            el.removeAttribute(attr.name);
      }
      node.className = choice.node.className;
      for (const attr of [...choice.node.attributes])
        if (attr.name.startsWith('data-')) node.setAttribute(attr.name, attr.value);
      node.dataset.mcServerKey = choice.key;
      node.setAttribute('aria-pressed', String(choice.selected));
      if (choice.node.hasAttribute('aria-selected')) node.setAttribute('aria-selected', String(choice.selected));
      if (original) {
        used.add(original);
        original.node.replaceWith(node);
      } else if (previous) previous.after(node);
      else outer.append(node);
      previous = node;
    }
    for (const item of originals) if (!used.has(item)) item.node.remove();
  }
  const selector = sites.adapter(childFamily).episodeLinks;
  if (selector) {
    const selectedRoute = sites.route(page.url, childFamily);
    const original = [...document.querySelectorAll(selector)].filter((a) => !a.closest('.mh-continue'));
    for (const link of original) {
      const parsed = sites.route(link.href, childFamily);
      if (parsed && sites.sameFilm(page, parsed))
        link.classList.toggle('current', !!selectedRoute && parsed.episode === selectedRoute.episode);
    }
  }
  sites.adapter(childFamily).syncEpisode?.(document, page);
  document.dispatchEvent(new CustomEvent('mc-player-controls-updated', { detail: page }));
}
