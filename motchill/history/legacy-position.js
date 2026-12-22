// Theme OPhim lưu vị trí bằng key chỉ có số tập, nên tập 1 của mọi phim dùng chung một
// mốc. Phải xóa trước khi JW `ready`: sau đó trang đã giữ bản sao trong closure.
const SERVER = '.streaming-server[data-id]';

/** Chỉ xóa key của đúng tập trên source đã biết, không quét toàn bộ storage. */
export function clearLegacyPosition(sites, clicked) {
  const { legacyPositionKey } = sites.adapter();
  if (!legacyPositionKey) return;
  const info = sites.read();
  if (!info?.film || !/^ep:\d+$/.test(info.episodeKey)) return;
  for (const node of clicked ? [clicked] : document.querySelectorAll(SERVER)) {
    const { id } = node.dataset;
    if (!node.isConnected || !/^\d+$/.test(id) || sites.episodeKey(id) !== info.episodeKey) continue;
    try {
      localStorage.removeItem(legacyPositionKey + id);
    } catch (_) {
      /* Storage may be denied. */
    }
  }
}

export function watchLegacyPosition(sites) {
  document.addEventListener('DOMContentLoaded', () => clearLegacyPosition(sites), { capture: true, once: true });
  document.addEventListener(
    'click',
    (event) => {
      const server = event.target.closest?.(SERVER);
      if (server) clearLegacyPosition(sites, server);
    },
    true,
  );
  clearLegacyPosition(sites);
}
