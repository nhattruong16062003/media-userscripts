// Saved progress in the userscript manager's storage, shared by every Motchill domain.
// Each document appends to its own journal, so two tabs never overwrite one large
// record. Reading = checkpoint + every journal, newest entry per episode wins.
const DB_KEY = 'history-v2';

export function createHistoryStore(sites, { onChange }) {
  const journalKey = DB_KEY + '-journal:' + crypto.randomUUID();
  const journal = { version: 2, records: {}, removed: {} };
  let db = { version: 2, shows: [] };
  let failed = false;

  async function readDB() {
    const raw = await GM.getValue(DB_KEY, '');
    const keys = (await GM.listValues()).filter((key) => key.startsWith(DB_KEY + '-journal:'));
    if (!raw && !keys.length) return null;
    const value = raw ? JSON.parse(raw) : { version: 2, shows: [] };
    if (value.version !== 2 || !Array.isArray(value.shows)) throw new Error('Định dạng lịch sử chưa hỗ trợ');
    const records = [...value.shows];
    const removed = {};
    for (const rawPart of await Promise.all(keys.map((key) => GM.getValue(key, '{}')))) {
      const part = JSON.parse(rawPart);
      if (part.version !== 2) throw new Error('Journal không đọc được');
      records.push(...Object.values(part.records || {}));
      for (const [id, time] of Object.entries(part.removed || {})) removed[id] = Math.max(removed[id] || 0, time);
    }
    const merged = [];
    for (const row of records.sort((a, b) => (a.updatedAt || 0) - (b.updatedAt || 0))) {
      if (!row || typeof row.slug !== 'string' || (removed[row.id] || 0) >= (row.updatedAt || 1)) continue;
      const other = merged.find((s) => sites.sameFilm(s, row));
      if (!other) {
        merged.push({ ...row, ids: [...new Set([row.id, ...(row.ids || [])])] });
        continue;
      }
      const sources = { ...other.sources };
      for (const [host, paths] of Object.entries(row.sources || {})) sources[host] = { ...sources[host], ...paths };
      const episodes = { ...other.episodes };
      for (const [slot, entry] of Object.entries(row.episodes || {})) {
        if (!episodes[slot] || (entry.updatedAt || row.updatedAt || 0) >= (episodes[slot].updatedAt || 0))
          episodes[slot] = entry;
      }
      const metadata = {
        year: row.year || other.year || '',
        season: row.season || other.season || '',
        originalTitle: row.originalTitle || other.originalTitle || '',
        externalIds: { ...other.externalIds, ...row.externalIds },
      };
      Object.assign(other, row, {
        sources,
        episodes,
        ...metadata,
        aliases: [...new Set([...(other.aliases || []), ...(row.aliases || [])])],
        ids: [...new Set([other.id, row.id, ...(other.ids || []), ...(row.ids || [])])],
      });
    }
    // DB giữ cả phim đã hoàn tất; chỉ giao diện giới hạn 20 phim đang xem gần nhất.
    return { version: 2, shows: merged.sort((a, b) => b.updatedAt - a.updatedAt) };
  }
  const episodeSlot = (info) => info.episodeKey + '|' + (info.language || '');
  function migrate(raw) {
    const list = JSON.parse(raw || '[]');
    return {
      version: 2,
      shows: (Array.isArray(list) ? list : [])
        .filter((s) => s && typeof s.slug === 'string')
        .map((s) => {
          const key = sites.episodeKey(s.path?.split('/').filter(Boolean).pop() || s.episode);
          return {
            ...s,
            id: 'legacy:' + s.slug,
            film: sites.filmSlug(s.slug),
            episodeKey: key,
            aliases: [sites.filmSlug(s.slug)],
            sources: {},
            language: '',
            episodes: { [key + '|']: { position: s.position || 0, duration: s.duration || 0 } },
          };
        }),
    };
  }

  const loaded = (async () => {
    try {
      const current = await readDB();
      if (current) {
        db = current;
        return;
      }
      const legacy = await GM.getValue('history', '[]');
      db = migrate(legacy);
      if ((await GM.getValue('history-v1-backup', null)) === null) await GM.setValue('history-v1-backup', legacy);
      await GM.setValue(DB_KEY, JSON.stringify(db));
    } catch (error) {
      failed = true;
      console.warn('[Motchill history] Không ghi đè kho lịch sử không đọc được.', error);
    }
  })();
  let queue = loaded;
  function change(fn) {
    // Serialize trong tab; journal riêng giúp các tab/domain không ghi đè nhau.
    const operation = queue.then(async () => {
      if (failed) return;
      db = (await readDB()) || db;
      const before = new Map(db.shows.map((s) => [s.id, JSON.stringify(s)]));
      fn(db.shows);
      for (const [id, value] of before) {
        if (!db.shows.some((s) => s.id === id)) {
          for (const alias of [id, ...(JSON.parse(value).ids || [])]) journal.removed[alias] = Date.now();
        }
      }
      for (const show of db.shows) {
        if (before.get(show.id) !== JSON.stringify(show)) journal.records[show.id] = show;
      }
      db.shows.sort((a, b) => b.updatedAt - a.updatedAt);
      await GM.setValue(journalKey, JSON.stringify(journal));
      onChange();
    });
    queue = operation.catch((error) => console.warn('[Motchill history] Không lưu được lịch sử.', error));
    return queue;
  }
  const find = (info) => db.shows.find((s) => sites.sameFilm(s, info));
  function savedEpisode(info) {
    const show = find(info);
    if (!show) return null;
    const exact = show.episodes?.[episodeSlot(info)];
    if (exact) return exact;
    // Dữ liệu v1 không có bản dịch: chỉ kế thừa đúng tập, kiểm tra thời lượng trước khi tua.
    return show.episodes?.[info.episodeKey + '|'] || null;
  }
  function save(info, position, duration) {
    return change((shows) => {
      const existing = shows.find((s) => sites.sameFilm(s, info));
      const next = {
        ...existing,
        ...info,
        id: existing?.id || crypto.randomUUID(),
        position,
        duration,
        year: info.year || existing?.year || '',
        season: info.season || existing?.season || '',
        originalTitle: info.originalTitle || existing?.originalTitle || '',
        externalIds: { ...existing?.externalIds, ...info.externalIds },
        updatedAt: Date.now(),
        aliases: [...new Set([...(existing?.aliases || []), sites.filmSlug(info.slug)])],
        episodes: { ...existing?.episodes, [episodeSlot(info)]: { position, duration, updatedAt: Date.now() } },
        sources: { ...existing?.sources },
      };
      const target = sites.url(info.url);
      if (target && sites.isMotchill(target.hostname)) {
        next.sources[target.hostname] = { ...existing?.sources?.[target.hostname], [episodeSlot(info)]: target.href };
      }
      if (existing) shows.splice(shows.indexOf(existing), 1, next);
      else shows.push(next);
    });
  }
  function remove(id) {
    return change((shows) => {
      const index = shows.findIndex((s) => s.id === id);
      if (index >= 0) shows.splice(index, 1);
    });
  }

  async function reload() {
    if (failed) return;
    db = (await readDB()) || db;
  }
  return {
    /** Resolves once the first read finished, even if it failed. */
    ready: loaded,
    /** Resolves after every write requested so far. */
    settled: () => queue,
    get failed() {
      return failed;
    },
    list: () => db.shows,
    unfinished: () => db.shows.filter((show) => !show.finished),
    episodeSlot,
    find,
    savedEpisode,
    save,
    remove,
    reload,
  };
}
