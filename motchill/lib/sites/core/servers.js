// Translation of each server button, shared by the player and history.
import { text } from './dom.js';
import { normalize, translationKey } from './text.js';
import { url } from './url.js';

const SELECTED_CLASSES = ['btn-success', 'btn-active', 'active', 'is-active', 'on'];

export const isMarkedSelected = (node) =>
  node.getAttribute('aria-selected') === 'true' ||
  node.getAttribute('aria-pressed') === 'true' ||
  SELECTED_CLASSES.some((name) => node.classList.contains(name));

export const serverLabel = (node) =>
  node.getAttribute('data-apx-translation-kind') ||
  node.getAttribute('data-apx-server-label') ||
  text(node.querySelector('.title')) ||
  text(node);

/** Buttons whose label names a translation. `sourceOf` may prove the media behind one. */
export function labelledServers(
  doc,
  selector,
  { accepts = () => true, labelOf = serverLabel, sourceOf = () => '' } = {},
) {
  return [...doc.querySelectorAll(selector || ':not(*)')]
    .filter((node) => !node.closest('.mc-translations'))
    .map((node) => {
      const label = labelOf(node);
      return { node, label, language: translationKey(label) };
    })
    .filter((entry) => entry.language && accepts(entry.label))
    .map((entry) => ({ ...entry, selected: isMarkedSelected(entry.node), source: sourceOf(entry.label) }));
}

export function translationServers(adapter, doc = document, pageUrl) {
  const resolvedUrl = pageUrl || url(doc.URL)?.href || url(doc.location?.href)?.href || location.href;
  return adapter.servers.translations
    ? adapter.servers.translations(doc, resolvedUrl)
    : labelledServers(doc, adapter.servers.buttons);
}

export function currentServerLanguage(adapter, doc, pageUrl) {
  const choices = translationServers(adapter, doc, pageUrl);
  const selected = choices.filter((entry) => entry.selected);
  if (selected.length === 1) return selected[0].language;
  return choices.length === 1 ? choices[0].language : '';
}

export const sameServerName = (a, b) => normalize(a) === normalize(b);
