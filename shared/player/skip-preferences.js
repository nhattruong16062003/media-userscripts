const KEY = 'media.skip.prefs.v1';
const MAX_FILMS = 200;

function readRaw(win) {
  for (const gm of [typeof GM_getValue === 'function' ? GM_getValue : null, win?.GM_getValue]) {
    try {
      if (typeof gm === 'function') {
        const v = gm(KEY, null);
        if (v) return typeof v === 'string' ? JSON.parse(v) : v;
      }
    } catch {
      /* unavailable */
    }
  }
  try {
    const v = win?.localStorage?.getItem(KEY);
    if (v) return JSON.parse(v);
  } catch {
    /* blocked storage */
  }
  return null;
}
function writeRaw(win, data) {
  const json = JSON.stringify(data);
  let wroteGm = false;
  for (const gm of [typeof GM_setValue === 'function' ? GM_setValue : null, win?.GM_setValue]) {
    try {
      if (typeof gm === 'function') {
        gm(KEY, json);
        wroteGm = true;
        break;
      }
    } catch {
      /* unavailable */
    }
  }
  try {
    win?.localStorage?.setItem(KEY, json);
  } catch {
    /* blocked storage */
  }
  return wroteGm;
}
function normalizeAdMark(v) {
  if (!v || typeof v !== 'object') return null;
  if (!Number.isFinite(v.start) || v.start < 0 || !Number.isFinite(v.duration) || v.duration < 5 || v.duration > 180)
    return null;
  return {
    start: Math.round(v.start),
    duration: Math.round(v.duration),
    updated: Number.isFinite(v.updated) ? v.updated : 0,
  };
}
function normalizeIntroMark(v) {
  if (!v || typeof v !== 'object') return null;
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
    updated: 0,
  };
}
function normalizeData(raw) {
  const out = { films: {} };
  if (!raw || typeof raw !== 'object') return out;
  if (raw.films && typeof raw.films === 'object' && !Array.isArray(raw.films)) {
    for (const [k, v] of Object.entries(raw.films)) {
      if (typeof k !== 'string' || !k || !v || typeof v !== 'object' || Array.isArray(v)) continue;
      const entry = {
        autoSkipIntro: v.autoSkipIntro === true,
        autoSkipAd: v.autoSkipAd === true,
        autoSkipOutro: v.autoSkipOutro === true,
        introMark: normalizeIntroMark(v.introMark),
        adMark: normalizeAdMark(v.adMark),
        outroRemaining: normalizeOutro(v.outroRemaining),
        rate: normalizeRate(v.rate),
        updated: Number.isFinite(v.updated) ? v.updated : 0,
      };
      if (
        entry.autoSkipIntro ||
        entry.autoSkipAd ||
        entry.autoSkipOutro ||
        entry.introMark ||
        entry.adMark ||
        entry.outroRemaining !== null ||
        entry.rate !== null
      ) {
        out.films[k] = entry;
      }
    }
  }
  // Migrate legacy v1 adMarks keyed by filmKey without copying old global booleans onto every film.
  if (raw.adMarks && typeof raw.adMarks === 'object' && !Array.isArray(raw.adMarks)) {
    for (const [k, v] of Object.entries(raw.adMarks)) {
      if (typeof k !== 'string' || !k) continue;
      const mark = normalizeAdMark(v);
      if (!mark) continue;
      if (!out.films[k]) out.films[k] = { ...emptyFilm(), adMark: mark, updated: mark.updated };
      else if (!out.films[k].adMark) out.films[k].adMark = mark;
    }
  }
  return out;
}

export function filmKeyFromContext(context) {
  if (!context || typeof context !== 'object') return '';
  for (const field of ['film', 'movie', 'slug']) {
    if (typeof context[field] === 'string' && context[field].trim()) return context[field].trim().toLowerCase();
  }
  if (typeof context.url === 'string') {
    try {
      const p = new URL(context.url).pathname.replace(/\/+$/, '');
      const m = p.match(/\/(?:xem-phim|phim-le|phim-bo|phim|tap-phim|play|movies|tvshows|episodes)\/([^/]+)/i);
      if (m)
        return m[1]
          .replace(/\.\d+$/, '')
          .replace(/-tap-\d+.*$/i, '')
          .toLowerCase();
    } catch {
      /* invalid url */
    }
  }
  return '';
}

export function createSkipPreferences(win) {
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
      if (
        !v.autoSkipIntro &&
        !v.autoSkipAd &&
        !v.autoSkipOutro &&
        !v.introMark &&
        !v.adMark &&
        v.outroRemaining === null &&
        v.rate === null
      )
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
        autoSkipOutro: entry?.autoSkipOutro === true,
      };
    },
    set(filmKey, patch) {
      if (!filmKey) return { autoSkipIntro: false, autoSkipAd: false, autoSkipOutro: false };
      refresh();
      const entry = ensureFilm(filmKey);
      if (typeof patch?.autoSkipIntro === 'boolean') entry.autoSkipIntro = patch.autoSkipIntro;
      if (typeof patch?.autoSkipAd === 'boolean') entry.autoSkipAd = patch.autoSkipAd;
      if (typeof patch?.autoSkipOutro === 'boolean') entry.autoSkipOutro = patch.autoSkipOutro;
      entry.updated = Date.now();
      save();
      return {
        autoSkipIntro: entry.autoSkipIntro,
        autoSkipAd: entry.autoSkipAd,
        autoSkipOutro: entry.autoSkipOutro,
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
      return typeof r === 'number' ? r : null;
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
    },
  };
}
