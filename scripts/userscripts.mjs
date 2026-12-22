// What each installable userscript is: metadata only, no build logic.
// `name` + `namespace` are the script's identity in Tampermonkey; changing them loses users' saved data.
import { EMBED_PROVIDERS } from '../motchill/lib/sites/core/hosts.js';
import { FRAME_PROVIDERS } from '../rophim/lib/core.js';

const REPOSITORY = 'https://github.com/nhattruong16062003/media-userscripts';
const RAW = 'https://raw.githubusercontent.com/nhattruong16062003/media-userscripts/refs/heads/main';

const PRODUCTS = {
  motchill: {
    homepage: `${REPOSITORY}/tree/main/motchill`,
    include: String.raw`/^https?:\/\/[^\/?#]*motchill[^\/?#]*\//`,
    match: ['https://motchillsa.com/*', 'https://motchilltu.com/*', ...EMBED_PROVIDERS.flatMap(({ match }) => match)],
    scripts: {
      noads: {
        name: 'Motchill - chặn quảng cáo + tối ưu mạng',
        description:
          'Chặn quảng cáo trên Motchill (mọi tên miền, cả bản WordPress lẫn bản Next.js) và tắt chia sẻ P2P để phim chỉ tải từ máy chủ.',
        grants: ['none'],
        extra: { 'inject-into': 'page' },
      },
      gestures: {
        name: 'Motchill - thao tác trình phát',
        description:
          'Trình phát Motchill (mọi tên miền): chạm 2 lần tua 10 giây, giữ để xem x2, khóa màn hình khi xem toàn màn hình, nút bỏ qua giới thiệu và tập tiếp theo.',
        grants: ['unsafeWindow', 'GM_getValue', 'GM_setValue'],
      },
      history: {
        name: 'Motchill - lịch sử xem',
        description:
          'Nhớ chỗ đang xem của từng phim trên Motchill (mọi tên miền): mở lại là tự tua về chỗ cũ, trang chủ có hàng "Đang xem dở".',
        grants: ['GM.getValue', 'GM.setValue', 'GM.listValues'],
      },
      source: {
        name: 'Motchill - mở bản trực tiếp',
        description: 'Tìm trang Motchill gốc trong iframe và chỉ hiện nút mở khi nguồn tương thích đã được xác minh.',
        grants: ['none'],
      },
    },
    namespace: (kind) => `motchill-${kind}`,
  },
  rophim: {
    homepage: `${REPOSITORY}/tree/main/rophim`,
    include: String.raw`/^https:\/\/(?:[a-z0-9-]+\.)*[a-z0-9-]*rophim[a-z0-9-]*(?:\.[a-z0-9-]+)+(?::\d+)?\//`,
    match: FRAME_PROVIDERS.map(({ match }) => match),
    scripts: {
      noads: { title: 'Chặn quảng cáo', grants: ['unsafeWindow'] },
      gestures: { title: 'Thao tác trình phát', grants: rophimStorage() },
      history: { title: 'Lịch sử xem', grants: rophimStorage() },
    },
    namespace: () => 'rophim-userscripts.local',
  },
};

function rophimStorage() {
  return ['unsafeWindow', 'GM_getValue', 'GM_setValue', 'GM_listValues', 'GM_deleteValue'];
}

/** Every userscript to build: `{ product, kind, entry, output }`. */
export const USERSCRIPTS = Object.entries(PRODUCTS).flatMap(([product, { scripts }]) =>
  Object.keys(scripts).map((kind) => ({
    product,
    kind,
    entry: `${product}/${kind}/entry.js`,
    output: `${product}/${kind}/${product}-${kind}.user.js`,
  })),
);

export function userscriptHeader({ product, kind, output }, version) {
  const { homepage, include, match, scripts, namespace } = PRODUCTS[product];
  const {
    title,
    grants,
    extra = {},
    name = `RoPhim — ${title}`,
    description = `${title} cho trang xem RoPhim.`,
  } = scripts[kind];
  const rows = [
    ['name', name],
    ['namespace', namespace(kind)],
    ['version', version],
    ['author', 'zic'],
    ['description', description],
    ['homepageURL', homepage],
    ['supportURL', `${REPOSITORY}/issues`],
    ['downloadURL', `${RAW}/${output}`],
    ['updateURL', `${RAW}/${output}`],
    ['include', include],
    ...match.map((value) => ['match', value]),
    ['run-at', 'document-start'],
    ...Object.entries(extra),
    ...grants.map((value) => ['grant', value]),
  ];
  return [
    '// ==UserScript==',
    ...rows.map(([key, value]) => `// @${key.padEnd(12)} ${value}`),
    '// ==/UserScript==',
  ].join('\n');
}
