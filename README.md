# Translate Webpages in Bilingual View (Bilingual Study Translator)

Tiện ích Chrome (Manifest V3) dịch song ngữ nhẹ nhàng, hỗ trợ bôi đen tra từ, bảo vệ đoạn mã nguồn/vùng nhập liệu và lưu sổ từ vựng cá nhân.

## Giao diện thực tế

![Bản dịch song ngữ trên trang bài học mẫu](docs/images/bilingual-demo.png)

<p align="center">
  <img src="docs/images/popup-translate.png" alt="Popup Bilingual Study Translator" width="320" />
</p>

*Ảnh chụp trực tiếp từ tiện ích chạy trong Chrome (phần dịch minh họa chạy bằng phản hồi cục bộ trên bài viết mẫu sạch, giữ nguyên `kbd`, `code` và ô nhập liệu).*

## What it does

- Displays a bilingual webpage view (original + translation) or translated-only view (`Alt + T`) without reparenting original DOM nodes.
- Provides selected-text translation with pronunciation, copy, and a local study vocabulary list (up to 300 entries, CSV export).
- Masks common sensitive patterns locally (emails, common API-key/token formats, `Bearer`/JWT, Luhn 13–19 digit card numbers, phone numbers, inline `password=...`) before sending text to be translated.
- Uses **Google Translate** as the primary service and **optional MyMemory** fallback (disabled by default; only enabled when you turn it on in the popup).

**Search terms:** translate webpage bilingual, bilingual translator Chrome extension, selection translator.

## Tính năng & bản vá chính (v2.0.1)

- Dịch song ngữ cả trang hoặc chỉ hiện tiếng Việt (`Alt + T` để bật/tắt nhanh, `minimum_chrome_version: "105"`).
- **Không di chuyển nút DOM gốc** khi dịch: an toàn hơn cho ứng dụng React/SPA, giữ nguyên chiều rộng bố cục `flex` và màu liên kết.
- **Bảo vệ biểu mẫu & bản nháp:** bỏ qua mọi khối chứa `input`/`button`/`select`/`textarea`/`form` và vùng đang soạn thảo (`contenteditable`), giữ nguyên nút mật khẩu/đăng nhập/liên kết ở chế độ chỉ tiếng Việt.
- Tôn trọng `translate="no"` / `.notranslate`; giữ nguyên nội dung trong `<code>`, `<kbd>`, `<samp>`, `<var>` thay vì xóa mất; tự dịch lại khi nội dung trang thay đổi (ví dụ bộ đếm `0 → 1`).
- Khi gặp lỗi giới hạn tốc độ `HTTP 429`, dừng ngay sau **1 yêu cầu**, tự giãn cách `15–60s` và báo bằng thông báo trong Shadow DOM đóng (`mode: 'closed'`).
- Sổ từ vựng tối đa 300 mục: thêm xác nhận 2 bước khi bấm **Xóa hết**, báo khi đầy thay vì tự xóa từ cũ, và xuất CSV an toàn cho Excel.

## Cài đặt

1. Tải hoặc clone thư mục này về máy.
2. Mở `chrome://extensions/` và bật **Chế độ dành cho nhà phát triển**.
3. Chọn **Tải tiện ích đã giải nén** → chọn thư mục chứa `manifest.json`.
4. Tải lại (`F5`) các tab đang mở.

## Quyền truy cập & quyền riêng tư

- **Dữ liệu được gửi đi khi dịch:** Tiện ích chỉ gửi **đoạn văn bản cần dịch** ra ngoài khi người dùng chủ động bật dịch cả trang (`Alt + T` / popup) hoặc bấm tra từ đã bôi đen:
  - **Google Translate** (`https://translate.googleapis.com/*`) — dịch vụ chính.
  - **MyMemory** (`https://api.mymemory.translated.net/*`) — **tắt mặc định**; chỉ được gọi nếu người dùng chủ động bật công tắc dự phòng trong popup (từ chối đoạn `> 1.350` ký tự thay vì cắt cụt âm thầm).
- **Tự che thông tin nhạy cảm cục bộ:** Mặc định tiện ích bật chế độ che tự động (`maskPii: true`, có thể bật/tắt trong popup) để thay thế tạm email, một số mẫu khóa/API key phổ biến, chuỗi `Bearer`/JWT, số thẻ 13–19 chữ số viết liền (kiểm Luhn), số điện thoại và chuỗi `password=...` **ngay trên máy trước khi gửi dịch**. Vì việc nhận diện chỉ dựa trên mẫu phổ biến, không nên bật dịch trên trang ngân hàng, mật khẩu hay tài liệu mật.
- **Dữ liệu lưu trên máy:** Sổ từ vựng (tối đa 300 mục) và cài đặt lưu trong `chrome.storage.local`; bộ nhớ đệm bản dịch tạm thời lưu trong `chrome.storage.session` (tự xóa khi đóng trình duyệt). Tiện ích không có máy chủ riêng và không gửi sổ từ ra ngoài.
- **Phạm vi hoạt động (`http://*/*`, `https://*/*`):** Cần quyền chạy trên mọi trang để hiển thị bản dịch song ngữ và thẻ tra từ trên trang người dùng đang đọc; không tự gửi yêu cầu dịch nếu bạn chưa thao tác.

> Lưu ý khi đăng lên Chrome Web Store: do tiện ích có quyền chạy trên mọi trang và gửi văn bản cần dịch tới dịch vụ bên thứ ba, bạn sẽ cần giải trình rõ các quyền này và đính kèm chính sách riêng tư (privacy policy).

Xem thêm [HUONG_DAN_SU_DUNG.txt](./HUONG_DAN_SU_DUNG.txt).

## Giấy phép

Phát hành theo giấy phép [MIT](./LICENSE).
