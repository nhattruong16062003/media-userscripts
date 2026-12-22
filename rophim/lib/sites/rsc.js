// Literal JSON parsing only. RSC strings are data; no eval or site-code execution.
function jsonFragment(text, offset) {
  const start = text[offset];
  if (start !== '{' && start !== '[' && start !== '"') return null;
  let depth = 0,
    quoted = start === '"',
    escaped = false;
  for (let i = offset + (quoted ? 1 : 0); i < Math.min(text.length, offset + 1_500_000); i++) {
    const c = text[i];
    if (quoted) {
      if (escaped) escaped = false;
      else if (c === '\\') escaped = true;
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
    else if (c === '{' || c === '[') depth++;
    else if (c === '}' || c === ']') {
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
const rscCache = new WeakMap();
/** Text chunks of the inline page data, and of later app-router transitions. */
function rscTexts(doc, page = {}) {
  const inline = [];
  for (const script of doc.querySelectorAll('script:not([src])')) {
    const raw = script.textContent || '';
    if (!raw.includes('__next_f.push')) continue;
    let cached = rscCache.get(script);
    if (!cached || cached.raw !== raw) {
      const texts = [...raw.matchAll(/self\.__next_f\.push\(\[1,\s*/g)]
        .map((match) => jsonFragment(raw, match.index + match[0].length))
        .filter((value) => typeof value === 'string');
      cached = { raw, texts };
      rscCache.set(script, cached);
    }
    inline.push(...cached.texts);
  }
  const transitions = [];
  try {
    for (const item of (page.__next_f || []).slice(-100))
      if (Array.isArray(item) && item[0] === 1 && typeof item[1] === 'string') transitions.push(item[1]);
  } catch {
    /* sandbox */
  }
  return [inline.join(''), transitions.join('')].filter(Boolean);
}

/** Every object stored under `"<key>":` in the page data. */
export function rscValues(doc, page, key) {
  return rscTexts(doc, page).flatMap((text) =>
    [...text.matchAll(new RegExp(`"${key}":\\s*(?=\\{)`, 'g'))]
      .map((match) => jsonFragment(text, match.index + match[0].length))
      .filter(Boolean),
  );
}

export function rscObjects(doc, page) {
  const isNamed = (value) => value.id && value.slug && value.name;
  return {
    episodes: rscValues(doc, page, 'episode').filter(isNamed),
    movies: rscValues(doc, page, 'movie').filter(isNamed),
  };
}
