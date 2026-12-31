# Motchill — hướng dẫn sử dụng

Các liên kết dưới đây cài bản phát hành **7.2.0**. Mở link bằng Firefox đã cài [Tampermonkey](https://addons.mozilla.org/firefox/addon/tampermonkey/):

| Script | Link cài |
| --- | --- |
| Chặn quảng cáo | [Cài đặt](https://raw.githubusercontent.com/nhattruong16062003/media-userscripts/v1.1.0/motchill/noads/motchill-noads.user.js) |
| Thao tác trình phát | [Cài đặt](https://raw.githubusercontent.com/nhattruong16062003/media-userscripts/v1.1.0/motchill/gestures/motchill-gestures.user.js) |
| Lịch sử xem | [Cài đặt](https://raw.githubusercontent.com/nhattruong16062003/media-userscripts/v1.1.0/motchill/history/motchill-history.user.js) |
| Mở bản trực tiếp | [Cài đặt](https://raw.githubusercontent.com/nhattruong16062003/media-userscripts/v1.1.0/motchill/source/motchill-source.user.js) |

Nếu đang dùng bộ Motchill cũ, mở link mới rồi chọn **Cập nhật/Cài lại** trên chính script hiện có. Giữ script Lịch sử để giữ dữ liệu; không cần gỡ trước. Sau khi cập nhật, tải lại trang phim và chỉ bật một bản cho mỗi chức năng.

Nếu Tampermonkey báo **bị loại trừ/không chạy** trên một trang, mở Dashboard → chọn script → **Thiết đặt** → **Các loại trừ của người dùng**. Nếu có dòng chứa tên miền đó, chọn dòng → **Loại bỏ** → **Lưu**, rồi tải lại trang phim. Cập nhật script có thể giữ lại quy tắc riêng này; cài bản mới chưa đủ để bỏ loại trừ.

## MotchillTV (motchill88.space / motchill88.online) từ bản 7.1.0

Cập nhật cả bốn tệp `motchill-*.user.js` phiên bản **7.2.0** trong cùng hồ sơ Tampermonkey để giữ lịch sử và hỗ trợ thêm các nguồn mới (`motchill88.online`, `motchill.city`, `motchillqq.com`, `motchillv.us`, `motchillzt.com`).

- Chọn FMCT, MCT hoặc NC bằng nút của trang. Đổi server có thể làm thay đổi mã cuối địa chỉ dù vẫn đang xem cùng tập.
- Từ bản 7.1.1, nếu FMCT hoặc MCT hiện nút **Phát** của nguồn, hãy chạm nút đó. Script đợi video sẵn sàng mới thay bộ điều khiển. Nếu thấy **403 Forbidden** hoặc thông báo khóa phiên, hãy thử server khác.
- Trên điện thoại, dùng nút **Toàn màn hình** của script khi xem NC. Từ bản 7.1.3, trang phim giữ khung toàn màn hình và các nút điều khiển. Script chỉ thay video bên trong khi đã xác nhận đúng tập, server, bản dịch và video mới đã bắt đầu phát. Nếu tải lỗi, bấm **Thử lại** trong khung. Khi tạm dừng hoặc phát tiếp, script yêu cầu giữ hướng ngang nếu trình duyệt đã cho phép khóa hướng.
- Dùng **Chuyển bản dịch** để xem cùng tập ở bản khác. Nút **Tập tiếp theo** dùng danh sách của bản đang phát. Trong menu điện thoại, chọn **LỊCH SỬ XEM** để quay lại phim.
- Trang tự cấp địa chỉ phát cho từng server. Nếu server từ chối tải, thử server khác. Nút **Mở bản trực tiếp** chỉ dành cho trang phim gốc được nhúng và xác minh, nên không hiện với các iframe chỉ chứa trình phát.

## Điều khiển phim

Ở nguồn Next tương thích (như trang tập trên motchilll.vip), trên điện thoại bộ nút custom nằm cùng khung với video thật để giữ hướng ngang khi Phát/Tạm dừng. Player gốc chỉ nạp phim và luôn ẩn bộ nút gốc. Chất lượng, âm lượng và phụ đề được điều khiển qua giao diện custom khi nguồn cung cấp các lựa chọn này. Chuyển tập dùng lại khung video hiện tại; đổi server giữ tiến độ khi thời lượng phù hợp và giữ trạng thái tạm dừng. Tập tiếp giữ đúng server/bản dịch. Nếu chưa có tập tương ứng hoặc có nhiều tập không phân biệt được, tiện ích giữ tập hiện tại để tránh phát nhầm. Nguồn mới được nạp im tiếng sau màn chờ custom trước khi đưa lên xem.

- Chạm một lần lên vùng trống để ẩn/hiện điều khiển; chạm đôi bên trái/phải tua 10 giây.
- Giữ khi đang phát để tăng lên 2×, thả để trở về tốc độ trước đó.
- Phát/dừng bằng nút giữa màn hình hoặc thanh dưới. Bấm Phát sẽ bật tiếng cùng lúc; nếu âm lượng bằng 0, script đưa về mức nghe được. Cài đặt có tốc độ và các lựa chọn chất lượng, âm thanh, phụ đề mà nguồn JWPlayer cung cấp.
- Khi toàn màn hình, dùng ổ khóa để khóa các nút điều khiển. Vẫn chạm đôi tua tới/lùi 10 giây và giữ 2× khi khóa; thả để về tốc độ trước đó. Bỏ qua giới thiệu và Tập tiếp theo vẫn hiện và bấm được đúng thời điểm khi khóa. Chạm một lần để ẩn/hiện ổ khóa. Thoát toàn màn hình sẽ mở khóa.
- Phim chỉ tự sang tập khi đã hết hẳn. Muốn bỏ đoạn cuối của một phim, tua tới đó, bấm **Đánh dấu cuối video** rồi bật **Tự bỏ qua cuối video** trong Cài đặt. Tốc độ và các mốc được nhớ riêng theo từng phim, giữ nguyên khi sang tập hoặc tải lại trang.
- Bỏ qua giới thiệu và chuyển tập bằng nút custom. Mốc giới thiệu đã học trước đây được giữ. Chuyển bản dịch/server bằng các nút tương ứng trên trang.

Nguồn phát và trang phim phải được script nhận diện. Tên miền website có thể thay đổi; host iframe mới có thể cần cập nhật script. Nếu khung chưa sẵn sàng, chờ hoặc chọn **Thử lại**. Giao diện custom vẫn dùng engine của website để nạp phim.

## Mở bản trực tiếp

Nếu trang đang nhúng một trang Motchill gốc tương thích, script xác minh nguồn và đúng tập rồi mới hiện nút mở bản trực tiếp. Nút không xuất hiện trên mọi server hoặc đường dẫn video.

## Lịch sử và tự phát

Mục **Đang xem dở/Lịch sử xem** giúp mở lại phim và tiến độ đã lưu. Dữ liệu cũ của bộ Motchill được giữ khi cập nhật đúng script, trong cùng Tampermonkey/profile. Chưa đồng bộ giữa thiết bị hoặc tự gộp kho lịch sử Motchill với RoPhim.

Cập nhật đồng thời Player và Lịch sử: mở từ lịch sử sẽ chờ đúng nguồn rồi khôi phục mốc đã lưu. Đổi server trong cùng bản dịch giữ tiến độ đang xem; đổi bản dịch giữ trạng thái tạm dừng nếu bạn đã bấm Pause.

Nếu Firefox chặn tự phát, bấm Phát hoặc cho phép tự động phát trong quyền website. Nếu máy không tự xoay khi toàn màn hình, xoay ngang bằng tay.

Muốn tạm ngừng, tắt script trong Tampermonkey Dashboard. Xuất bản sao lưu trước khi gỡ script Lịch sử hoặc Tampermonkey nếu muốn giữ tiến độ.
