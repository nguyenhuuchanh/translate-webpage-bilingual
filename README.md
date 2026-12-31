# Bilingual Study Translator

Tiện ích Chrome (Manifest V3) dịch song ngữ nhẹ nhàng, hỗ trợ bôi đen tra từ, bảo vệ đoạn mã nguồn và lưu sổ từ vựng cá nhân.

## Tính năng chính (v2.0.0)

- Dịch song ngữ cả trang hoặc chỉ hiện tiếng Việt (`Alt + T` để bật/tắt nhanh).
- Bôi đen để tra từ (hoặc giữ `Alt` + bôi đen để mở ngay thẻ dịch), nghe phát âm và lưu vào sổ từ.
- Gom lô đoạn dịch để giảm số lượng yêu cầu mạng, kèm cache 2 tầng (RAM + `chrome.storage.session`).
- Bảo vệ nội dung trong thẻ `<code>` không bị dịch sai và tự che email/mẫu khóa bí mật trước khi gửi yêu cầu dịch.
- Xuất sổ từ vựng ra CSV an toàn cho Excel.

## Cài đặt

1. Tải hoặc clone thư mục này về máy.
2. Mở `chrome://extensions/` và bật **Chế độ dành cho nhà phát triển**.
3. Chọn **Tải tiện ích đã giải nén** → chọn thư mục chứa `manifest.json`.
4. Tải lại (`F5`) các tab đang mở.

## Quyền truy cập & quyền riêng tư

- **Dữ liệu được gửi đi khi dịch:** Tiện ích chỉ gửi **đoạn văn bản cần dịch** ra ngoài khi người dùng chủ động bật dịch cả trang (`Alt + T` / popup) hoặc bấm tra từ đã bôi đen. Hai dịch vụ bên thứ ba được gọi là:
  - **Google Translate** (`https://translate.googleapis.com/*`) — dịch vụ chính.
  - **MyMemory** (`https://api.mymemory.translated.net/*`) — dịch vụ dự phòng khi dịch vụ chính lỗi.
- **Tự che thông tin nhạy cảm cục bộ:** Mặc định tiện ích bật chế độ che tự động (`maskPii: true`, có thể bật/tắt trong popup) để thay thế tạm email, một số mẫu khóa/API key phổ biến, chuỗi `Bearer`/JWT và dãy 16 chữ số dạng số thẻ **ngay trên máy trước khi gửi dịch**. Vì việc nhận diện chỉ dựa trên mẫu phổ biến, bạn không nên dùng tính năng dịch trên tài liệu mật hoặc thông tin nhạy cảm.
- **Dữ liệu lưu trên máy:** Sổ từ vựng (tối đa 300 mục) và cài đặt lưu trong `chrome.storage.local`; bộ nhớ đệm bản dịch tạm thời lưu trong `chrome.storage.session` (tự xóa khi đóng trình duyệt). Tiện ích không có máy chủ riêng và không gửi sổ từ ra ngoài.
- **Phạm vi hoạt động (`http://*/*`, `https://*/*`):** Cần quyền chạy trên mọi trang để hiển thị bản dịch song ngữ và thẻ tra từ trên trang người dùng đang đọc; không tự gửi yêu cầu dịch nếu bạn chưa thao tác.

> Lưu ý khi đăng lên Chrome Web Store: do tiện ích có quyền chạy trên mọi trang và gửi văn bản cần dịch tới dịch vụ bên thứ ba, bạn sẽ cần giải trình rõ các quyền này và đính kèm chính sách riêng tư (privacy policy).

Xem thêm [HUONG_DAN_SU_DUNG.txt](./HUONG_DAN_SU_DUNG.txt).

## Giấy phép

Phát hành theo giấy phép [MIT](./LICENSE).
