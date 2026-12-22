# Kiến trúc và cách thêm một trang

Mỗi kiểu trang là **một adapter trong một file**. Phần còn lại của code chỉ hỏi adapter làm được gì, không bao giờ hỏi "đang ở trang nào".

```
motchill/lib/sites/            rophim/lib/
  registry.js  danh sách         sites.js      danh sách
  adapters/    mỗi trang 1 file  sites/        mỗi trang 1 file
  core/        đọc trang chung   sites/adapter.js  khuôn adapter
shared/        player, cử chỉ, quảng cáo điều hướng dùng chung
scripts/userscripts.mjs        tên, quyền và @match của từng script
```

| Muốn đổi                                                      | Sửa ở                                                                                |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Đường dẫn, danh sách tập, server, CSS quảng cáo của một trang | adapter của trang đó                                                                 |
| Thêm host player                                              | Motchill: `sites/core/hosts.js` · RoPhim: `lib/core.js` (một dòng, `@match` tự sinh) |
| Cách chuyển tập trên Motchill                                 | `motchill/lib/episode-switch/`, mỗi cách một file                                    |
| Nút, cài đặt, phím và cử chỉ của player                       | `shared/player/`                                                                     |

## Thêm một trang

1. Mở trang xem phim, tìm **bằng chứng ổn định** trong HTML: đường dẫn asset, ID, dữ liệu nhúng. Không dùng tên miền vì các trang này đổi miền liên tục.
2. Viết `adapters/<tên>.js`:

   ```js
   export const example = defineSite({
     id: 'example', // lưu trong lịch sử của người dùng: không đổi về sau
     detect: ({ assets, has }) => /\/themes\/example\//.test(assets) || has('#example-player'),
     watchRoute: pathRoute(/^\/xem\/([^/]+)\/([^/]+)\/?$/),
     detailRoute: pathDetail(/^\/phim\/([^/]+)\/?$/),
     episodeLinks: '.episodes a[href]',
     servers: { buttons: '.server', containers: '.servers' },
     ads: { css: '.banner { display: none !important; }' },
   });
   ```

   Mọi trường khác là tùy chọn; ý nghĩa ghi tại `sites/core/adapter.js` (RoPhim: `sites/adapter.js`).

3. Thêm vào danh sách trong registry. Trang cụ thể đứng trước framework mà nó dùng.
4. Nếu phim nằm trong iframe của host mới, thêm một dòng host player.
5. Chạy `npm run build && npm test`, rồi mở trang thật kiểm: player hiện, phim chạy, lịch sử lưu, sang tập, hết phim tự sang tập.

Chọn mẫu gần nhất để chép: link tập thường → `dooplay.js`; tập nằm trong query → `phimhay.js`; tập là nút, dữ liệu nhúng → `next-native.js`; phải bấm ảnh bìa mới có player → `nuxt.js`; trang chặn nhúng → `vn2.js`.
